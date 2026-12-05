/**
 * Текстовый отчёт смены для рабочей группы.
 *
 * Формат повторяет то, что менеджер писал руками в WhatsApp: пока логбук
 * не умеет отдавать привычный текст, менеджер делает работу дважды, и
 * инструмент бросают именно из-за этого.
 *
 *   Отчет 05.12
 *   По брони - 24
 *   Без брони - 11
 *
 *   Объявления:
 *   - …
 *
 *   Айгерим
 *   Стол 112 — Горячее ждали 40 минут (Жалоба, Долгая подача) [в работе]
 *
 *   Не закрыто:
 *   - … (Стол 203, со вчера)
 */
import type { EntryTagDef, FeedEntry, Shift, Task } from "@/lib/data/types";
import { RESTAURANT_TIMEZONE } from "@/lib/shift";
import { tagLabels } from "@/lib/entries/tags";
import { openTasks } from "@/lib/tasks/open";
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

/** Перенос строки внутри записи сломал бы разбор отчёта глазами. */
function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, " / ").trim();
}

export function buildShiftReport(options: {
  shift: Shift;
  entries: FeedEntry[];
  tasks: Task[];
  tags: EntryTagDef[];
  now?: Date;
}): string {
  const now = options.now ?? new Date();
  const lines: string[] = [
    `Отчет ${reportDate(options.shift.shiftDate)}`,
    `По брони - ${options.shift.booked ?? "—"}`,
    `Без брони - ${options.shift.walkins ?? "—"}`,
  ];

  const ordered = [...options.entries]
    .filter((entry) => entry.shiftDate === options.shift.shiftDate || !entry.shiftDate)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const announcements = ordered.filter((entry) => entry.kind === "announcement");
  if (announcements.length > 0) {
    lines.push("", "Объявления:");
    for (const entry of announcements) lines.push(`- ${oneLine(entry.note)}`);
  }

  // По авторам, внутри — по времени. Порядок авторов — по первой записи.
  const byAuthor = new Map<string, FeedEntry[]>();
  for (const entry of ordered) {
    if (entry.kind !== "note") continue;
    const bucket = byAuthor.get(entry.authorName);
    if (bucket) bucket.push(entry);
    else byAuthor.set(entry.authorName, [entry]);
  }

  for (const [author, authored] of byAuthor) {
    lines.push("", author);
    for (const entry of authored) lines.push(entryLine(entry, options.tags));
  }

  const open = openTasks(options.tasks);
  if (open.length > 0) {
    lines.push("", "Не закрыто:");
    for (const task of open) {
      const where = task.note ? `${task.note}, ` : "";
      lines.push(`- ${task.title} (${where}${formatTaskAge(task.createdAt, now)})`);
    }
  }

  if (byAuthor.size === 0 && announcements.length === 0) {
    lines.push("", "Записей за смену нет");
  }

  return lines.join("\n");
}

function entryLine(entry: FeedEntry, tags: EntryTagDef[]): string {
  const where = entry.tableCode ? `Стол ${entry.tableCode} — ` : "";
  const labels = tagLabels(entry.tagIds, tags);
  const tagNote = labels.length > 0 ? ` (${labels.join(", ")})` : "";
  const status = entry.task ? ` [${STATUS_NOTE[entry.task.status]}]` : "";
  return `${where}${oneLine(entry.note)}${tagNote}${status}`;
}
