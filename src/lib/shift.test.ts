import { describe, expect, it } from "vitest";
import {
  RESTAURANT_TIMEZONE,
  formatEntryTime,
  formatShiftDate,
  shiftDateFor,
} from "./shift";

/** Момент времени, заданный местным временем Астаны (UTC+5). */
function almaty(local: string): Date {
  return new Date(`${local}+05:00`);
}

describe("shiftDateFor", () => {
  it("относит вечер к своей дате", () => {
    expect(shiftDateFor(almaty("2026-12-04T13:00:00"))).toBe("2026-12-04");
    expect(shiftDateFor(almaty("2026-12-04T23:30:00"))).toBe("2026-12-04");
  });

  it("не рвёт смену в полночь", () => {
    expect(shiftDateFor(almaty("2026-12-05T00:30:00"))).toBe("2026-12-04");
  });

  it("держит смену до закрытия в пятницу и субботу", () => {
    // Ночь с пятницы на субботу, закрытие в 02:00:
    // запись всё ещё относится к пятничной смене.
    expect(shiftDateFor(almaty("2026-12-05T01:45:00"))).toBe("2026-12-04");
  });

  it("переключает смену ровно в 05:00", () => {
    expect(shiftDateFor(almaty("2026-12-05T04:59:59"))).toBe("2026-12-04");
    expect(shiftDateFor(almaty("2026-12-05T05:00:00"))).toBe("2026-12-05");
  });

  it("корректно переходит через месяц и год", () => {
    expect(shiftDateFor(almaty("2027-01-01T02:00:00"))).toBe("2026-12-31");
    expect(shiftDateFor(almaty("2026-03-01T03:00:00"))).toBe("2026-02-28");
  });

  it("не зависит от того, как задан момент времени", () => {
    // Один и тот же момент: 00:30 в Астане и 19:30 предыдущего дня в UTC.
    expect(shiftDateFor(new Date("2026-12-04T19:30:00Z"))).toBe("2026-12-04");
  });

  it("считает Астану как UTC+5", () => {
    const offset = new Intl.DateTimeFormat("en-US", {
      timeZone: RESTAURANT_TIMEZONE,
      timeZoneName: "longOffset",
    })
      .formatToParts(new Date("2026-12-04T12:00:00Z"))
      .find((p) => p.type === "timeZoneName")?.value;
    expect(offset).toBe("GMT+05:00");
  });
});

describe("formatShiftDate", () => {
  it("даёт короткий русский заголовок", () => {
    expect(formatShiftDate("2026-12-04")).toBe("пт, 4 декабря");
  });
});

describe("formatEntryTime", () => {
  it("показывает местное время Астаны", () => {
    // 19:30 UTC — это 00:30 следующего дня в Астане.
    expect(formatEntryTime("2026-12-04T19:30:00Z")).toBe("00:30");
  });

  it("показывает полночь как 00, а не 24", () => {
    expect(formatEntryTime("2026-12-04T19:00:00Z")).toBe("00:00");
  });
});
