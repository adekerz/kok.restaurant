/**
 * Текстовый отчёт смены для рабочей группы.
 *
 * Формат повторяет то, что менеджер писал руками в WhatsApp: пока логбук
 * не умеет отдавать привычный текст, менеджер делает работу дважды, и
 * инструмент бросают именно из-за этого.
 */
import type { FeedEntry, Shift, Task } from "@/lib/data/types";
import { isTaskOpen } from "@/lib/data/types";
import { formatEntryTime, RESTAURANT_TIMEZONE } from "@/lib/shift";
import { formatTaskAge } from "@/lib/tasks/age";

const STATUS_NOTE: Record<string, string> = {
  open: "требует действий",
  in_progress: "в работе",
  done: "решено",
};

const dayMonth = new Intl.DateTimeFormat("ru-RU", {
  timeZone: RESTAURANT_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
});

/** «05.12» из даты смены вида YYYY-MM-DD. */
export function reportDate(shiftDate: string): string {
  const [year, month, day] = shiftDate.split("-").map(Number);
  return dayMonth.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function buildShiftReport(options: {
  shift: Shift;
  entries: FeedEntry[];
  tasks: Task[];
  now?: Date;
}): string {
  const now = options.now ?? new Date();
  const lines: string[] = [
    `Отчет ${reportDate(options.shift.shiftDate)}`,
    `По брони - ${options.shift.booked ?? "—"}`,
    `Без брони - ${options.shift.walkins ?? "—"}`,
  ];

  // По авторам, внутри — по времени. Порядок авторов — по первой записи.
  const byAuthor = new Map<string, FeedEntry[]>();
  const ordered = [...options.entries].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  for (const entry of ordered) {
    const bucket = byAuthor.get(entry.authorName);
    if (bucket) bucket.push(entry);
    else byAuthor.set(entry.authorName, [entry]);
  }

  for (const [author, authored] of byAuthor) {
    lines.push("", author);
    for (const entry of authored) {
      lines.push(entryLine(entry));
    }
  }

  const open = options.tasks.filter((task) => isTaskOpen(task.status));
  if (open.length > 0) {
    lines.push("", "Не закрыто:");
    for (const task of open) {
      const where = task.note ? `${task.note}, ` : "";
      lines.push(`- ${task.title} (${where}${formatTaskAge(task.createdAt, now)})`);
    }
  }

  if (options.entries.length === 0) {
    lines.push("", "Записей за смену нет");
  }

  return lines.join("\n");
}

function entryLine(entry: FeedEntry): string {
  const where = entry.tableCode ? `Стол ${entry.tableCode}` : entry.tag;
  const status = entry.task ? ` [${STATUS_NOTE[entry.task.status]}]` : "";
  // Перенос строки внутри записи сломал бы разбор отчёта глазами.
  const note = entry.note.replace(/\s*\n\s*/g, " / ");
  return `${formatEntryTime(entry.createdAt)} ${where} — ${note}${status}`;
}
