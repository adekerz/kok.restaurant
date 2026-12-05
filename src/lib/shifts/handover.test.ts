import { describe, expect, it } from "vitest";

import type { EntryTagDef, FeedEntry, Shift, Task } from "@/lib/data/types";
import { buildHandover, isHandoverEmpty, isUnread } from "./handover";

const TAGS: EntryTagDef[] = [
  { id: "vip", label: "VIP", sort: 20, active: true },
  { id: "complaint", label: "Жалоба", sort: 50, active: true },
  { id: "equipment", label: "Оборудование/температура", sort: 100, active: true },
  { id: "service", label: "Сервис", sort: 120, active: true },
];

const previousShift: Shift = { id: "s-1", shiftDate: "2026-12-04", booked: 18, walkins: 9 };
const NOW = new Date("2026-12-05T14:00:00+05:00");

function entry(partial: Partial<FeedEntry> & { id: string }): FeedEntry {
  return {
    kind: "note",
    shiftDate: "2026-12-04",
    createdAt: "2026-12-04T15:00:00.000Z",
    editedAt: null,
    tagIds: ["service"],
    note: "Текст",
    tableCode: null,
    authorId: "waiter",
    authorName: "Айгерим",
    photoUrl: null,
    task: null,
    pinned: false,
    reads: [],
    ...partial,
  };
}

function task(partial: Partial<Task> & { id: string }): Task {
  return {
    title: "Задача",
    category: "Сервис",
    status: "open",
    note: null,
    createdAt: "2026-12-04T15:00:00.000Z",
    closedAt: null,
    closedByName: null,
    sourceEntryId: null,
    ...partial,
  };
}

describe("buildHandover", () => {
  const handover = buildHandover({
    previousShift,
    previousEntries: [
      entry({ id: "1", tagIds: ["complaint", "service"], note: "Жалоба на подачу" }),
      entry({ id: "2", tagIds: ["service"], note: "Обычное" }),
      entry({ id: "3", tagIds: ["equipment"], note: "Холодно в лаундже" }),
      entry({ id: "4", tagIds: ["vip"], note: "VIP 1 до 01:30" }),
      entry({ id: "5", kind: "announcement", tagIds: [], note: "Лайнап" }),
    ],
    tasks: [
      task({ id: "new", createdAt: "2026-12-04T15:00:00.000Z" }),
      task({ id: "old", createdAt: "2026-12-01T15:00:00.000Z" }),
      task({ id: "done", status: "done" }),
    ],
    announcements: [
      entry({ id: "a1", kind: "announcement", tagIds: [], authorId: "boss" }),
      entry({
        id: "a2",
        kind: "announcement",
        tagIds: [],
        authorId: "boss",
        reads: [{ staffId: "me", readAt: "2026-12-04T10:00:00.000Z" }],
      }),
      entry({ id: "a3", kind: "announcement", tagIds: [], authorId: "me" }),
    ],
    tags: TAGS,
    staffId: "me",
    now: NOW,
  });

  it("берёт открытые задачи, самые старые сверху, с возрастом в сменах", () => {
    expect(handover.openTasks.map((t) => [t.id, t.ageInShifts])).toEqual([
      ["old", 4],
      ["new", 1],
    ]);
  });

  it("выносит жалобы, оборудование и VIP прошлой смены", () => {
    expect(handover.highlights.map((e) => e.id)).toEqual(["1", "3", "4"]);
  });

  it("показывает только непрочитанные чужие объявления", () => {
    expect(handover.unread.map((e) => e.id)).toEqual(["a1"]);
  });

  it("сводит итоги прошлой смены", () => {
    expect(handover.previous).toEqual({ shift: previousShift, notes: 4 });
  });

  it("пустая передача — когда нечего передавать", () => {
    expect(isHandoverEmpty(handover)).toBe(false);
    expect(
      isHandoverEmpty(
        buildHandover({
          previousShift: null,
          previousEntries: [],
          tasks: [],
          announcements: [],
          tags: TAGS,
          staffId: "me",
          now: NOW,
        }),
      ),
    ).toBe(true);
  });
});

describe("isUnread", () => {
  it("обычная запись не бывает непрочитанной", () => {
    expect(isUnread(entry({ id: "1" }), "me")).toBe(false);
  });
});
