import { describe, expect, it, vi } from "vitest";

import type { Role } from "@/lib/auth/policy";
import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, DiningTable, EntryOwnership } from "@/lib/data/types";
import { EDIT_WINDOW_MINUTES, canEditEntry, deleteEntry, editEntry } from "./modify";

const TABLES: DiningTable[] = [{ code: "110", zone: "restaurant", sort: 110 }];

const AUTHOR = "11111111-1111-4111-8111-111111111111";
const CREATED = "2026-12-05T18:00:00.000Z";

function makeDriver(entry: Partial<EntryOwnership> = {}) {
  const record: EntryOwnership = {
    id: "entry-1",
    authorId: AUTHOR,
    createdAt: CREATED,
    deletedAt: null,
    ...entry,
  };
  return {
    findEntry: vi.fn(async () => record),
    listDiningTables: vi.fn(async () => TABLES),
    updateEntry: vi.fn(async () => {}),
    softDeleteEntry: vi.fn(async () => {}),
  } as unknown as DataDriver;
}

function user(role: Role, id = AUTHOR): SessionUser {
  return { id, name: "Кто-то", role };
}

const inWindow = new Date("2026-12-05T18:10:00.000Z");
const afterWindow = new Date("2026-12-05T18:16:00.000Z");

const edit = { tag: "Сервис", note: "Исправленный текст", tableCode: "110" };

describe("editEntry", () => {
  it("автор правит свою запись внутри окна", async () => {
    const driver = makeDriver();
    const result = await editEntry({
      driver,
      user: user("waiter"),
      entryId: "entry-1",
      input: edit,
      now: inWindow,
    });

    expect(result).toEqual({ ok: true });
    expect(driver.updateEntry).toHaveBeenCalledWith("entry-1", {
      tag: "Сервис",
      note: "Исправленный текст",
      tableCode: "110",
    });
  });

  it(`не даёт править позже ${EDIT_WINDOW_MINUTES} минут`, async () => {
    const driver = makeDriver();
    const result = await editEntry({
      driver,
      user: user("waiter"),
      entryId: "entry-1",
      input: edit,
      now: afterWindow,
    });

    expect(result.ok).toBe(false);
    expect(driver.updateEntry).not.toHaveBeenCalled();
  });

  it.each(["waiter", "manager", "admin"] as const)(
    "%s не правит чужую запись",
    async (role) => {
      const driver = makeDriver();
      const result = await editEntry({
        driver,
        user: user(role, "someone-else"),
        entryId: "entry-1",
        input: edit,
        now: inWindow,
      });

      expect(result.ok).toBe(false);
      expect(driver.updateEntry).not.toHaveBeenCalled();
    },
  );

  it("не правит удалённую запись", async () => {
    const driver = makeDriver({ deletedAt: "2026-12-05T18:05:00.000Z" });
    const result = await editEntry({
      driver,
      user: user("waiter"),
      entryId: "entry-1",
      input: edit,
      now: inWindow,
    });

    expect(result.ok).toBe(false);
    expect(driver.updateEntry).not.toHaveBeenCalled();
  });

  it("не даёт приписать столу объявление", async () => {
    const driver = makeDriver();
    const result = await editEntry({
      driver,
      user: user("manager"),
      entryId: "entry-1",
      input: { ...edit, tag: "Объявление" },
      now: inWindow,
    });

    expect(result).toEqual({ ok: false, error: "У объявления не бывает стола" });
    expect(driver.updateEntry).not.toHaveBeenCalled();
  });
});

describe("canEditEntry", () => {
  const entry: EntryOwnership = {
    id: "entry-1",
    authorId: AUTHOR,
    createdAt: CREATED,
    deletedAt: null,
  };

  it("повторяет правило, по которому решает сервер", () => {
    expect(canEditEntry(user("waiter"), entry, inWindow)).toBe(true);
    expect(canEditEntry(user("waiter"), entry, afterWindow)).toBe(false);
    expect(canEditEntry(user("manager", "other"), entry, inWindow)).toBe(false);
    expect(
      canEditEntry(user("waiter"), { ...entry, deletedAt: CREATED }, inWindow),
    ).toBe(false);
  });
});

describe("deleteEntry", () => {
  it.each(["manager", "admin"] as const)("%s убирает запись", async (role) => {
    const driver = makeDriver();
    const result = await deleteEntry({
      driver,
      user: user(role, "boss"),
      input: { entryId: "entry-1" },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.softDeleteEntry).toHaveBeenCalledWith("entry-1", "boss");
  });

  it("официант не удаляет чужую запись", async () => {
    const driver = makeDriver({ authorId: "someone-else" });
    const result = await deleteEntry({
      driver,
      user: user("waiter"),
      input: { entryId: "entry-1" },
    });

    expect(result.ok).toBe(false);
    expect(driver.softDeleteEntry).not.toHaveBeenCalled();
  });

  it("официант не удаляет и свою запись", async () => {
    const driver = makeDriver();
    const result = await deleteEntry({
      driver,
      user: user("waiter"),
      input: { entryId: "entry-1" },
    });

    expect(result.ok).toBe(false);
    expect(driver.softDeleteEntry).not.toHaveBeenCalled();
  });

  it("не удаляет дважды", async () => {
    const driver = makeDriver({ deletedAt: "2026-12-05T18:05:00.000Z" });
    const result = await deleteEntry({
      driver,
      user: user("manager", "boss"),
      input: { entryId: "entry-1" },
    });

    expect(result.ok).toBe(false);
    expect(driver.softDeleteEntry).not.toHaveBeenCalled();
  });
});
