import type { FeedEntry, Task } from "@/lib/data/types";
import { isTaskOpen } from "@/lib/data/types";

/**
 * Открытые задачи — один предикат на всё приложение.
 *
 * Лента и вкладка «Задачи» обязаны считать одинаково. Раньше лента смотрела
 * на entries.needs_action, а вкладка — на таблицу задач, и числа расходились.
 */
export function openTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => isTaskOpen(task.status));
}

/** Записи, по которым задача ещё не закрыта. */
export function entriesNeedingAction(entries: FeedEntry[]): FeedEntry[] {
  return entries.filter((entry) => entry.task && isTaskOpen(entry.task.status));
}
