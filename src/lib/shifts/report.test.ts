import { describe, expect, it } from "vitest";

import type { FeedEntry, Shift, Task } from "@/lib/data/types";
import { buildShiftReport, reportDate } from "./report";

const shift: Shift = {
  id: "shift-1",
  shiftDate: "2026-12-05",
  booked: 24,
  walkins: 11,
};

/** Момент по местному времени Астаны (UTC+5). */
function at(local: string) {
  return new Date(`2026-12-05T${local}:00+05:00`).toISOString();
}

function entry(partial: Partial<FeedEntry> & { id: string }): FeedEntry {
  return {
    createdAt: at("20:00"),
    editedAt: null,
    tag: "Сервис",
    note: "Текст",
    tableCode: null,
    authorId: "a",
    authorName: "Айгерим",
    photoUrl: null,
    task: null,
    ...partial,
  };
}

const NOW = new Date("2026-12-05T18:00:00+05:00");

describe("reportDate", () => {
  it("даёт день и месяц", () => {
    expect(reportDate("2026-12-05")).toBe("05.12");
    expect(reportDate("2027-01-09")).toBe("09.01");
  });
});

describe("buildShiftReport", () => {
  it("собирает отчёт в формате рабочей группы", () => {
    const entries: FeedEntry[] = [
      entry({
        id: "2",
        createdAt: at("22:10"),
        tag: "Стоп-лист",
        note: "Закончился Grey Goose",
      }),
      entry({
        id: "1",
        createdAt: at("21:43"),
        tag: "Сервис",
        tableCode: "110",
        note: "Долгая подача горячего",
        task: { id: "t1", status: "in_progress", closedByName: null },
      }),
      entry({
        id: "3",
        createdAt: at("20:05"),
        tag: "Объявление",
        note: "Завтра лайнап в 12:30",
        authorId: "m",
        authorName: "Данияр",
      }),
    ];

    const tasks: Task[] = [
      {
        id: "t1",
        title: "Долгая подача горячего",
        category: "Сервис",
        status: "in_progress",
        note: "Стол 110",
        createdAt: at("21:43"),
        closedAt: null,
        closedByName: null,
        sourceEntryId: "1",
      },
    ];

    expect(buildShiftReport({ shift, entries, tasks, now: NOW })).toBe(
      [
        "Отчет 05.12",
        "По брони - 24",
        "Без брони - 11",
        "",
        "Данияр",
        "20:05 Объявление — Завтра лайнап в 12:30",
        "",
        "Айгерим",
        "21:43 Стол 110 — Долгая подача горячего [в работе]",
        "22:10 Стоп-лист — Закончился Grey Goose",
        "",
        "Не закрыто:",
        "- Долгая подача горячего (Стол 110, сегодня)",
      ].join("\n"),
    );
  });

  it("показывает прочерк, когда счётчики не заполнены", () => {
    const report = buildShiftReport({
      shift: { ...shift, booked: null, walkins: null },
      entries: [],
      tasks: [],
      now: NOW,
    });
    expect(report).toContain("По брони - —");
    expect(report).toContain("Без брони - —");
    expect(report).toContain("Записей за смену нет");
  });

  it("не выводит раздел «Не закрыто», когда всё закрыто", () => {
    const tasks: Task[] = [
      {
        id: "t1",
        title: "Починили печь",
        category: "Оборудование",
        status: "done",
        note: null,
        createdAt: at("19:00"),
        closedAt: at("20:00"),
        closedByName: "Данияр",
        sourceEntryId: "1",
      },
    ];
    const report = buildShiftReport({
      shift,
      entries: [entry({ id: "1" })],
      tasks,
      now: NOW,
    });
    expect(report).not.toContain("Не закрыто");
  });

  it("схлопывает перенос строки внутри записи", () => {
    const report = buildShiftReport({
      shift,
      entries: [entry({ id: "1", note: "Сломалась печь\nМастер завтра" })],
      tasks: [],
      now: NOW,
    });
    expect(report).toContain("Сломалась печь / Мастер завтра");
    expect(report.split("\n").filter((l) => l.includes("Сломалась"))).toHaveLength(1);
  });

  it("группирует по авторам, а внутри по времени", () => {
    const entries = [
      entry({ id: "1", createdAt: at("23:00"), note: "Поздняя" }),
      entry({ id: "2", createdAt: at("19:00"), note: "Ранняя" }),
    ];
    const report = buildShiftReport({ shift, entries, tasks: [], now: NOW });
    expect(report.indexOf("Ранняя")).toBeLessThan(report.indexOf("Поздняя"));
  });
});
