import { describe, expect, it } from "vitest";

import type { EntryTagDef, FeedEntry } from "@/lib/data/types";
import {
  EMPTY_FILTER,
  authorsOf,
  filterEntries,
  isFilterEmpty,
  tablesOf,
  tagCounts,
} from "./filter";

const TAGS: EntryTagDef[] = [
  { id: "vip", label: "VIP", sort: 20, active: true },
  { id: "complaint", label: "Жалоба", sort: 50, active: true },
  { id: "dish", label: "Блюдо", sort: 70, active: true },
];

function entry(partial: Partial<FeedEntry> & { id: string }): FeedEntry {
  return {
    kind: "note",
    shiftDate: "2026-12-05",
    createdAt: "2026-12-05T15:00:00.000Z",
    editedAt: null,
    tagIds: [],
    note: "",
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

const entries = [
  entry({ id: "1", tagIds: ["vip", "complaint"], tableCode: "VIP 1", note: "Ёлку просили убрать" }),
  entry({ id: "2", tagIds: ["dish"], tableCode: "110", note: "Волос в салате", authorId: "b", authorName: "Ерлан", task: { id: "t", status: "open", closedByName: null } }),
  entry({ id: "3", tagIds: ["complaint"], tableCode: "110", note: "Долго несли счёт", task: { id: "t2", status: "done", closedByName: "Данияр" } }),
];

const ids = (list: FeedEntry[]) => list.map((e) => e.id);

describe("filterEntries", () => {
  it("без фильтров отдаёт всё", () => {
    expect(isFilterEmpty(EMPTY_FILTER)).toBe(true);
    expect(ids(filterEntries(entries, EMPTY_FILTER, TAGS))).toEqual(["1", "2", "3"]);
  });

  it("несколько тегов — любой из них", () => {
    expect(ids(filterEntries(entries, { ...EMPTY_FILTER, tagIds: ["vip", "dish"] }, TAGS))).toEqual(["1", "2"]);
  });

  it("стол, автор и «Требует действий» сужают выборку вместе с тегами", () => {
    expect(ids(filterEntries(entries, { ...EMPTY_FILTER, tableCode: "110" }, TAGS))).toEqual(["2", "3"]);
    expect(ids(filterEntries(entries, { ...EMPTY_FILTER, authorId: "b" }, TAGS))).toEqual(["2"]);
    expect(ids(filterEntries(entries, { ...EMPTY_FILTER, needsAction: true }, TAGS))).toEqual(["2"]);
    expect(
      ids(filterEntries(entries, { ...EMPTY_FILTER, tableCode: "110", tagIds: ["complaint"] }, TAGS)),
    ).toEqual(["3"]);
  });

  it("поиск: по тексту, тегу, столу и автору, без учёта регистра и «ё»", () => {
    const search = (query: string) => ids(filterEntries(entries, { ...EMPTY_FILTER, query }, TAGS));
    expect(search("елку")).toEqual(["1"]);
    expect(search("ЖАЛОБА")).toEqual(["1", "3"]);
    expect(search("стол 110")).toEqual(["2", "3"]);
    expect(search("ерлан салат")).toEqual(["2"]);
    expect(search("   ")).toEqual(["1", "2", "3"]);
  });
});

describe("помощники фильтров", () => {
  it("считает теги, авторов и столы смены", () => {
    expect(Object.fromEntries(tagCounts(entries))).toEqual({ vip: 1, complaint: 2, dish: 1 });
    expect(authorsOf(entries).map((a) => a.name)).toEqual(["Айгерим", "Ерлан"]);
    expect(tablesOf(entries, ["101", "110", "VIP 1", "Бар"])).toEqual(["110", "VIP 1"]);
  });
});
