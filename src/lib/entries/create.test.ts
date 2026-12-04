import { describe, expect, it, vi } from "vitest";

import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, DiningTable } from "@/lib/data/types";
import { NOTE_MAX, createEntry } from "./create";

const TABLES: DiningTable[] = [
  { code: "110", zone: "restaurant", sort: 110 },
  { code: "VIP 1", zone: "vip", sort: 301 },
];

function makeDriver() {
  return {
    listDiningTables: vi.fn(async () => TABLES),
    getOrCreateShift: vi.fn(async (shiftDate: string) => ({
      id: "shift-1",
      shiftDate,
      booked: null,
      walkins: null,
    })),
    createEntry: vi.fn(async () => {}),
  } as unknown as DataDriver;
}

const waiter: SessionUser = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Айгерим",
  role: "waiter",
};
const manager: SessionUser = { ...waiter, name: "Данияр", role: "manager" };

const valid = {
  tags: ["Сервис"],
  note: "Долгая подача горячего",
  tableCode: "110",
  needsAction: true,
};

describe("createEntry", () => {
  it("записывает обычную запись официанта", async () => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input: valid });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalledWith({
      shiftId: "shift-1",
      authorId: waiter.id,
      tags: ["Сервис"],
      note: "Долгая подача горячего",
      tableCode: "110",
      needsAction: true,
    });
  });

  it("не даёт официанту поставить объявление и ничего не пишет", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tags: ["Объявление"], tableCode: null },
    });

    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
    expect(driver.getOrCreateShift).not.toHaveBeenCalled();
  });

  it("не даёт официанту спрятать объявление среди других тегов", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tags: ["Сервис", "Объявление"] },
    });

    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("разрешает объявление менеджеру", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...valid, tags: ["Объявление"], tableCode: null },
    });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalled();
  });

  it("относит запись к смене по правилу границы", async () => {
    const driver = makeDriver();
    // 00:30 по Астане — это ещё вчерашняя смена.
    await createEntry({
      driver,
      user: waiter,
      input: valid,
      now: new Date("2026-12-04T19:30:00Z"),
    });
    expect(driver.getOrCreateShift).toHaveBeenCalledWith("2026-12-04");
  });

  it.each([
    [{ ...valid, tags: [] }, "без тегов"],
    [{ ...valid, tags: ["Погода"] }, "с неизвестным тегом"],
    [{ ...valid, note: "   " }, "с пустым текстом"],
    [{ ...valid, note: "x".repeat(NOTE_MAX + 1) }, "со слишком длинным текстом"],
    [{ ...valid, tableCode: "999" }, "с несуществующим столом"],
  ])("отклоняет запись %#: %s", async (input) => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input });
    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("принимает запись без стола", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tags: ["Стоп-лист"], tableCode: null },
    });
    expect(result).toEqual({ ok: true });
    expect(driver.listDiningTables).not.toHaveBeenCalled();
  });
});
