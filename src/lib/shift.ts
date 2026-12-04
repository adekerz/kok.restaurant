/**
 * Граница смены.
 *
 * Ресторан открывается в 13:00 и закрывается в 01:00, по пятницам и субботам
 * в 02:00. Запись, сделанная после полуночи, относится к той же смене, что и
 * вечер до неё, поэтому сутки для логбука начинаются не в 00:00, а в 05:00 по
 * времени Астаны. Часы в Казахстане не переводят с марта 2024 года.
 */

export const RESTAURANT_TIMEZONE = "Asia/Almaty";

/** Час, с которого начинается новая смена. */
export const SHIFT_BOUNDARY_HOUR = 5;

const DAY_MS = 24 * 60 * 60 * 1000;

const localParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: RESTAURANT_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  // h23 важен: при hour12:false полночь в части сборок ICU приходит как «24».
  hourCycle: "h23",
});

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  const found = parts.find((p) => p.type === type);
  if (!found) {
    throw new Error(`Intl не вернул часть «${type}» для ${RESTAURANT_TIMEZONE}`);
  }
  return Number(found.value);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/**
 * Дата смены, которой принадлежит момент времени, в формате YYYY-MM-DD.
 * Это значение ложится в shifts.shift_date.
 */
export function shiftDateFor(instant: Date): string {
  const parts = localParts.formatToParts(instant);
  const year = part(parts, "year");
  const month = part(parts, "month");
  const day = part(parts, "day");
  const hour = part(parts, "hour");

  // Считаем в UTC, чтобы переход через месяц и год не зависел от часового
  // пояса машины, на которой выполняется код.
  const midnight = Date.UTC(year, month - 1, day);
  const shifted = new Date(
    hour < SHIFT_BOUNDARY_HOUR ? midnight - DAY_MS : midnight,
  );

  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
    shifted.getUTCDate(),
  )}`;
}

const shiftLabel = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "long",
});

/** Человекочитаемый заголовок смены, например «чт, 4 декабря». */
export function formatShiftDate(shiftDate: string): string {
  const [year, month, day] = shiftDate.split("-").map(Number);
  return shiftLabel.format(new Date(Date.UTC(year, month - 1, day)));
}
