import { beforeAll, describe, expect, it } from "vitest";

import type { SessionUser } from "@/lib/auth/token";
import { fakeDriver } from "@/lib/data/fake-driver";
import { createEntry } from "@/lib/entries/create";
import { shiftDateFor } from "@/lib/shift";
import { carriedOverTasks, entriesNeedingAction, openTasks } from "./open";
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

async function tagId(label: string) {
  const found = (await driver.listTags()).find((tag) => tag.label === label);
  if (!found) throw new Error(`Нет тега ${label}`);
  return found.id;
}

/**
 * Сколько открытых задач видит каждая сторона. Лента складывает записи
 * смены с открытой задачей и задачи, перенесённые из прошлых смен, —
 * ровно это показывает фильтр «Требует действий».
 */
async function counts() {
  const [entries, tasks] = await Promise.all([feed(), driver.listTasks()]);
  return {
    inFeed:
      entriesNeedingAction(entries).length +
      carriedOverTasks(tasks, entries).length,
    inTab: openTasks(tasks).length,
    carried: carriedOverTasks(tasks, entries).length,
  };
}

beforeAll(async () => {
  await createEntry({
    driver,
    user: manager,
    input: {
      kind: "note",
      tagIds: [await tagId("Блюдо"), await tagId("Жалоба")],
      note: "Волос в салате",
      tableCode: "110",
      needsAction: true,
    },
  });
  await createEntry({
    driver,
    user: manager,
    input: {
      kind: "note",
      tagIds: [await tagId("Оборудование/температура")],
      note: "Не морозит холодильник",
      tableCode: null,
      needsAction: true,
    },
  });
  await createEntry({
    driver,
    user: manager,
    input: {
      kind: "note",
      tagIds: [await tagId("Пожелание гостя"), await tagId("Жалоба")],
      note: "Гость просил плед",
      tableCode: "119",
      needsAction: false,
    },
  });
});

describe("лента и вкладка «Задачи»", () => {
  it("считают открытые задачи одинаково, включая перенесённые", async () => {
    const { inFeed, inTab, carried } = await counts();
    // Две задачи этой смены и одна, пришедшая со вчерашней.
    expect(carried).toBe(1);
    expect(inFeed).toBe(3);
    expect(inTab).toBe(3);
  });

  it("сходятся и после закрытия задачи", async () => {
    const [tasks, entries] = await Promise.all([driver.listTasks(), feed()]);
    const ids = new Set(entries.map((entry) => entry.id));
    const first = openTasks(tasks).find(
      (task) => task.sourceEntryId && ids.has(task.sourceEntryId),
    )!;

    await updateTaskStatus({
      driver,
      user: manager,
      input: { taskId: first.id, status: "done" },
    });

    const { inFeed, inTab } = await counts();
    expect(inFeed).toBe(2);
    expect(inTab).toBe(2);
  });

  it("закрытая задача перестаёт подсвечивать карточку и подписывается именем", async () => {
    const entries = await feed();
    const closed = entries.find((entry) => entry.task?.status === "done");

    expect(closed).toBeDefined();
    expect(closed?.task?.closedByName).toBe("Данияр");
    expect(entriesNeedingAction(entries)).not.toContainEqual(closed);
  });

  it("теги задач не заводят: «Жалоба» без флага остаётся записью", async () => {
    const entries = await feed();
    const plain = entries.find((entry) => entry.note === "Гость просил плед");

    expect(plain?.task).toBeNull();
  });
});
