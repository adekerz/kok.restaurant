/**
 * Создание записи логбука.
 *
 * Отделено от server action и ничего не знает ни про формы, ни про cookie:
 * на вход драйвер, пользователь и сырые значения. Поэтому правила —
 * «объявление пишет только менеджер», «у объявления нет стола» —
 * проверяются тестами на сервере, а не наличием кнопки в интерфейсе.
 *
 * Тегов у записи может быть несколько, и они ничего не включают сами.
 * Задача рождается только из флага «Требует действий».
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, EntryKind, EntryTagDef } from "@/lib/data/types";
import { shiftDateFor } from "@/lib/shift";
import { MAX_TAGS_PER_ENTRY, tagLabels } from "./tags";

export const NOTE_MAX = 2000;

/** Снимок сжимается на клиенте до ~800 px, запас на мегабайт с лишним. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/webp"] as const;

export type EntryPhoto = {
  bytes: ArrayBuffer;
  contentType: string;
};

const note = z
  .string()
  .trim()
  .min(1, "Опишите, что случилось")
  .max(NOTE_MAX, `Не длиннее ${NOTE_MAX} символов`);

const tagIds = z
  .array(z.string().min(1).max(64))
  .max(MAX_TAGS_PER_ENTRY, `Не больше ${MAX_TAGS_PER_ENTRY} тегов`)
  .transform((ids) => [...new Set(ids)]);

export const entryFields = z.object({
  kind: z.enum(["note", "announcement"]).default("note"),
  tagIds,
  note,
  tableCode: z.string().trim().min(1).max(32).nullable(),
  needsAction: z.boolean(),
  pinned: z.boolean().default(false),
});

export type EntryFields = z.infer<typeof entryFields>;

export type CreateEntryResult = { ok: true } | { ok: false; error: string };

/**
 * Правила формы записи по её типу. То же закреплено check-ограничениями
 * в базе: объявление без стола, флага и тегов; обычной записи нужен тег.
 */
export function shapeProblem(fields: {
  kind: EntryKind;
  tagIds: string[];
  tableCode: string | null;
  needsAction: boolean;
  pinned: boolean;
}): string | null {
  if (fields.kind === "announcement") {
    if (fields.tableCode !== null) return "У объявления не бывает стола";
    if (fields.needsAction) return "Объявление не может требовать действий";
    if (fields.tagIds.length > 0) return "У объявления нет тегов";
    return null;
  }
  if (fields.pinned) return "Закрепить можно только объявление";
  if (fields.tagIds.length === 0) return "Выберите хотя бы один тег";
  return null;
}

/** Все ли теги есть в справочнике; новые записи — только с активными. */
export function tagsProblem(
  ids: string[],
  dictionary: EntryTagDef[],
  options: { allowInactive: readonly string[] } = { allowInactive: [] },
): string | null {
  const byId = new Map(dictionary.map((tag) => [tag.id, tag]));
  for (const id of ids) {
    const tag = byId.get(id);
    if (!tag) return "Такого тега нет";
    if (!tag.active && !options.allowInactive.includes(id)) {
      return `Тег «${tag.label}» больше не используется`;
    }
  }
  return null;
}

export async function createEntry(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
  photo?: EntryPhoto | null;
  now?: Date;
}): Promise<CreateEntryResult> {
  const parsed = entryFields.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const fields = parsed.data;

  // Права проверяем до любого обращения к базе.
  const action =
    fields.kind === "announcement" ? "entry:create_announcement" : "entry:create";
  if (!can(options.user.role, action)) {
    return { ok: false, error: new ForbiddenError(action).message };
  }

  const problem = shapeProblem(fields);
  if (problem) return { ok: false, error: problem };

  const { driver } = options;

  const dictionary = fields.tagIds.length > 0 ? await driver.listTags() : [];
  const badTag = tagsProblem(fields.tagIds, dictionary);
  if (badTag) return { ok: false, error: badTag };

  if (fields.tableCode !== null) {
    const tables = await driver.listDiningTables();
    if (!tables.some((table) => table.code === fields.tableCode)) {
      return { ok: false, error: "Такого стола нет" };
    }
  }

  const { photo } = options;
  if (photo) {
    if (!(PHOTO_TYPES as readonly string[]).includes(photo.contentType)) {
      return { ok: false, error: "Фото должно быть JPEG или WebP" };
    }
    if (photo.bytes.byteLength > PHOTO_MAX_BYTES) {
      return { ok: false, error: "Фото слишком большое" };
    }
  }

  const shift = await driver.getOrCreateShift(
    shiftDateFor(options.now ?? new Date()),
  );

  // Фото кладём до записи: если хранилище откажет, записи с битой
  // ссылкой не останется.
  const photoPath = photo ? await driver.uploadEntryPhoto(photo) : null;

  const entryId = await driver.createEntry({
    shiftId: shift.id,
    authorId: options.user.id,
    kind: fields.kind,
    tagIds: fields.tagIds,
    note: fields.note,
    tableCode: fields.tableCode,
    needsAction: fields.needsAction,
    pinned: fields.kind === "announcement" && fields.pinned,
    photoPath,
  });

  // Задача рождается только из флага, теги на это не влияют. Задача —
  // единственный источник статуса: лента читает его оттуда.
  if (fields.needsAction) {
    await driver.createTask({
      title: taskTitle(fields.note),
      category: tagLabels(fields.tagIds, dictionary)[0] ?? "Без тега",
      note: fields.tableCode ? `Стол ${fields.tableCode}` : null,
      sourceEntryId: entryId,
      createdBy: options.user.id,
    });
  }

  return { ok: true };
}

/** Заголовок задачи — первая строка записи, обрезанная по слову. */
export function taskTitle(text: string): string {
  const firstLine = text.split("\n")[0].trim();
  if (firstLine.length <= TASK_TITLE_MAX) return firstLine;
  const cut = firstLine.slice(0, TASK_TITLE_MAX);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

const TASK_TITLE_MAX = 90;
