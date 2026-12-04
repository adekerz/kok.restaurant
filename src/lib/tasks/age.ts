import { plural } from "@/lib/plural";
import { shiftDateFor } from "@/lib/shift";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Возраст задачи в сменах, а не в сутках: задача, заведённая вчера в 01:00,
 * для ресторана всё ещё «со вчерашней смены», а не «сегодняшняя».
 */
export function taskAgeInShifts(createdAt: string, now: Date = new Date()): number {
  const from = Date.parse(shiftDateFor(new Date(createdAt)));
  const to = Date.parse(shiftDateFor(now));
  return Math.max(0, Math.round((to - from) / DAY_MS));
}

/** Человекочитаемый возраст: «сегодня», «со вчера», «3 смены». */
export function formatTaskAge(createdAt: string, now: Date = new Date()): string {
  const shifts = taskAgeInShifts(createdAt, now);
  if (shifts === 0) return "сегодня";
  if (shifts === 1) return "со вчера";
  return `${shifts} ${plural(shifts, "смена", "смены", "смен")}`;
}
