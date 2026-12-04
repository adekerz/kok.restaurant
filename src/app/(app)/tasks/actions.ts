"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import type { TaskStatus } from "@/lib/data/types";
import { updateTaskStatus } from "@/lib/tasks/update";

export async function setTaskStatusAction(
  taskId: string,
  status: TaskStatus,
): Promise<{ ok: boolean; error: string | null }> {
  const user = await requireUser();

  const result = await updateTaskStatus({
    driver: data(),
    user,
    input: { taskId, status },
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  refresh();
  return { ok: true, error: null };
}
