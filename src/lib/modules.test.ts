import { describe, expect, it } from "vitest";

import { ROLES, can } from "@/lib/auth/policy";
import { MODULES, isActive, menuFor } from "./modules";

describe("реестр модулей", () => {
  it("идентификаторы и адреса уникальны", () => {
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(MODULES.length);
    expect(new Set(MODULES.map((m) => m.href)).size).toBe(MODULES.length);
  });

  it("planned-модули не попадают в меню ни одной роли", () => {
    const planned = MODULES.filter((m) => m.status === "planned").map((m) => m.id);
    expect(planned.length).toBeGreaterThan(0);
    for (const role of ROLES) {
      const ids = menuFor(role).map((m) => m.id);
      for (const id of planned) expect(ids).not.toContain(id);
    }
  });

  it("роли модуля совпадают с правами его действия", () => {
    for (const item of MODULES.filter((m) => m.requires)) {
      for (const role of ROLES) {
        expect(item.roles.includes(role), `${item.id} × ${role}`).toBe(
          can(role, item.requires!),
        );
      }
    }
  });

  it("официант видит рабочие разделы, но не администрирование", () => {
    const ids = menuFor("waiter").map((m) => m.id);
    expect(ids).toEqual(["dashboard", "logbook", "tasks", "announcements", "rules"]);
  });

  it("админ видит сотрудников и теги", () => {
    const ids = menuFor("admin").map((m) => m.id);
    expect(ids).toContain("staff");
    expect(ids).toContain("tags");
  });

  it("в нижней панели телефона не больше четырёх разделов плюс «Ещё»", () => {
    for (const role of ROLES) {
      expect(menuFor(role).filter((m) => m.primary).length).toBeLessThanOrEqual(4);
    }
  });
});

describe("isActive", () => {
  const home = MODULES.find((m) => m.id === "dashboard")!;
  const logbook = MODULES.find((m) => m.id === "logbook")!;

  it("главная активна только на корне", () => {
    expect(isActive(home, "/")).toBe(true);
    expect(isActive(home, "/logbook")).toBe(false);
  });

  it("раздел активен на своих вложенных адресах", () => {
    expect(isActive(logbook, "/logbook")).toBe(true);
    expect(isActive(logbook, "/logbook/x")).toBe(true);
    expect(isActive(logbook, "/logbooks")).toBe(false);
  });
});
