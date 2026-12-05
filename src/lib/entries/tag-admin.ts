/**
 * Справочник тегов для администратора.
 *
 * Тег не удаляется, а выключается: записи прошлых смен продолжают его
 * показывать, а в форме он больше не предлагается. Переименование безопасно —
 * записи хранят идентификатор, а не подпись.
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";
import { TAG_LABEL_MAX } from "./tags";

export type TagAdminResult = { ok: true } | { ok: false; error: string };

const label = z
  .string()
  .trim()
  .min(1, "Введите название тега")
  .max(TAG_LABEL_MAX, `Не длиннее ${TAG_LABEL_MAX} символов`);

const createSchema = z.object({ label });
const editSchema = z.object({
  tagId: z.string().min(1),
  label: label.optional(),
  active: z.boolean().optional(),
  sort: z.number().int().min(0).max(10_000).optional(),
});

function guard(user: SessionUser): string | null {
  return can(user.role, "tags:manage")
    ? null
    : new ForbiddenError("tags:manage").message;
}

function sameLabel(a: string, b: string) {
  return a.localeCompare(b, "ru", { sensitivity: "base" }) === 0;
}

export async function addTag(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<TagAdminResult> {
  const denied = guard(options.user);
  if (denied) return { ok: false, error: denied };

  const parsed = createSchema.safeParse(options.input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const tags = await options.driver.listTags();
  if (tags.some((tag) => sameLabel(tag.label, parsed.data.label))) {
    return { ok: false, error: "Такой тег уже есть" };
  }

  const sort = Math.max(0, ...tags.filter((t) => t.sort < 1000).map((t) => t.sort)) + 10;
  await options.driver.createTag({ label: parsed.data.label, sort });
  return { ok: true };
}

export async function changeTag(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<TagAdminResult> {
  const denied = guard(options.user);
  if (denied) return { ok: false, error: denied };

  const parsed = editSchema.safeParse(options.input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { tagId, ...edit } = parsed.data;

  const tags = await options.driver.listTags();
  const current = tags.find((tag) => tag.id === tagId);
  if (!current) return { ok: false, error: "Тег не найден" };

  if (
    edit.label !== undefined &&
    tags.some((tag) => tag.id !== tagId && sameLabel(tag.label, edit.label!))
  ) {
    return { ok: false, error: "Такой тег уже есть" };
  }

  if (edit.active === false && tags.filter((tag) => tag.active).length <= 1) {
    return { ok: false, error: "Нужен хотя бы один включённый тег" };
  }

  await options.driver.updateTag(tagId, edit);
  return { ok: true };
}
