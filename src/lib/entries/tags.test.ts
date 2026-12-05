import { describe, expect, it } from "vitest";

import type { EntryTagDef } from "@/lib/data/types";
import {
  activeTags,
  DEFAULT_TAGS,
  orderByRecent,
  pushRecent,
  RECENT_TAGS_LIMIT,
  tagIdsByLabel,
  tagLabels,
} from "./tags";

const tags: EntryTagDef[] = [
  { id: "c", label: "Жалоба", sort: 50, active: true },
  { id: "a", label: "ДР", sort: 10, active: true },
  { id: "b", label: "VIP", sort: 20, active: true },
  { id: "x", label: "Гости", sort: 1000, active: false },
];

describe("набор тегов", () => {
  it("собран по реальным отчётам и не содержит «Объявления»", () => {
    expect(DEFAULT_TAGS).toHaveLength(15);
    expect(DEFAULT_TAGS).not.toContain("Объявление");
    expect(new Set(DEFAULT_TAGS).size).toBe(DEFAULT_TAGS.length);
  });
});

describe("activeTags", () => {
  it("прячет выключенные и сортирует по справочнику", () => {
    expect(activeTags(tags).map((t) => t.label)).toEqual(["ДР", "VIP", "Жалоба"]);
  });
});

describe("tagLabels", () => {
  it("даёт подписи в порядке справочника, включая выключенные", () => {
    expect(tagLabels(["c", "x", "a"], tags)).toEqual(["ДР", "Жалоба", "Гости"]);
  });

  it("пропускает неизвестные идентификаторы", () => {
    expect(tagLabels(["zzz", "b"], tags)).toEqual(["VIP"]);
  });
});

describe("tagIdsByLabel", () => {
  it("находит идентификаторы по подписям", () => {
    expect([...tagIdsByLabel(["VIP", "Нет такого"], tags)]).toEqual(["b"]);
  });
});

describe("последние теги", () => {
  it("поднимает недавние наверх, остальное — по справочнику", () => {
    const ordered = orderByRecent(activeTags(tags), ["c"]);
    expect(ordered.map((t) => t.id)).toEqual(["c", "a", "b"]);
  });

  it("выбранные встают в начало без повторов и с пределом", () => {
    expect(pushRecent(["a", "b", "c"], ["c", "d"])).toEqual(["c", "d", "a", "b"]);
    const many = Array.from({ length: 10 }, (_, i) => `t${i}`);
    expect(pushRecent([], many)).toHaveLength(RECENT_TAGS_LIMIT);
  });
});
