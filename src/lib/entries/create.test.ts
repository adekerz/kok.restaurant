import { describe, expect, it, vi } from "vitest";

import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, DiningTable, EntryTagDef } from "@/lib/data/types";
import { NOTE_MAX, PHOTO_MAX_BYTES, createEntry, shapeProblem, taskTitle } from "./create";

const TABLES: DiningTable[] = [
  { code: "110", zone: "restaurant", sort: 110 },
  { code: "VIP 1", zone: "vip", sort: 301 },
];

const TAGS: EntryTagDef[] = [
  { id: "t-vip", label: "VIP", sort: 20, active: true },
  { id: "t-complaint", label: "Жалоба", sort: 50, active: true },
  { id: "t-dish", label: "Блюдо", sort: 70, active: true },
  { id: "t-old", label: "Гости", sort: 1000, active: false },
];

function makeDriver() {
  return {
    listDiningTables: vi.fn(async () => TABLES),
    listTags: vi.fn(async () => TAGS),
    getOrCreateShift: vi.fn(async (shiftDate: string) => ({
      id: "shift-1",
      shiftDate,
      booked: null,
      walkins: null,
    })),
    createEntry: vi.fn(async () => "entry-1"),
    createTask: vi.fn(async () => {}),
    uploadEntryPhoto: vi.fn(async () => "2026-12-05/photo.jpg"),
  } as unknown as DataDriver;
}

const waiter: SessionUser = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Айгерим",
  role: "waiter",
};
const manager: SessionUser = { ...waiter, name: "Данияр", role: "manager" };
const cook: SessionUser = { ...waiter, name: "Арман", role: "cook" };

const valid = {
  kind: "note",
  tagIds: ["t-complaint", "t-dish"],
  note: "Волос в салате",
  tableCode: "110",
  needsAction: true,
};

const announcement = {
  kind: "announcement",
  tagIds: [],
  note: "Завтра лайнап в 12:30",
  tableCode: null,
  needsAction: false,
};

describe("createEntry", () => {
  it("записывает запись с несколькими тегами", async () => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input: valid });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalledWith({
      shiftId: "shift-1",
      authorId: waiter.id,
      kind: "note",
      tagIds: ["t-complaint", "t-dish"],
      note: "Волос в салате",
      tableCode: "110",
      needsAction: true,
      pinned: false,
      photoPath: null,
    });
  });

  it("убирает повторы тегов", async () => {
    const driver = makeDriver();
    await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tagIds: ["t-vip", "t-vip"] },
    });
    expect(driver.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({ tagIds: ["t-vip"] }),
    );
  });

  it("не принимает запись без тегов", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tagIds: [] },
    });
    expect(result).toEqual({ ok: false, error: "Выберите хотя бы один тег" });
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("не принимает несуществующий тег", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tagIds: ["t-nope"] },
    });
    expect(result).toEqual({ ok: false, error: "Такого тега нет" });
  });

  it("не принимает выключенный тег в новой записи", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tagIds: ["t-old"] },
    });
    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("не даёт официанту написать объявление и ничего не пишет", async () => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input: announcement });

    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
    expect(driver.getOrCreateShift).not.toHaveBeenCalled();
  });

  it("повару — тоже: новые роли пока равны официанту", async () => {
    const driver = makeDriver();
    expect((await createEntry({ driver, user: cook, input: announcement })).ok).toBe(false);
    expect((await createEntry({ driver, user: cook, input: valid })).ok).toBe(true);
  });

  it("разрешает объявление менеджеру и закрепляет по просьбе", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...announcement, pinned: true },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "announcement", tagIds: [], pinned: true }),
    );
    expect(driver.createTask).not.toHaveBeenCalled();
  });

  it.each([
    [{ tableCode: "110" }, "У объявления не бывает стола"],
    [{ needsAction: true }, "Объявление не может требовать действий"],
    [{ tagIds: ["t-vip"] }, "У объявления нет тегов"],
  ])("объявление отвергается: %o", async (patch, error) => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...announcement, ...patch },
    });
    expect(result).toEqual({ ok: false, error });
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("закрепить обычную запись нельзя", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...valid, pinned: true },
    });
    expect(result).toEqual({ ok: false, error: "Закрепить можно только объявление" });
  });

  it("относит запись к смене по правилу границы", async () => {
    const driver = makeDriver();
    // 01:30 по Астане 6 декабря — всё ещё смена 5 декабря.
    await createEntry({
      driver,
      user: waiter,
      input: valid,
      now: new Date("2026-12-05T20:30:00.000Z"),
    });
    expect(driver.getOrCreateShift).toHaveBeenCalledWith("2026-12-05");
  });

  it("задача рождается только из флага, а категорией становится первый тег", async () => {
    const driver = makeDriver();
    await createEntry({ driver, user: waiter, input: valid });

    expect(driver.createTask).toHaveBeenCalledWith({
      title: "Волос в салате",
      category: "Жалоба",
      note: "Стол 110",
      sourceEntryId: "entry-1",
      createdBy: waiter.id,
    });
  });

  it("теги «Блюдо» и «Жалоба» без флага задачу не заводят", async () => {
    const driver = makeDriver();
    await createEntry({
      driver,
      user: waiter,
      input: { ...valid, needsAction: false },
    });
    expect(driver.createTask).not.toHaveBeenCalled();
  });

  it("кладёт фото в хранилище и запоминает путь", async () => {
    const driver = makeDriver();
    await createEntry({
      driver,
      user: waiter,
      input: valid,
      photo: { bytes: new ArrayBuffer(10), contentType: "image/jpeg" },
    });
    expect(driver.uploadEntryPhoto).toHaveBeenCalled();
    expect(driver.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({ photoPath: "2026-12-05/photo.jpg" }),
    );
  });

  it("отвергает слишком большое фото и чужой формат", async () => {
    const driver = makeDriver();
    const big = await createEntry({
      driver,
      user: waiter,
      input: valid,
      photo: { bytes: new ArrayBuffer(PHOTO_MAX_BYTES + 1), contentType: "image/jpeg" },
    });
    const gif = await createEntry({
      driver,
      user: waiter,
      input: valid,
      photo: { bytes: new ArrayBuffer(10), contentType: "image/gif" },
    });
    expect(big.ok).toBe(false);
    expect(gif.ok).toBe(false);
    expect(driver.uploadEntryPhoto).not.toHaveBeenCalled();
  });

  it("не принимает несуществующий стол и пустой или длинный текст", async () => {
    const driver = makeDriver();
    expect(
      (await createEntry({ driver, user: waiter, input: { ...valid, tableCode: "999" } })).ok,
    ).toBe(false);
    expect(
      (await createEntry({ driver, user: waiter, input: { ...valid, note: "   " } })).ok,
    ).toBe(false);
    expect(
      (
        await createEntry({
          driver,
          user: waiter,
          input: { ...valid, note: "a".repeat(NOTE_MAX + 1) },
        })
      ).ok,
    ).toBe(false);
  });

  it("принимает запись без стола", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tableCode: null },
    });
    expect(result).toEqual({ ok: true });
  });
});

describe("shapeProblem", () => {
  it("совпадает с ограничениями базы", () => {
    const base = { tagIds: [], tableCode: null, needsAction: false, pinned: false };
    expect(shapeProblem({ ...base, kind: "announcement" })).toBeNull();
    expect(shapeProblem({ ...base, kind: "announcement", pinned: true })).toBeNull();
    expect(shapeProblem({ ...base, kind: "note" })).not.toBeNull();
    expect(shapeProblem({ ...base, kind: "note", tagIds: ["x"] })).toBeNull();
  });
});

describe("taskTitle", () => {
  it("берёт первую строку и режет длинное по слову", () => {
    expect(taskTitle("Первая\nВторая")).toBe("Первая");
    const long = `${"слово ".repeat(30)}конец`;
    const title = taskTitle(long);
    expect(title.length).toBeLessThanOrEqual(91);
    expect(title.endsWith("…")).toBe(true);
  });
});
