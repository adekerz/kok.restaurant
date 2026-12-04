import { describe, expect, it, vi } from "vitest";

import { verifyPin } from "@/lib/auth/pin";
import type { Role } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, NewStaff } from "@/lib/data/types";
import { createStaffMember } from "./create";

function makeDriver() {
  const created: NewStaff[] = [];
  const driver = {
    createStaff: vi.fn(async (input: NewStaff) => {
      created.push(input);
      return { id: "new-id", name: input.name, role: input.role };
    }),
  } as unknown as DataDriver;
  return { driver, created };
}

function user(role: Role): SessionUser {
  return { id: "someone", name: "Кто-то", role };
}

const input = { name: "Айгерим", role: "waiter", pin: "493021" };

describe("createStaffMember", () => {
  it("позволяет админу завести сотрудника", async () => {
    const { driver, created } = makeDriver();
    const result = await createStaffMember({
      driver,
      user: user("admin"),
      input,
    });

    expect(result.ok).toBe(true);
    expect(created).toHaveLength(1);
    expect(created[0].name).toBe("Айгерим");
  });

  it("хранит PIN только хешем", async () => {
    const { driver, created } = makeDriver();
    await createStaffMember({ driver, user: user("admin"), input });

    expect(created[0].pinHash).not.toContain("493021");
    await expect(verifyPin("493021", created[0].pinHash)).resolves.toBe(true);
  });

  it.each(["waiter", "manager"] as const)(
    "не даёт роли %s заводить сотрудников",
    async (role) => {
      const { driver } = makeDriver();
      const result = await createStaffMember({ driver, user: user(role), input });

      expect(result.ok).toBe(false);
      expect(driver.createStaff).not.toHaveBeenCalled();
    },
  );

  it.each([
    { ...input, pin: "12345" },
    { ...input, pin: "абвгде" },
    { ...input, name: "  " },
    { ...input, role: "owner" },
  ])("отклоняет негодные значения %#", async (bad) => {
    const { driver } = makeDriver();
    const result = await createStaffMember({
      driver,
      user: user("admin"),
      input: bad,
    });

    expect(result.ok).toBe(false);
    expect(driver.createStaff).not.toHaveBeenCalled();
  });
});
