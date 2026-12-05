import { describe, expect, it } from "vitest";

import type { EntryTagDef, FeedEntry, Shift, Task } from "@/lib/data/types";
import { DEFAULT_TAGS } from "@/lib/entries/tags";
import { buildShiftReport, reportDate } from "./report";

const TAGS: EntryTagDef[] = DEFAULT_TAGS.map((label, index) => ({
  id: `t${index + 1}`,
  label,
  sort: (index + 1) * 10,
  active: true,
}));

function tag(label: string): string {
  const found = TAGS.find((t) => t.label === label);
  if (!found) throw new Error(`Нет тега ${label}`);
  return found.id;
}

const shift: Shift = {
  id: "shift-1",
  shiftDate: "2026-11-28",
  booked: 24,
  walkins: 11,
};

/** Момент по местному времени Астаны (UTC+5). */
function at(local: string, day = "2026-11-28") {
  return new Date(`${day}T${local}:00+05:00`).toISOString();
}

function entry(partial: Partial<FeedEntry> & { id: string }): FeedEntry {
  return {
    kind: "note",
    shiftDate: shift.shiftDate,
    createdAt: at("20:00"),
    editedAt: null,
    tagIds: [tag("Сервис")],
    note: "Текст",
    tableCode: null,
    authorId: "a",
    authorName: "Айгерим",
    photoUrl: null,
    task: null,
    pinned: false,
    reads: [],
    ...partial,
  };
}

const NOW = new Date("2026-11-28T23:30:00+05:00");

describe("reportDate", () => {
  it("даёт день и месяц", () => {
    expect(reportDate("2026-12-05")).toBe("05.12");
    expect(reportDate("2027-01-09")).toBe("09.01");
  });
});

/**
 * Образец смены собран по темам реальных отчётов 24–30.11 из CLAUDE.md:
 * холод и пледы, волос в блюде, долгая подача, стоп-лист, Grey Goose,
 * молельная комната, указатели к лифту, комплимент с причиной.
 * Дословного текста отчёта в репозитории нет — формат повторяет описание:
 * «Отчет ДД.ММ», «По брони - N», «Без брони - N», блоки по авторам,
 * внутри «стол — текст» и теги кратко.
 */
describe("отчёт по образцу рабочей группы", () => {
  const entries: FeedEntry[] = [
    entry({
      id: "1",
      createdAt: at("14:10"),
      authorName: "Айгерим",
      tableCode: "203",
      tagIds: [tag("Оборудование/температура")],
      note: "В лаундже холодно, гости просили пледы",
      task: { id: "task-1", status: "open", closedByName: null },
    }),
    entry({
      id: "2",
      createdAt: at("19:45"),
      authorName: "Айгерим",
      tableCode: "112",
      tagIds: [tag("Долгая подача"), tag("Жалоба")],
      note: "Горячее ждали 40 минут.\nИзвинились, вынесли десерт",
    }),
    entry({
      id: "3",
      createdAt: at("20:05"),
      authorName: "Ерлан",
      tableCode: "107",
      tagIds: [tag("Блюдо"), tag("Жалоба"), tag("Комплимент")],
      note: "Волос в салате, блюдо заменили, комплимент от менеджера",
      task: { id: "task-2", status: "done", closedByName: "Данияр" },
    }),
    entry({
      id: "4",
      createdAt: at("20:30"),
      authorName: "Айгерим",
      tagIds: [tag("Стоп-лист")],
      note: "Закончился Grey Goose",
    }),
    entry({
      id: "5",
      createdAt: at("21:15"),
      authorName: "Ерлан",
      tableCode: "VIP 1",
      tagIds: [tag("VIP"), tag("ДР"), tag("Гость отеля")],
      note: "Отмечали день рождения, спросили, где молельная комната",
    }),
    entry({
      id: "6",
      createdAt: at("22:40"),
      authorName: "Ерлан",
      tagIds: [tag("Пожелание гостя")],
      note: "Гости не нашли лифт — нужны указатели",
    }),
    entry({
      id: "7",
      kind: "announcement",
      createdAt: at("12:50"),
      authorName: "Данияр",
      tagIds: [],
      note: "Лайнап завтра в 12:30",
    }),
  ];

  const tasks: Task[] = [
    {
      id: "task-0",
      title: "Не морозит холодильник в баре",
      category: "Оборудование/температура",
      status: "in_progress",
      note: null,
      createdAt: at("21:00", "2026-11-26"),
      closedAt: null,
      closedByName: null,
      sourceEntryId: "old",
    },
    {
      id: "task-1",
      title: "В лаундже холодно, гости просили пледы",
      category: "Оборудование/температура",
      status: "open",
      note: "Стол 203",
      createdAt: at("14:10"),
      closedAt: null,
      closedByName: null,
      sourceEntryId: "1",
    },
    {
      id: "task-2",
      title: "Волос в салате",
      category: "Блюдо",
      status: "done",
      note: "Стол 107",
      createdAt: at("20:05"),
      closedAt: at("20:20"),
      closedByName: "Данияр",
      sourceEntryId: "3",
    },
  ];

  it("собирается в формате, который менеджер пишет руками", () => {
    expect(buildShiftReport({ shift, entries, tasks, tags: TAGS, now: NOW })).toBe(
      [
        "Отчет 28.11",
        "По брони - 24",
        "Без брони - 11",
        "",
        "Объявления:",
        "- Лайнап завтра в 12:30",
        "",
        "Айгерим",
        "Стол 203 — В лаундже холодно, гости просили пледы (Оборудование/температура) [требует действий]",
        "Стол 112 — Горячее ждали 40 минут. / Извинились, вынесли десерт (Жалоба, Долгая подача)",
        "Закончился Grey Goose (Стоп-лист)",
        "",
        "Ерлан",
        "Стол 107 — Волос в салате, блюдо заменили, комплимент от менеджера (Комплимент, Жалоба, Блюдо) [решено]",
        "Стол VIP 1 — Отмечали день рождения, спросили, где молельная комната (ДР, VIP, Гость отеля)",
        "Гости не нашли лифт — нужны указатели (Пожелание гостя)",
        "",
        "Не закрыто:",
        "- Не морозит холодильник в баре (2 смены)",
        "- В лаундже холодно, гости просили пледы (Стол 203, сегодня)",
      ].join("\n"),
    );
  });

  it("каждая запись — ровно одна строка, даже с переносами внутри", () => {
    const report = buildShiftReport({ shift, entries, tasks, tags: TAGS, now: NOW });
    expect(report.split("\n").filter((l) => l.includes("Горячее"))).toHaveLength(1);
  });

  it("закреплённое объявление прошлой смены в отчёт этой смены не попадает", () => {
    const old = entry({
      id: "old-a",
      kind: "announcement",
      shiftDate: "2026-11-20",
      tagIds: [],
      pinned: true,
      note: "Старое закреплённое",
    });
    const report = buildShiftReport({
      shift,
      entries: [...entries, old],
      tasks,
      tags: TAGS,
      now: NOW,
    });
    expect(report).not.toContain("Старое закреплённое");
  });
});

describe("buildShiftReport", () => {
  it("показывает прочерк, когда счётчики не заполнены", () => {
    const report = buildShiftReport({
      shift: { ...shift, booked: null, walkins: null },
      entries: [],
      tasks: [],
      tags: TAGS,
      now: NOW,
    });
    expect(report).toContain("По брони - —");
    expect(report).toContain("Без брони - —");
    expect(report).toContain("Записей за смену нет");
  });

  it("не выводит раздел «Не закрыто», когда всё закрыто", () => {
    const report = buildShiftReport({
      shift,
      entries: [entry({ id: "1" })],
      tasks: [],
      tags: TAGS,
      now: NOW,
    });
    expect(report).not.toContain("Не закрыто");
  });

  it("группирует по авторам, а внутри по времени", () => {
    const report = buildShiftReport({
      shift,
      entries: [
        entry({ id: "1", createdAt: at("23:00"), note: "Поздняя" }),
        entry({ id: "2", createdAt: at("19:00"), note: "Ранняя" }),
      ],
      tasks: [],
      tags: TAGS,
      now: NOW,
    });
    expect(report.indexOf("Ранняя")).toBeLessThan(report.indexOf("Поздняя"));
  });
});
