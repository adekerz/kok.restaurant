import { describe, expect, it, vi } from "vitest";

import type { Role } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";
import { updateTaskStatus } from "./update";

function makeDriver() {
  return { setTaskStatus: vi.fn(async () => {}) } as unknown as DataDriver;
}

function user(role: Role): SessionUser {
  return { id: "someone", name: "Кто-то", role };
}

const input = { taskId: "task-1", status: "done" };

describe("updateTaskStatus", () => {
  it.each(["manager", "admin"] as const)("%s закрывает задачу", async (role) => {
    const driver = makeDriver();
    const result = await updateTaskStatus({ driver, user: user(role), input });

    expect(result).toEqual({ ok: true });
    expect(driver.setTaskStatus).toHaveBeenCalledWith(
      "task-1",
      "done",
      "someone",
    );
  });

  it("официант не может менять статус и до базы не доходит", async () => {
    const driver = makeDriver();
    const result = await updateTaskStatus({
      driver,
      user: user("waiter"),
      input,
    });

    expect(result.ok).toBe(false);
    expect(driver.setTaskStatus).not.toHaveBeenCalled();
  });

  it.each([
    { taskId: "task-1", status: "cancelled" },
    { taskId: "", status: "done" },
    { taskId: "task-1" },
  ])("отклоняет негодные значения %#", async (bad) => {
    const driver = makeDriver();
    const result = await updateTaskStatus({
      driver,
      user: user("manager"),
      input: bad,
    });

    expect(result.ok).toBe(false);
    expect(driver.setTaskStatus).not.toHaveBeenCalled();
  });
});
