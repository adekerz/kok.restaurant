import { describe, expect, it, vi } from "vitest";

import { verifyPin } from "@/lib/auth/pin";
import type { Role } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver } from "@/lib/data/types";
import { resetStaffPin, setStaffActive, setStaffRole } from "./manage";

const ADMIN = "33333333-3333-4333-8333-333333333333";
const OTHER = "11111111-1111-4111-8111-111111111111";

function makeDriver() {
  return {
    setStaffPin: vi.fn(async () => {}),
    setStaffActive: vi.fn(async () => {}),
    setStaffRole: vi.fn(async () => {}),
  } as unknown as DataDriver;
}

function user(role: Role, id = ADMIN): SessionUser {
  return { id, name: "Кто-то", role };
}

describe("resetStaffPin", () => {
  it("админ выдаёт новый PIN, в базу уходит только хеш", async () => {
    const driver = makeDriver();
    const result = await resetStaffPin({
      driver,
      user: user("admin"),
      input: { staffId: OTHER, pin: "654321" },
    });

    expect(result).toEqual({ ok: true });
    const [, hash] = vi.mocked(driver.setStaffPin).mock.calls[0];
    expect(hash).not.toContain("654321");
    await expect(verifyPin("654321", hash)).resolves.toBe(true);
  });

  it.each(["waiter", "manager"] as const)("%s не может", async (role) => {
    const driver = makeDriver();
    const result = await resetStaffPin({
      driver,
      user: user(role, OTHER),
      input: { staffId: OTHER, pin: "654321" },
    });

    expect(result.ok).toBe(false);
    expect(driver.setStaffPin).not.toHaveBeenCalled();
  });

  it("отвергает PIN неверного формата", async () => {
    const driver = makeDriver();
    const result = await resetStaffPin({
      driver,
      user: user("admin"),
      input: { staffId: OTHER, pin: "12345" },
    });

    expect(result.ok).toBe(false);
    expect(driver.setStaffPin).not.toHaveBeenCalled();
  });
});

describe("setStaffActive", () => {
  it("админ отключает сотрудника", async () => {
    const driver = makeDriver();
    const result = await setStaffActive({
      driver,
      user: user("admin"),
      input: { staffId: OTHER, active: false },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.setStaffActive).toHaveBeenCalledWith(OTHER, false);
  });

  it("не даёт отключить самого себя", async () => {
    const driver = makeDriver();
    const result = await setStaffActive({
      driver,
      user: user("admin"),
      input: { staffId: ADMIN, active: false },
    });

    expect(result).toEqual({ ok: false, error: "Нельзя отключить самого себя" });
    expect(driver.setStaffActive).not.toHaveBeenCalled();
  });

  it.each(["waiter", "manager"] as const)("%s не может", async (role) => {
    const driver = makeDriver();
    const result = await setStaffActive({
      driver,
      user: user(role, OTHER),
      input: { staffId: ADMIN, active: false },
    });

    expect(result.ok).toBe(false);
    expect(driver.setStaffActive).not.toHaveBeenCalled();
  });
});

describe("setStaffRole", () => {
  it("админ меняет роль", async () => {
    const driver = makeDriver();
    const result = await setStaffRole({
      driver,
      user: user("admin"),
      input: { staffId: OTHER, role: "manager" },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.setStaffRole).toHaveBeenCalledWith(OTHER, "manager");
  });

  it("не даёт снять админство с себя", async () => {
    const driver = makeDriver();
    const result = await setStaffRole({
      driver,
      user: user("admin"),
      input: { staffId: ADMIN, role: "waiter" },
    });

    expect(result.ok).toBe(false);
    expect(driver.setStaffRole).not.toHaveBeenCalled();
  });

  it("отвергает неизвестную роль", async () => {
    const driver = makeDriver();
    const result = await setStaffRole({
      driver,
      user: user("admin"),
      input: { staffId: OTHER, role: "owner" },
    });

    expect(result.ok).toBe(false);
    expect(driver.setStaffRole).not.toHaveBeenCalled();
  });
});
