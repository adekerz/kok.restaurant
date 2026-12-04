/**
 * Драйвер в памяти для e2e-прогона.
 *
 * Включается только переменной KOK_DATA_DRIVER=fake и никогда не работает
 * на Vercel — проверка в ./index.ts. Нужен, чтобы Playwright проверял вёрстку
 * и сценарии, не трогая боевую базу и не оставляя в ней мусор.
 */
import { hashPin } from "@/lib/auth/pin";
import { shiftDateFor } from "@/lib/shift";
import type {
  DataDriver,
  DiningTable,
  EntryEdit,
  FeedEntry,
  NewEntry,
  NewStaff,
  NewTask,
  Shift,
  StaffRecord,
  StaffSummary,
  Task,
  TaskStatus,
} from "./types";

/** Тестовые PIN. Боевых учётных записей здесь нет и быть не может. */
export const FAKE_PINS = {
  waiter: "111111",
  manager: "222222",
  admin: "333333",
  /** Отдельная учётка под проверку блокировки, чтобы не ломать остальные. */
  lockout: "444444",
} as const;

type StaffRow = StaffRecord & { pinHash: string; failedAttempts: number };
type EntryRow = FeedEntry & { shiftId: string; deletedAt: string | null };

type Store = {
  staff: StaffRow[];
  shifts: Shift[];
  entries: EntryRow[];
  tasks: Task[];
  seeded?: Promise<void>;
};

/**
 * Состояние живёт в globalThis, а не в модуле.
 *
 * Next раскладывает страницы, server actions и route handlers по разным
 * серверным бандлам, и у каждого оказывается своя копия модуля. Сотрудник,
 * заведённый через server action, тогда не виден обработчику входа — именно
 * на это наткнулся e2e-тест отключения.
 */
const store: Store = ((globalThis as Record<string, unknown>).__kokFakeStore ??= {
  staff: [],
  shifts: [],
  entries: [],
  tasks: [],
}) as Store;

const { staff, shifts, entries, tasks } = store;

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
  store.seeded ??= seed();
  await store.seeded;
}

function find(staffId: string) {
  return staff.find((candidate) => candidate.id === staffId);
}

function summary(value: StaffRow): StaffSummary {
  return { id: value.id, name: value.name, role: value.role };
}

function nameOf(staffId: string | null): string | null {
  if (!staffId) return null;
  return find(staffId)?.name ?? null;
}

export const fakeDriver: DataDriver = {
  async listLoginStaff() {
    await ready();
    return staff
      .filter((candidate) => candidate.active)
      .map(summary)
      .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  },

  async listAllStaff() {
    await ready();
    return staff
      .map((value) => ({
        id: value.id,
        name: value.name,
        role: value.role,
        active: value.active,
        lockedUntil: value.lockedUntil,
      }))
      .sort(
        (a, b) =>
          Number(b.active) - Number(a.active) ||
          a.name.localeCompare(b.name, "ru"),
      );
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

  async setStaffPin(staffId, pinHash) {
    await ready();
    const found = find(staffId);
    if (!found) return;
    found.pinHash = pinHash;
    found.failedAttempts = 0;
    found.lockedUntil = null;
  },

  async setStaffActive(staffId, active) {
    await ready();
    const found = find(staffId);
    if (found) found.active = active;
  },

  async setStaffRole(staffId, role) {
    await ready();
    const found = find(staffId);
    if (found) found.role = role;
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

  async setShiftCounts(shiftId, counts) {
    const shift = shifts.find((candidate) => candidate.id === shiftId);
    if (!shift) return;
    shift.booked = counts.booked;
    shift.walkins = counts.walkins;
  },

  async listEntries(shiftId) {
    await ready();
    return entries
      .filter((entry) => entry.shiftId === shiftId && !entry.deletedAt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((entry) => {
        const task = tasks.find((item) => item.sourceEntryId === entry.id);
        return {
          id: entry.id,
          createdAt: entry.createdAt,
          editedAt: entry.editedAt,
          tag: entry.tag,
          note: entry.note,
          tableCode: entry.tableCode,
          authorId: entry.authorId,
          authorName: entry.authorName,
          photoUrl: entry.photoUrl,
          task: task
            ? {
                id: task.id,
                status: task.status,
                closedByName: task.closedByName,
              }
            : null,
        };
      });
  },

  async findEntry(entryId) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (!entry) return null;
    return {
      id: entry.id,
      authorId: entry.authorId,
      createdAt: entry.createdAt,
      deletedAt: entry.deletedAt,
    };
  },

  async uploadEntryPhoto({ contentType }) {
    const extension = contentType === "image/webp" ? "webp" : "jpg";
    return `fake/${Date.now()}.${extension}`;
  },

  async createEntry(input: NewEntry) {
    await ready();
    const author = find(input.authorId);
    const id = `entry-${entries.length + 1}`;
    entries.push({
      id,
      shiftId: input.shiftId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      tag: input.tag,
      note: input.note,
      tableCode: input.tableCode,
      authorId: input.authorId,
      authorName: author?.name ?? "—",
      // Настоящего хранилища в тестах нет: показываем крошечную заглушку.
      photoUrl: input.photoPath ? PLACEHOLDER_PHOTO : null,
      task: null,
    });
    return id;
  },

  async updateEntry(entryId, edit: EntryEdit) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (!entry) return;
    entry.tag = edit.tag;
    entry.note = edit.note;
    entry.tableCode = edit.tableCode;
    entry.editedAt = new Date().toISOString();
  },

  async softDeleteEntry(entryId) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (entry) entry.deletedAt = new Date().toISOString();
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
      closedByName: null,
      sourceEntryId: input.sourceEntryId,
    });
  },

  async setTaskStatus(taskId, status: TaskStatus, byStaffId) {
    await ready();
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (!task) return;
    const done = status === "done";
    task.status = status;
    task.closedAt = done ? new Date().toISOString() : null;
    task.closedByName = done ? nameOf(byStaffId) : null;
  },
};

/** Дата смены «сейчас» — удобно для e2e. */
export function fakeCurrentShiftDate() {
  return shiftDateFor(new Date());
}
