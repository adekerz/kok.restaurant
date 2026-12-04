/**
 * Счётчики смены: «по броням» и «без брони».
 *
 * Как и остальная логика, отделены от формы и проверяются тестами:
 * править их может только менеджер.
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";

export const COUNT_MAX = 999;

/** Пустая строка означает «не заполнено», а не ноль. */
const count = z
  .union([z.literal(""), z.coerce.number().int().min(0).max(COUNT_MAX)])
  .transform((value) => (value === "" ? null : value));

const schema = z.object({
  shiftId: z.string().min(1),
  booked: count,
  walkins: count,
});

export type SetCountsResult = { ok: true } | { ok: false; error: string };

export async function setShiftCounts(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<SetCountsResult> {
  if (!can(options.user.role, "shift:set_counts")) {
    return { ok: false, error: new ForbiddenError("shift:set_counts").message };
  }

  const parsed = schema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: `Введите целое число от 0 до ${COUNT_MAX}` };
  }

  await options.driver.setShiftCounts(parsed.data.shiftId, {
    booked: parsed.data.booked,
    walkins: parsed.data.walkins,
  });

  return { ok: true };
}
