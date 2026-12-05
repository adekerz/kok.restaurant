/**
 * «Передача смены».
 *
 * После границы 05:00 начинается новая смена, и её первый экран должен
 * ответить на три вопроса: что осталось недоделанным, что важного было
 * вчера и что руководство просило прочитать. Всё считается из тех же данных,
 * что лента и задачи, — отдельного хранилища у передачи нет.
 */
import type { EntryTagDef, FeedEntry, Shift, Task } from "@/lib/data/types";
import { HANDOVER_TAGS, tagIdsByLabel } from "@/lib/entries/tags";
import { openTasks } from "@/lib/tasks/open";
import { taskAgeInShifts } from "@/lib/tasks/age";

export type HandoverTask = Task & { ageInShifts: number };

export type Handover = {
  previous: {
    shift: Shift;
    notes: number;
  } | null;
  /** Открытые задачи, самые старые сверху. */
  openTasks: HandoverTask[];
  /** Жалобы, оборудование и VIP прошлой смены. */
  highlights: FeedEntry[];
  /** Объявления, которые этот сотрудник ещё не отметил. */
  unread: FeedEntry[];
};

/** Не прочитано тем, кто смотрит: своё объявление автор читать не обязан. */
export function isUnread(entry: FeedEntry, staffId: string): boolean {
  return (
    entry.kind === "announcement" &&
    entry.authorId !== staffId &&
    !entry.reads.some((read) => read.staffId === staffId)
  );
}

export function buildHandover(options: {
  previousShift: Shift | null;
  previousEntries: FeedEntry[];
  tasks: Task[];
  announcements: FeedEntry[];
  tags: EntryTagDef[];
  staffId: string;
  now?: Date;
}): Handover {
  const now = options.now ?? new Date();
  const key = tagIdsByLabel(HANDOVER_TAGS, options.tags);

  const highlights = options.previousEntries
    .filter(
      (entry) =>
        entry.kind === "note" && entry.tagIds.some((id) => key.has(id)),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return {
    previous: options.previousShift
      ? {
          shift: options.previousShift,
          notes: options.previousEntries.filter((entry) => entry.kind === "note")
            .length,
        }
      : null,
    openTasks: openTasks(options.tasks)
      .map((task) => ({ ...task, ageInShifts: taskAgeInShifts(task.createdAt, now) }))
      .sort((a, b) => b.ageInShifts - a.ageInShifts || a.createdAt.localeCompare(b.createdAt)),
    highlights,
    unread: options.announcements.filter((entry) => isUnread(entry, options.staffId)),
  };
}

/** Пустая передача — нечего показывать, блок можно не рисовать. */
export function isHandoverEmpty(handover: Handover): boolean {
  return (
    handover.openTasks.length === 0 &&
    handover.highlights.length === 0 &&
    handover.unread.length === 0
  );
}
