/**
 * Смена статуса задачи.
 *
 * Как и остальная логика, отделена от формы: принимает драйвер, пользователя
 * и сырые значения, поэтому право «задачи закрывает менеджер» проверяется
 * тестами на сервере.
 */
import { z } from "zod";

import { ForbiddenError, can } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";

export const TASK_STATUSES = ["open", "in_progress", "done"] as const;

const schema = z.object({
  taskId: z.string().min(1),
  status: z.enum(TASK_STATUSES, { message: "Неизвестный статус" }),
});

export type UpdateTaskResult = { ok: true } | { ok: false; error: string };

export async function updateTaskStatus(options: {
  driver: DataDriver;
  user: SessionUser;
  input: unknown;
}): Promise<UpdateTaskResult> {
  if (!can(options.user.role, "task:update")) {
    return { ok: false, error: new ForbiddenError("task:update").message };
  }

  const parsed = schema.safeParse(options.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  await options.driver.setTaskStatus(
    parsed.data.taskId,
    parsed.data.status,
    options.user.id,
  );
  return { ok: true };
}
