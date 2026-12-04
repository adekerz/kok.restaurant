/** Русская форма существительного при числе: 1 запись, 2 записи, 5 записей. */
export function plural(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(count) % 100;
  if (abs >= 11 && abs <= 14) return many;
  switch (abs % 10) {
    case 1:
      return one;
    case 2:
    case 3:
    case 4:
      return few;
    default:
      return many;
  }
}

export function entriesWord(count: number): string {
  return plural(count, "запись", "записи", "записей");
}

export function minutesWord(count: number): string {
  return plural(count, "минуту", "минуты", "минут");
}
