/**
 * Фильтры ленты.
 *
 * Все записи смены уже на клиенте, поэтому фильтрация — чистая функция без
 * запросов: официант не ждёт сеть на каждое нажатие.
 */
import type { EntryTagDef, FeedEntry } from "@/lib/data/types";
import { isTaskOpen } from "@/lib/data/types";
import { tagLabels } from "./tags";

export type FeedFilter = {
  /** Любой из выбранных тегов. Пусто — без ограничения. */
  tagIds: string[];
  tableCode: string | null;
  authorId: string | null;
  /** Только записи с незакрытой задачей. */
  needsAction: boolean;
  query: string;
};

export const EMPTY_FILTER: FeedFilter = {
  tagIds: [],
  tableCode: null,
  authorId: null,
  needsAction: false,
  query: "",
};

export function isFilterEmpty(filter: FeedFilter): boolean {
  return (
    filter.tagIds.length === 0 &&
    filter.tableCode === null &&
    filter.authorId === null &&
    !filter.needsAction &&
    filter.query.trim() === ""
  );
}

/** «Ёлка» и «елка» — одно и то же; регистр не важен. */
export function normalize(text: string): string {
  return text.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
}

export function filterEntries(
  entries: FeedEntry[],
  filter: FeedFilter,
  tags: EntryTagDef[],
): FeedEntry[] {
  const words = normalize(filter.query).split(/\s+/).filter(Boolean);
  const wanted = new Set(filter.tagIds);

  return entries.filter((entry) => {
    if (wanted.size > 0 && !entry.tagIds.some((id) => wanted.has(id))) return false;
    if (filter.tableCode !== null && entry.tableCode !== filter.tableCode) return false;
    if (filter.authorId !== null && entry.authorId !== filter.authorId) return false;
    if (filter.needsAction && !(entry.task && isTaskOpen(entry.task.status))) {
      return false;
    }
    if (words.length > 0) {
      const haystack = normalize(
        [
          entry.note,
          entry.authorName,
          entry.tableCode ? `стол ${entry.tableCode}` : "",
          ...tagLabels(entry.tagIds, tags),
        ].join(" "),
      );
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}

/** Счётчики для чипов тегов: сколько записей смены несут каждый тег. */
export function tagCounts(entries: FeedEntry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const id of entry.tagIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** Авторы смены для фильтра — по имени. */
export function authorsOf(entries: FeedEntry[]): { id: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const entry of entries) seen.set(entry.authorId, entry.authorName);
  return [...seen]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

/** Столы, которые встречались в смене, — в порядке плана зала. */
export function tablesOf(entries: FeedEntry[], order: string[]): string[] {
  const used = new Set(entries.map((entry) => entry.tableCode).filter(Boolean));
  return order.filter((code) => used.has(code));
}
