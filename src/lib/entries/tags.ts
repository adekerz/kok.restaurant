/** Теги записей логбука. Порядок задаёт вид в форме и в полосе фильтров. */
export const ENTRY_TAGS = [
  "Гости",
  "Блюдо",
  "Оборудование",
  "Сервис",
  "Стоп-лист",
  "Комплимент",
  "Персонал",
  "Списание",
  "Объявление",
] as const;

export type EntryTag = (typeof ENTRY_TAGS)[number];

/** Объявления закрепляются наверху ленты; ставить их может только менеджер. */
export const ANNOUNCEMENT_TAG = "Объявление" satisfies EntryTag;

/** Эти теги на следующем этапе будут порождать задачи. */
export const TASK_TAGS = ["Блюдо", "Оборудование"] satisfies EntryTag[];

/** Теги, при которых стол не запрашивается. */
export const TABLELESS_TAGS = [
  "Стоп-лист",
  "Персонал",
  "Объявление",
] satisfies EntryTag[];

export function isEntryTag(value: unknown): value is EntryTag {
  return (
    typeof value === "string" && (ENTRY_TAGS as readonly string[]).includes(value)
  );
}
