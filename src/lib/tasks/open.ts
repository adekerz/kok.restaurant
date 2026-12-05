import type { FeedEntry, Task } from "@/lib/data/types";
import { isTaskOpen } from "@/lib/data/types";

/**
 * Открытые задачи — один предикат на всё приложение.
 *
 * Лента, вкладка «Задачи», карточка на главной и «Передача смены» обязаны
 * считать одинаково. Источник числа — таблица задач, а не флаг записи и
 * не записи текущей смены: задача переходит из смены в смену, пока её не
 * закроют.
 */
export function openTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => isTaskOpen(task.status));
}

/** Записи смены, по которым задача ещё не закрыта. */
export function entriesNeedingAction(entries: FeedEntry[]): FeedEntry[] {
  return entries.filter((entry) => entry.task && isTaskOpen(entry.task.status));
}

/**
 * Открытые задачи, чьих записей нет в ленте смены: они пришли из прошлых
 * смен или заведены не из записи. Вместе с entriesNeedingAction дают ровно
 * openTasks — на этом держится согласованность счётчиков.
 */
export function carriedOverTasks(tasks: Task[], entries: FeedEntry[]): Task[] {
  const inFeed = new Set(entries.map((entry) => entry.id));
  return openTasks(tasks).filter(
    (task) => !task.sourceEntryId || !inFeed.has(task.sourceEntryId),
  );
}
