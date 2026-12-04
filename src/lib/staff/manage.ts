/**
 * Управление сотрудниками: сброс PIN, отключение, смена роли.
 *
 * Отключённый сотрудник теряет и текущую сессию: requireUser сверяет токен
 * с базой на каждом запросе, поэтому подписанный cookie перестаёт работать
 * сразу, а не через шестнадцать часов.
 */
import { z } from "zod";

import { hashPin } from "@/lib/auth/pin";
import { ForbiddenError, ROLES, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";

export type ManageResult = { ok: true } | { ok: false; error: string };

const pinSchema = z.object({
  staffId: z.uuid(),
  pin: z.string().regex(/^[0-9]{6}$/, "PIN — это ровно шесть цифр"),
});

const activeSchema = z.object({
  staffId: z.uuid(),
  active: z.boolean(),
});

const roleSchema = z.object({
  staffId: z.uuid(),
  role: z.enum(ROLES, { message: "Неизвестная роль" }),
});

function guard(user: SessionUser): string | null {
  return can(user.role, "staff:manage")
    ? null
    : new ForbiddenError("staff:manage").message;
}

export async function resetStaffPin(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ManageResult> {
  const denied = guard(options.user);
  if (denied) return { ok: false, error: denied };

  const parsed = pinSchema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  await options.driver.setStaffPin(
    parsed.data.staffId,
    await hashPin(parsed.data.pin),
  );
  return { ok: true };
}

export async function setStaffActive(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ManageResult> {
  const denied = guard(options.user);
  if (denied) return { ok: false, error: denied };

  const parsed = activeSchema.safeParse(options.input);
  if (!parsed.success) return { ok: false, error: "Неизвестный сотрудник" };

  // Отключив себя, последний администратор закрыл бы вход в админку навсегда.
  if (parsed.data.staffId === options.user.id && !parsed.data.active) {
    return { ok: false, error: "Нельзя отключить самого себя" };
  }

  await options.driver.setStaffActive(parsed.data.staffId, parsed.data.active);
  return { ok: true };
}

export async function setStaffRole(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<ManageResult> {
  const denied = guard(options.user);
  if (denied) return { ok: false, error: denied };

  const parsed = roleSchema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  if (parsed.data.staffId === options.user.id && parsed.data.role !== "admin") {
    return { ok: false, error: "Нельзя снять роль администратора с себя" };
  }

  await options.driver.setStaffRole(parsed.data.staffId, parsed.data.role);
  return { ok: true };
}
