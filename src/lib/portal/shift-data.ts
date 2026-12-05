import "server-only";

import { can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import { requestData } from "@/lib/data/request";
import type {
  DiningTable,
  EntryTagDef,
  FeedEntry,
  Shift,
  StaffSummary,
  Task,
} from "@/lib/data/types";
import { buildHandover, type Handover, isUnread } from "@/lib/shifts/handover";
import { shiftDateFor } from "@/lib/shift";
import { openTasks } from "@/lib/tasks/open";

/** Всё, что нужно главной и ленте смены. Собирается одним проходом. */
export type ShiftData = {
  shift: Shift;
  /** Записи текущей смены, включая её объявления. */
  entries: FeedEntry[];
  /** Закреплённые и свежие объявления — для блока сверху и «Передачи». */
  announcements: FeedEntry[];
  tasks: Task[];
  tags: EntryTagDef[];
  tables: DiningTable[];
  handover: Handover;
  /** Действующие сотрудники — менеджеру, чтобы видеть, кто не прочитал. */
  staff: StaffSummary[];
};

export async function loadShiftData(
  user: SessionUser,
  now: Date = new Date(),
): Promise<ShiftData> {
  const db = await requestData();
  const shift = await db.getOrCreateShift(shiftDateFor(now));
  const previousShift = await db.findPreviousShift(shift.shiftDate);

  const [entries, previousEntries, announcements, tasks, tags, tables, staff] =
    await Promise.all([
      db.listEntries(shift.id),
      previousShift ? db.listEntries(previousShift.id) : Promise.resolve([]),
      db.listAnnouncements(previousShift?.shiftDate ?? shift.shiftDate),
      db.listTasks(),
      db.listTags(),
      db.listDiningTables(),
      can(user.role, "announcement:manage")
        ? db.listLoginStaff()
        : Promise.resolve([]),
    ]);

  return {
    shift,
    entries,
    announcements,
    tasks,
    tags,
    tables,
    staff,
    handover: buildHandover({
      previousShift,
      previousEntries,
      tasks,
      announcements,
      tags,
      staffId: user.id,
      now,
    }),
  };
}

/** Счётчики для меню: открытые задачи и непрочитанные объявления. */
export async function loadBadges(user: SessionUser): Promise<{
  tasks: number;
  announcements: number;
}> {
  const db = await requestData();
  const today = shiftDateFor(new Date());
  const previous = await db.findPreviousShift(today);
  const [tasks, announcements] = await Promise.all([
    db.listTasks(),
    db.listAnnouncements(previous?.shiftDate ?? today),
  ]);
  return {
    tasks: openTasks(tasks).length,
    announcements: announcements.filter((entry) => isUnread(entry, user.id)).length,
  };
}
