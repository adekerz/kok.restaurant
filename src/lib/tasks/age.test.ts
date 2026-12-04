import { describe, expect, it } from "vitest";

import { formatTaskAge, taskAgeInShifts } from "./age";

/** Момент времени по местному времени Астаны (UTC+5). */
function almaty(local: string) {
  return new Date(`${local}+05:00`);
}

describe("taskAgeInShifts", () => {
  it("считает задачу той же смены нулевой", () => {
    const created = almaty("2026-12-04T22:00:00").toISOString();
    expect(taskAgeInShifts(created, almaty("2026-12-04T23:30:00"))).toBe(0);
  });

  it("не стареет после полуночи внутри той же смены", () => {
    const created = almaty("2026-12-04T22:00:00").toISOString();
    // 01:00 следующих суток — это всё ещё смена 4 декабря.
    expect(taskAgeInShifts(created, almaty("2026-12-05T01:00:00"))).toBe(0);
  });

  it("стареет на одну смену после границы в 05:00", () => {
    const created = almaty("2026-12-04T22:00:00").toISOString();
    expect(taskAgeInShifts(created, almaty("2026-12-05T13:00:00"))).toBe(1);
  });

  it("считает несколько смен", () => {
    const created = almaty("2026-12-01T20:00:00").toISOString();
    expect(taskAgeInShifts(created, almaty("2026-12-06T13:00:00"))).toBe(5);
  });
});

describe("formatTaskAge", () => {
  it.each([
    ["2026-12-04T22:00:00", "2026-12-04T23:00:00", "сегодня"],
    ["2026-12-04T22:00:00", "2026-12-05T13:00:00", "со вчера"],
    ["2026-12-02T22:00:00", "2026-12-05T13:00:00", "3 смены"],
    ["2026-11-29T22:00:00", "2026-12-05T13:00:00", "6 смен"],
  ])("%s → %s", (created, now, expected) => {
    expect(formatTaskAge(almaty(created).toISOString(), almaty(now))).toBe(
      expected,
    );
  });
});
