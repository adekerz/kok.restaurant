/**
 * Драйвер в памяти для e2e-прогона.
 *
 * Включается только переменной KOK_DATA_DRIVER=fake и никогда не работает
 * на Vercel — проверка в ./index.ts. Нужен, чтобы Playwright проверял вёрстку
 * и сценарий входа, не трогая боевую базу и не оставляя в ней мусор.
 */
import { hashPin } from "@/lib/auth/pin";
import { shiftDateFor } from "@/lib/shift";
import type {
  DataDriver,
  DiningTable,
  FeedEntry,
  NewEntry,
  NewStaff,
  NewTask,
  Shift,
  StaffCredentials,
  StaffSummary,
  Task,
} from "./types";

/** Тестовые PIN. Боевых учётных записей здесь нет и быть не может. */
export const FAKE_PINS = {
  waiter: "111111",
  manager: "222222",
  admin: "333333",
  /** Отдельная учётка под проверку блокировки, чтобы не ломать остальные. */
  lockout: "444444",
} as const;

type StaffRow = StaffCredentials & { active: boolean };

const staff: StaffRow[] = [];
const shifts: Shift[] = [];
const entries: (FeedEntry & { shiftId: string })[] = [];
const tasks: Task[] = [];

/** Однопиксельный PNG: драйверу в памяти негде взять настоящее фото. */
const PLACEHOLDER_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const tables: DiningTable[] = [
  { code: "101", zone: "restaurant", sort: 101 },
  { code: "110", zone: "restaurant", sort: 110 },
  { code: "119", zone: "restaurant", sort: 119 },
  { code: "121", zone: "restaurant", sort: 121 },
  { code: "201", zone: "lounge", sort: 201 },
  { code: "VIP 1", zone: "vip", sort: 301 },
  { code: "Бар", zone: "bar", sort: 400 },
];

let seeded: Promise<void> | undefined;

async function seed() {
  const [waiter, manager, admin, lockout] = await Promise.all([
    hashPin(FAKE_PINS.waiter),
    hashPin(FAKE_PINS.manager),
    hashPin(FAKE_PINS.admin),
    hashPin(FAKE_PINS.lockout),
  ]);
  staff.push(
    row("11111111-1111-4111-8111-111111111111", "Айгерим", "waiter", waiter),
    row("22222222-2222-4222-8222-222222222222", "Данияр", "manager", manager),
    row("33333333-3333-4333-8333-333333333333", "Админ", "admin", admin),
    row("44444444-4444-4444-8444-444444444444", "Замок", "waiter", lockout),
  );
}

function row(
  id: string,
  name: string,
  role: StaffSummary["role"],
  pinHash: string,
): StaffRow {
  return {
    id,
    name,
    role,
    pinHash,
    failedAttempts: 0,
    lockedUntil: null,
    active: true,
  };
}

async function ready() {
  seeded ??= seed();
  await seeded;
}

function find(staffId: string) {
  return staff.find((candidate) => candidate.id === staffId);
}

function summary(value: StaffRow): StaffSummary {
  return { id: value.id, name: value.name, role: value.role };
}

export const fakeDriver: DataDriver = {
  async listLoginStaff() {
    await ready();
    return staff
      .filter((candidate) => candidate.active)
      .map(summary)
      .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  },

  async findCredentials(staffId) {
    await ready();
    const found = find(staffId);
    if (!found || !found.active) return null;
    return {
      ...summary(found),
      pinHash: found.pinHash,
      failedAttempts: found.failedAttempts,
      lockedUntil: found.lockedUntil,
    };
  },

  async registerFailedAttempt(staffId, failedAttempts, lockedUntil) {
    await ready();
    const found = find(staffId);
    if (!found) return;
    found.failedAttempts = failedAttempts;
    found.lockedUntil = lockedUntil;
  },

  async clearFailedAttempts(staffId) {
    await ready();
    const found = find(staffId);
    if (!found) return;
    found.failedAttempts = 0;
    found.lockedUntil = null;
  },

  async findStaff(staffId) {
    await ready();
    const found = find(staffId);
    return found && found.active ? summary(found) : null;
  },

  async createStaff(input: NewStaff) {
    await ready();
    const created = row(
      `99999999-9999-4999-8999-${String(staff.length).padStart(12, "0")}`,
      input.name,
      input.role,
      input.pinHash,
    );
    staff.push(created);
    return summary(created);
  },

  async listDiningTables() {
    return [...tables];
  },

  async getOrCreateShift(shiftDate) {
    const existing = shifts.find((shift) => shift.shiftDate === shiftDate);
    if (existing) return existing;
    const created: Shift = {
      id: `shift-${shiftDate}`,
      shiftDate,
      booked: null,
      walkins: null,
    };
    shifts.push(created);
    return created;
  },

  async listEntries(shiftId) {
    return entries
      .filter((entry) => entry.shiftId === shiftId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((entry) => ({
        id: entry.id,
        createdAt: entry.createdAt,
        tags: entry.tags,
        note: entry.note,
        tableCode: entry.tableCode,
        needsAction: entry.needsAction,
        authorName: entry.authorName,
        photoUrl: entry.photoUrl,
      }));
  },

  async createEntry(input: NewEntry) {
    await ready();
    const author = find(input.authorId);
    const id = `entry-${entries.length + 1}`;
    entries.push({
      id,
      shiftId: input.shiftId,
      createdAt: new Date().toISOString(),
      tags: input.tags,
      note: input.note,
      tableCode: input.tableCode,
      needsAction: input.needsAction,
      authorName: author?.name ?? "—",
      // Настоящего хранилища в тестах нет: показываем крошечную заглушку.
      photoUrl: input.photoPath ? PLACEHOLDER_PHOTO : null,
    });
    return id;
  },

  async uploadEntryPhoto({ contentType }) {
    const extension = contentType === "image/webp" ? "webp" : "jpg";
    return `fake/${Date.now()}.${extension}`;
  },

  async setShiftCounts(shiftId, counts) {
    const shift = shifts.find((candidate) => candidate.id === shiftId);
    if (!shift) return;
    shift.booked = counts.booked;
    shift.walkins = counts.walkins;
  },

  async listTasks() {
    return [...tasks].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async createTask(input: NewTask) {
    tasks.push({
      id: `task-${tasks.length + 1}`,
      title: input.title,
      category: input.category,
      status: "open",
      note: input.note,
      createdAt: new Date().toISOString(),
      closedAt: null,
      sourceEntryId: input.sourceEntryId,
    });
  },

  async setTaskStatus(taskId, status) {
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (!task) return;
    task.status = status;
    task.closedAt = status === "done" ? new Date().toISOString() : null;
  },
};

/** Дата смены «сейчас» — удобно для e2e. */
export function fakeCurrentShiftDate() {
  return shiftDateFor(new Date());
}
