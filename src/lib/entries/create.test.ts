import { describe, expect, it, vi } from "vitest";

import type { SessionUser } from "@/lib/auth/token";
import type { DataDriver, DiningTable } from "@/lib/data/types";
import { NOTE_MAX, PHOTO_MAX_BYTES, createEntry } from "./create";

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

const valid = {
  tag: "Сервис",
  note: "Долгая подача горячего",
  tableCode: "110",
  needsAction: true,
};

const announcement = {
  tag: "Объявление",
  note: "Завтра лайнап в 12:30",
  tableCode: null,
  needsAction: false,
};

describe("createEntry", () => {
  it("записывает обычную запись официанта", async () => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input: valid });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalledWith({
      shiftId: "shift-1",
      authorId: waiter.id,
      tag: "Сервис",
      note: "Долгая подача горячего",
      tableCode: "110",
      needsAction: true,
      photoPath: null,
    });
  });

  it("не даёт официанту поставить объявление и ничего не пишет", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: announcement,
    });

    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
    expect(driver.getOrCreateShift).not.toHaveBeenCalled();
  });

  it("разрешает объявление менеджеру", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: announcement,
    });

    expect(result).toEqual({ ok: true });
    expect(driver.createEntry).toHaveBeenCalled();
  });

  it("у объявления не бывает стола", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...announcement, tableCode: "110" },
    });

    expect(result).toEqual({ ok: false, error: "У объявления не бывает стола" });
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("объявление не может требовать действий", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: manager,
      input: { ...announcement, needsAction: true },
    });

    expect(result).toEqual({
      ok: false,
      error: "Объявление не может требовать действий",
    });
    expect(driver.createEntry).not.toHaveBeenCalled();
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

  it.each<[unknown, string]>([
    [{ ...valid, tag: "" }, "без тега"],
    [{ ...valid, tag: "Погода" }, "с неизвестным тегом"],
    [{ ...valid, tag: ["Сервис"] }, "со списком вместо тега"],
    [{ ...valid, note: "   " }, "с пустым текстом"],
    [{ ...valid, note: "x".repeat(NOTE_MAX + 1) }, "со слишком длинным текстом"],
    [{ ...valid, tableCode: "999" }, "с несуществующим столом"],
  ])("отклоняет запись %#: %s", async (input) => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input });
    expect(result.ok).toBe(false);
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("превращает запись с флагом в задачу", async () => {
    const driver = makeDriver();
    await createEntry({ driver, user: waiter, input: valid });

    expect(driver.createTask).toHaveBeenCalledWith({
      title: "Долгая подача горячего",
      category: "Сервис",
      note: "Стол 110",
      sourceEntryId: "entry-1",
      createdBy: waiter.id,
    });
  });

  it("не заводит задачу без флага", async () => {
    const driver = makeDriver();
    await createEntry({
      driver,
      user: waiter,
      input: { ...valid, needsAction: false },
    });

    expect(driver.createEntry).toHaveBeenCalled();
    expect(driver.createTask).not.toHaveBeenCalled();
  });

  it("обрезает длинный текст в заголовке задачи по слову", async () => {
    const driver = makeDriver();
    const long =
      "Кондиционер в основном зале гонит холодный воздух прямо на столы " +
      "у окна, гости просят пледы весь вечер подряд";
    await createEntry({ driver, user: waiter, input: { ...valid, note: long } });

    const { title } = vi.mocked(driver.createTask).mock.calls[0][0];
    expect(title.length).toBeLessThanOrEqual(91);
    expect(title.endsWith("…")).toBe(true);
    expect(long.startsWith(title.slice(0, -1))).toBe(true);
  });

  it("берёт в заголовок задачи только первую строку", async () => {
    const driver = makeDriver();
    await createEntry({
      driver,
      user: waiter,
      input: { ...valid, note: "Сломалась печь\nМастер приедет завтра" },
    });

    const { title } = vi.mocked(driver.createTask).mock.calls[0][0];
    expect(title).toBe("Сломалась печь");
  });

  it("кладёт фото в хранилище и запоминает путь", async () => {
    const driver = makeDriver();
    const photo = { bytes: new ArrayBuffer(1024), contentType: "image/jpeg" };
    const result = await createEntry({ driver, user: waiter, input: valid, photo });

    expect(result).toEqual({ ok: true });
    expect(driver.uploadEntryPhoto).toHaveBeenCalledWith(photo);
    expect(vi.mocked(driver.createEntry).mock.calls[0][0].photoPath).toBe(
      "2026-12-05/photo.jpg",
    );
  });

  it.each<[{ bytes: ArrayBuffer; contentType: string }, string]>([
    [{ bytes: new ArrayBuffer(16), contentType: "image/gif" }, "чужой формат"],
    [
      { bytes: new ArrayBuffer(PHOTO_MAX_BYTES + 1), contentType: "image/jpeg" },
      "слишком большое",
    ],
  ])("отклоняет фото: %#  %s", async (photo) => {
    const driver = makeDriver();
    const result = await createEntry({ driver, user: waiter, input: valid, photo });

    expect(result.ok).toBe(false);
    expect(driver.uploadEntryPhoto).not.toHaveBeenCalled();
    expect(driver.createEntry).not.toHaveBeenCalled();
  });

  it("принимает запись без стола", async () => {
    const driver = makeDriver();
    const result = await createEntry({
      driver,
      user: waiter,
      input: { ...valid, tag: "Стоп-лист", tableCode: null },
    });
    expect(result).toEqual({ ok: true });
    expect(driver.listDiningTables).not.toHaveBeenCalled();
  });
});
