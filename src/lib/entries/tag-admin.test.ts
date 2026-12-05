import { describe, expect, it, vi } from "vitest";

import type { Role } from "@/lib/auth/policy";
import type { DataDriver, EntryTagDef } from "@/lib/data/types";
import { addTag, changeTag } from "./tag-admin";

function makeDriver(tags: EntryTagDef[] = [
  { id: "a", label: "ДР", sort: 10, active: true },
  { id: "b", label: "VIP", sort: 20, active: true },
]) {
  return {
    listTags: vi.fn(async () => tags),
    createTag: vi.fn(async () => ({ id: "n", label: "x", sort: 30, active: true })),
    updateTag: vi.fn(async () => {}),
  } as unknown as DataDriver;
}

const as = (role: Role) => ({ id: "u", name: "Кто-то", role });

describe("addTag", () => {
  it("админ добавляет тег в конец справочника", async () => {
    const driver = makeDriver();
    expect(await addTag({ driver, user: as("admin"), input: { label: " Кальян " } })).toEqual({
      ok: true,
    });
    expect(driver.createTag).toHaveBeenCalledWith({ label: "Кальян", sort: 30 });
  });

  it.each(["manager", "waiter", "cook"] as const)("%s справочник не правит", async (role) => {
    const driver = makeDriver();
    expect((await addTag({ driver, user: as(role), input: { label: "Новый" } })).ok).toBe(false);
    expect(driver.createTag).not.toHaveBeenCalled();
  });

  it("не заводит дубль без учёта регистра", async () => {
    const driver = makeDriver();
    expect(await addTag({ driver, user: as("admin"), input: { label: "vip" } })).toEqual({
      ok: false,
      error: "Такой тег уже есть",
    });
  });
});

describe("changeTag", () => {
  it("переименовывает и выключает", async () => {
    const driver = makeDriver();
    expect(
      await changeTag({ driver, user: as("admin"), input: { tagId: "a", label: "День рождения" } }),
    ).toEqual({ ok: true });
    expect(
      await changeTag({ driver, user: as("admin"), input: { tagId: "a", active: false } }),
    ).toEqual({ ok: true });
    expect(driver.updateTag).toHaveBeenLastCalledWith("a", { active: false });
  });

  it("не оставляет справочник без включённых тегов", async () => {
    const driver = makeDriver([{ id: "a", label: "ДР", sort: 10, active: true }]);
    expect(
      await changeTag({ driver, user: as("admin"), input: { tagId: "a", active: false } }),
    ).toEqual({ ok: false, error: "Нужен хотя бы один включённый тег" });
  });

  it("не даёт переименовать в чужое название", async () => {
    const driver = makeDriver();
    expect(
      (await changeTag({ driver, user: as("admin"), input: { tagId: "a", label: "VIP" } })).ok,
    ).toBe(false);
  });
});
