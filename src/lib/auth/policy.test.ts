import { describe, expect, it } from "vitest";
import {
  ACTIONS,
  type Action,
  ForbiddenError,
  ROLES,
  type Role,
  can,
  isRole,
  requireAction,
} from "./policy";

/**
 * Ожидаемая таблица продублирована намеренно: если в policy.ts появится
 * действие или изменятся права, тест упадёт, а не промолчит.
 */
const LINE = { waiter: true, bartender: true, cook: true, host: true };
const NO_LINE = { waiter: false, bartender: false, cook: false, host: false };

const EXPECTED: Record<Action, Record<Role, boolean>> = {
  "entry:create": { ...LINE, manager: true, admin: true },
  "entry:create_announcement": { ...NO_LINE, manager: true, admin: true },
  "entry:edit_own": { ...LINE, manager: true, admin: true },
  "entry:delete_any": { ...NO_LINE, manager: true, admin: true },
  "announcement:acknowledge": { ...LINE, manager: true, admin: true },
  "announcement:manage": { ...NO_LINE, manager: true, admin: true },
  "shift:set_counts": { ...NO_LINE, manager: true, admin: true },
  "task:update": { ...NO_LINE, manager: true, admin: true },
  "report:export": { ...NO_LINE, manager: true, admin: true },
  "tags:manage": { ...NO_LINE, manager: false, admin: true },
  "staff:manage": { ...NO_LINE, manager: false, admin: true },
};

describe("таблица прав", () => {
  it("покрывает ровно те действия, что объявлены в policy", () => {
    expect(Object.keys(EXPECTED).sort()).toEqual([...ACTIONS].sort());
  });

  it.each(ACTIONS)("проверяет все роли для действия %s", (action) => {
    for (const role of ROLES) {
      expect(can(role, action)).toBe(EXPECTED[action][role]);
    }
  });
});

describe("роли-задел", () => {
  it("бармен, повар и хостес пока получают права официанта", () => {
    for (const action of ACTIONS) {
      for (const role of ["bartender", "cook", "host"] as const) {
        expect(can(role, action), `${role} × ${action}`).toBe(can("waiter", action));
      }
    }
  });
});

describe("requireAction", () => {
  it("пропускает разрешённое действие", () => {
    expect(() => requireAction("waiter", "entry:create")).not.toThrow();
  });

  it("официанту закрыты объявления", () => {
    expect(() => requireAction("waiter", "entry:create_announcement")).toThrow(
      ForbiddenError,
    );
  });

  it("менеджеру закрыто управление сотрудниками", () => {
    expect(() => requireAction("manager", "staff:manage")).toThrow(ForbiddenError);
  });

  it("сообщает об отказе, не раскрывая подробностей", () => {
    try {
      requireAction("waiter", "staff:manage");
      expect.unreachable("ожидался отказ");
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenError);
      expect((error as ForbiddenError).action).toBe("staff:manage");
      expect((error as ForbiddenError).message).not.toContain("staff:manage");
    }
  });
});

describe("isRole", () => {
  it.each(ROLES)("принимает роль %s", (role) => {
    expect(isRole(role)).toBe(true);
  });

  it.each([["owner"], [""], [null], [undefined], [42], [{}]])(
    "отвергает %s",
    (value) => {
      expect(isRole(value)).toBe(false);
    },
  );
});
