import { beforeAll, describe, expect, it } from "vitest";

import type { SessionUser } from "@/lib/auth/token";
import { fakeDriver } from "@/lib/data/fake-driver";
import { createEntry } from "@/lib/entries/create";
import { shiftDateFor } from "@/lib/shift";
import { entriesNeedingAction, openTasks } from "./open";
import { updateTaskStatus } from "./update";

/**
 * Лента и вкладка «Задачи» обязаны показывать одно и то же число.
 *
 * Баг, ради которого написан этот тест: лента считала по флагу записи,
 * вкладка — по таблице задач. Записи, сделанные до появления задач, задач
 * не получили, а закрытие задачи не снимало флаг — числа расходились.
 */
const manager: SessionUser = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Данияр",
  role: "manager",
};

const driver = fakeDriver;

async function feed() {
  const shift = await driver.getOrCreateShift(shiftDateFor(new Date()));
  return driver.listEntries(shift.id);
}

/** Сколько открытых задач видит каждая сторона. */
async function counts() {
  const [entries, tasks] = await Promise.all([feed(), driver.listTasks()]);
  return {
    inFeed: entriesNeedingAction(entries).length,
    inTab: openTasks(tasks).length,
  };
}

beforeAll(async () => {
  await createEntry({
    driver,
    user: manager,
    input: {
      tag: "Блюдо",
      note: "Волос в салате",
      tableCode: "110",
      needsAction: true,
    },
  });
  await createEntry({
    driver,
    user: manager,
    input: {
      tag: "Оборудование",
      note: "Не морозит холодильник",
      tableCode: null,
      needsAction: true,
    },
  });
  await createEntry({
    driver,
    user: manager,
    input: {
      tag: "Гости",
      note: "Гость просил плед",
      tableCode: "119",
      needsAction: false,
    },
  });
});

describe("лента и вкладка «Задачи»", () => {
  it("считают открытые задачи одинаково", async () => {
    const { inFeed, inTab } = await counts();
    expect(inFeed).toBe(2);
    expect(inTab).toBe(2);
  });

  it("сходятся и после закрытия задачи", async () => {
    const tasks = await driver.listTasks();
    const first = openTasks(tasks)[0];

    await updateTaskStatus({
      driver,
      user: manager,
      input: { taskId: first.id, status: "done" },
    });

    const { inFeed, inTab } = await counts();
    expect(inFeed).toBe(1);
    expect(inTab).toBe(1);
  });

  it("закрытая задача перестаёт подсвечивать карточку и подписывается именем", async () => {
    const entries = await feed();
    const closed = entries.find((entry) => entry.task?.status === "done");

    expect(closed).toBeDefined();
    expect(closed?.task?.closedByName).toBe("Данияр");
    expect(entriesNeedingAction(entries)).not.toContainEqual(closed);
  });

  it("запись без флага задачи не заводит", async () => {
    const entries = await feed();
    const plain = entries.find((entry) => entry.note === "Гость просил плед");

    expect(plain?.task).toBeNull();
  });
});
