/**
 * Создание записи логбука.
 *
 * Отделено от server action и ничего не знает ни про формы, ни про cookie:
 * на вход драйвер, пользователь и сырые значения. Поэтому правила —
 * «Объявление ставит только менеджер», «у объявления нет стола» —
 * проверяются тестами на сервере, а не наличием кнопки в интерфейсе.
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";
import { shiftDateFor } from "@/lib/shift";
import { ANNOUNCEMENT_TAG, ENTRY_TAGS } from "./tags";

export const NOTE_MAX = 2000;

/** Снимок сжимается на клиенте до ~800 px, запас на мегабайт с лишним. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/webp"] as const;

export type EntryPhoto = {
  bytes: ArrayBuffer;
  contentType: string;
};

export const entryFields = z.object({
  tag: z.enum(ENTRY_TAGS, { message: "Выберите тег" }),
  note: z
    .string()
    .trim()
    .min(1, "Опишите, что случилось")
    .max(NOTE_MAX, `Не длиннее ${NOTE_MAX} символов`),
  tableCode: z.string().trim().min(1).max(32).nullable(),
  needsAction: z.boolean(),
});

export type CreateEntryResult = { ok: true } | { ok: false; error: string };

/**
 * Объявление — сообщение всей смене, а не происшествие за столом.
 * То же правило закреплено check-ограничением в базе.
 */
export function announcementProblem(fields: {
  tag: string;
  tableCode: string | null;
  needsAction: boolean;
}): string | null {
  if (fields.tag !== ANNOUNCEMENT_TAG) return null;
  if (fields.tableCode !== null) return "У объявления не бывает стола";
  if (fields.needsAction) return "Объявление не может требовать действий";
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
  const { tag, note, tableCode, needsAction } = parsed.data;

  // Права проверяем до любого обращения к базе.
  const action =
    tag === ANNOUNCEMENT_TAG ? "entry:create_announcement" : "entry:create";
  if (!can(options.user.role, action)) {
    return { ok: false, error: new ForbiddenError(action).message };
  }

  const problem = announcementProblem({ tag, tableCode, needsAction });
  if (problem) return { ok: false, error: problem };

  const { driver } = options;

  if (tableCode !== null) {
    const tables = await driver.listDiningTables();
    if (!tables.some((table) => table.code === tableCode)) {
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
    tag,
    note,
    tableCode,
    needsAction,
    photoPath,
  });

  // Запись с флагом превращается в задачу. Задача — единственный источник
  // статуса: лента читает его оттуда, а не из флага записи.
  if (needsAction) {
    await driver.createTask({
      title: taskTitle(note),
      category: tag,
      note: tableCode ? `Стол ${tableCode}` : null,
      sourceEntryId: entryId,
      createdBy: options.user.id,
    });
  }

  return { ok: true };
}

/** Заголовок задачи — первая строка записи, обрезанная по слову. */
export function taskTitle(note: string): string {
  const firstLine = note.split("\n")[0].trim();
  if (firstLine.length <= TASK_TITLE_MAX) return firstLine;
  const cut = firstLine.slice(0, TASK_TITLE_MAX);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

const TASK_TITLE_MAX = 90;
