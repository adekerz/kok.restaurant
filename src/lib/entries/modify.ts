/**
 * Правка, удаление и закрепление записи.
 *
 * Автор правит своё в течение короткого окна после создания — опечатку
 * исправить надо, а переписывать журнал задним числом нельзя. Убрать запись
 * из ленты может менеджер, и запись не стирается физически: след о том, что
 * она была и кто её убрал, важнее чистоты таблицы.
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, EntryOwnership } from "@/lib/data/types";
import { entryFields, shapeProblem, tagsProblem } from "./create";

/** Сколько автор может править свою запись. */
export const EDIT_WINDOW_MINUTES = 15;

const MINUTE_MS = 60 * 1000;

export type ModifyResult = { ok: true } | { ok: false; error: string };

const editSchema = entryFields.pick({ tagIds: true, note: true, tableCode: true });

export function editWindowLeft(
  entry: Pick<EntryOwnership, "createdAt">,
  now: Date,
): number {
  const closesAt =
    Date.parse(entry.createdAt) + EDIT_WINDOW_MINUTES * MINUTE_MS;
  return Math.max(0, closesAt - now.getTime());
}

/** Можно ли сейчас править эту запись. Тем же правилом пользуется интерфейс. */
export function canEditEntry(
  user: SessionUser,
  entry: Pick<EntryOwnership, "authorId" | "createdAt" | "deletedAt">,
  now: Date,
): boolean {
  if (entry.deletedAt) return false;
  if (!can(user.role, "entry:edit_own")) return false;
  if (entry.authorId !== user.id) return false;
  return editWindowLeft(entry, now) > 0;
}

export async function editEntry(options: {
  driver: DataDriver;
  user: SessionUser;
  entryId: string;
  input: unknown;
  now?: Date;
}): Promise<ModifyResult> {
  const now = options.now ?? new Date();

  const entry = await options.driver.findEntry(options.entryId);
  if (!entry || entry.deletedAt) {
    return { ok: false, error: "Запись не найдена" };
  }

  if (entry.authorId !== options.user.id) {
    return { ok: false, error: "Править можно только свою запись" };
  }
  if (!can(options.user.role, "entry:edit_own")) {
    return { ok: false, error: new ForbiddenError("entry:edit_own").message };
  }
  if (editWindowLeft(entry, now) === 0) {
    return {
      ok: false,
      error: `Править запись можно ${EDIT_WINDOW_MINUTES} минут после создания`,
    };
  }

  const parsed = editSchema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const { tagIds, note, tableCode } = parsed.data;

  // Тип записи при правке не меняется: объявление остаётся объявлением.
  const problem = shapeProblem({
    kind: entry.kind,
    tagIds,
    tableCode,
    needsAction: false,
    pinned: false,
  });
  if (problem) return { ok: false, error: problem };

  if (tagIds.length > 0) {
    // Выключенный тег, который уже стоял на записи, при правке не мешает.
    const badTag = tagsProblem(tagIds, await options.driver.listTags(), {
      allowInactive: entry.tagIds,
    });
    if (badTag) return { ok: false, error: badTag };
  }

  if (tableCode !== null) {
    const tables = await options.driver.listDiningTables();
    if (!tables.some((table) => table.code === tableCode)) {
      return { ok: false, error: "Такого стола нет" };
    }
  }

  await options.driver.updateEntry(options.entryId, { tagIds, note, tableCode });
  return { ok: true };
}

const idSchema = z.object({ entryId: z.string().min(1) });

export async function deleteEntry(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ModifyResult> {
  if (!can(options.user.role, "entry:delete_any")) {
    return { ok: false, error: new ForbiddenError("entry:delete_any").message };
  }

  const parsed = idSchema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: "Запись не найдена" };
  }

  const entry = await options.driver.findEntry(parsed.data.entryId);
  if (!entry || entry.deletedAt) {
    return { ok: false, error: "Запись не найдена" };
  }

  await options.driver.softDeleteEntry(parsed.data.entryId, options.user.id);
  return { ok: true };
}

const pinSchema = z.object({ entryId: z.string().min(1), pinned: z.boolean() });

/** Закрепить объявление наверху ленты или открепить. */
export async function pinAnnouncement(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ModifyResult> {
  if (!can(options.user.role, "announcement:manage")) {
    return { ok: false, error: new ForbiddenError("announcement:manage").message };
  }
  const parsed = pinSchema.safeParse(options.input);
  if (!parsed.success) return { ok: false, error: "Запись не найдена" };

  const entry = await options.driver.findEntry(parsed.data.entryId);
  if (!entry || entry.deletedAt) return { ok: false, error: "Запись не найдена" };
  if (entry.kind !== "announcement") {
    return { ok: false, error: "Закрепить можно только объявление" };
  }

  await options.driver.setEntryPinned(parsed.data.entryId, parsed.data.pinned);
  return { ok: true };
}

/** «Ознакомлен» под объявлением. Повторное нажатие ничего не ломает. */
export async function acknowledge(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ModifyResult> {
  if (!can(options.user.role, "announcement:acknowledge")) {
    return {
      ok: false,
      error: new ForbiddenError("announcement:acknowledge").message,
    };
  }
  const parsed = idSchema.safeParse(options.input);
  if (!parsed.success) return { ok: false, error: "Запись не найдена" };

  const entry = await options.driver.findEntry(parsed.data.entryId);
  if (!entry || entry.deletedAt || entry.kind !== "announcement") {
    return { ok: false, error: "Объявление не найдено" };
  }

  await options.driver.acknowledgeAnnouncement(parsed.data.entryId, options.user.id);
  return { ok: true };
}
