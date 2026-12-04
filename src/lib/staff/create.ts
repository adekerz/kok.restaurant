/**
 * Заведение сотрудника.
 *
 * Как и createEntry, отделено от формы: принимает драйвер, пользователя и
 * сырые значения, поэтому правило «сотрудников заводит только админ»
 * проверяется тестами на сервере.
 */
import { z } from "zod";

import { hashPin } from "@/lib/auth/pin";
import { ForbiddenError, ROLES, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, StaffSummary } from "@/lib/data/types";

const schema = z.object({
  name: z.string().trim().min(1, "Укажите имя").max(80, "Слишком длинное имя"),
  role: z.enum(ROLES, { message: "Неизвестная роль" }),
  pin: z.string().regex(/^[0-9]{6}$/, "PIN — это ровно шесть цифр"),
});

export type CreateStaffResult =
  | { ok: true; staff: StaffSummary }
  | { ok: false; error: string };

export async function createStaffMember(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<CreateStaffResult> {
  // Права — до разбора значений: чужому незачем знать, что мы валидируем.
  if (!can(options.user.role, "staff:manage")) {
    return { ok: false, error: new ForbiddenError("staff:manage").message };
  }

  const parsed = schema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const staff = await options.driver.createStaff({
    name: parsed.data.name,
    role: parsed.data.role,
    pinHash: await hashPin(parsed.data.pin),
  });

  return { ok: true, staff };
}
