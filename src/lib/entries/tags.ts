import type { EntryTagDef } from "@/lib/data/types";

/**
 * Теги записей логбука.
 *
 * Набор собран по реальным отчётам смены и живёт в базе справочником
 * (entry_tags): админ правит его из приложения. Здесь — только исходный
 * набор для драйвера в памяти и миграции и помощники над справочником.
 *
 * «Объявление» тегом больше не является: это тип записи.
 */
export const DEFAULT_TAGS = [
  "ДР",
  "VIP",
  "Гость отеля",
  "Комплимент",
  "Жалоба",
  "Похвала",
  "Блюдо",
  "Долгая подача",
  "Стоп-лист",
  "Оборудование/температура",
  "Кальян",
  "Сервис",
  "Персонал",
  "Списание",
  "Пожелание гостя",
] as const;

/** Больше тегов на одну запись — уже не пометка, а шум. */
export const MAX_TAGS_PER_ENTRY = 8;

export const TAG_LABEL_MAX = 40;

/** Теги, которые в «Передаче смены» считаются ключевым прошлой смены. */
export const HANDOVER_TAGS = [
  "Жалоба",
  "Оборудование/температура",
  "VIP",
] as const;

/** Активные теги в порядке справочника — то, что предлагает форма. */
export function activeTags(tags: EntryTagDef[]): EntryTagDef[] {
  return tags
    .filter((tag) => tag.active)
    .sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label, "ru"));
}

/** Подписи тегов записи в порядке справочника; неизвестные пропускаются. */
export function tagLabels(tagIds: string[], tags: EntryTagDef[]): string[] {
  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  return tagIds
    .map((id) => byId.get(id))
    .filter((tag): tag is EntryTagDef => tag !== undefined)
    .sort((a, b) => a.sort - b.sort)
    .map((tag) => tag.label);
}

/** Идентификаторы тегов по подписям — для правил вида «жалобы прошлой смены». */
export function tagIdsByLabel(
  labels: readonly string[],
  tags: EntryTagDef[],
): Set<string> {
  const wanted = new Set(labels);
  return new Set(tags.filter((tag) => wanted.has(tag.label)).map((tag) => tag.id));
}

/**
 * Последние использованные теги — вверху формы.
 *
 * Держатся на устройстве: телефон обычно личный, а запрос к серверу ради
 * порядка кнопок только замедлил бы открытие формы.
 */
export function orderByRecent(
  tags: EntryTagDef[],
  recent: string[],
): EntryTagDef[] {
  const rank = new Map(recent.map((id, index) => [id, index]));
  return [...tags].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.sort - b.sort;
  });
}

export const RECENT_TAGS_LIMIT = 6;

/** Новый список последних: выбранные теги встают в начало. */
export function pushRecent(recent: string[], used: string[]): string[] {
  const next = [...used, ...recent.filter((id) => !used.includes(id))];
  return next.slice(0, RECENT_TAGS_LIMIT);
}
