import { describe, expect, it, vi } from "vitest";

import type { Role } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";
import { COUNT_MAX, setShiftCounts } from "./counts";

function makeDriver() {
  return { setShiftCounts: vi.fn(async () => {}) } as unknown as DataDriver;
}

function user(role: Role): SessionUser {
  return { id: "someone", name: "Кто-то", role };
}

describe("setShiftCounts", () => {
  it.each(["manager", "admin"] as const)("%s правит счётчики", async (role) => {
    const driver = makeDriver();
    const result = await setShiftCounts({
      driver,
      user: user(role),
      input: { shiftId: "shift-1", booked: "24", walkins: "11" },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.setShiftCounts).toHaveBeenCalledWith("shift-1", {
      booked: 24,
      walkins: 11,
    });
  });

  it("официанту счётчики закрыты и до базы не доходит", async () => {
    const driver = makeDriver();
    const result = await setShiftCounts({
      driver,
      user: user("waiter"),
      input: { shiftId: "shift-1", booked: "24", walkins: "11" },
    });

    expect(result.ok).toBe(false);
    expect(driver.setShiftCounts).not.toHaveBeenCalled();
  });

  it("пустое поле означает «не заполнено», а не ноль", async () => {
    const driver = makeDriver();
    await setShiftCounts({
      driver,
      user: user("manager"),
      input: { shiftId: "shift-1", booked: "", walkins: "0" },
    });

    expect(driver.setShiftCounts).toHaveBeenCalledWith("shift-1", {
      booked: null,
      walkins: 0,
    });
  });

  it.each([
    { shiftId: "shift-1", booked: "-1", walkins: "0" },
    { shiftId: "shift-1", booked: "1.5", walkins: "0" },
    { shiftId: "shift-1", booked: String(COUNT_MAX + 1), walkins: "0" },
    { shiftId: "shift-1", booked: "много", walkins: "0" },
    { shiftId: "", booked: "1", walkins: "1" },
  ])("отклоняет негодные значения %#", async (input) => {
    const driver = makeDriver();
    const result = await setShiftCounts({
      driver,
      user: user("manager"),
      input,
    });

    expect(result.ok).toBe(false);
    expect(driver.setShiftCounts).not.toHaveBeenCalled();
  });
});
