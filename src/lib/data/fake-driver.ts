/**
 * Драйвер в памяти для e2e-прогона.
 *
 * Включается только переменной KOK_DATA_DRIVER=fake и никогда не работает
 * на Vercel — проверка в ./index.ts. Нужен, чтобы Playwright проверял вёрстку
 * и сценарии, не трогая боевую базу и не оставляя в ней мусор.
 */
import { hashPin } from "@/lib/auth/pin";
import { shiftDateFor } from "@/lib/shift";
import { DEFAULT_TAGS } from "@/lib/entries/tags";
import type {
  AnnouncementRead,
  DataDriver,
  DiningTable,
  EntryEdit,
  EntryTagDef,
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
type EntryRow = Omit<FeedEntry, "task" | "reads" | "shiftDate"> & {
  shiftId: string;
  deletedAt: string | null;
};

type ReadRow = AnnouncementRead & { entryId: string };

type Store = {
  staff: StaffRow[];
  shifts: Shift[];
  entries: EntryRow[];
  tasks: Task[];
  tags: EntryTagDef[];
  reads: ReadRow[];
  /** Растёт на каждом изменении — это и есть метка для живого обновления. */
  version: number;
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
  tags: DEFAULT_TAGS.map((label, index) => ({
    id: `tag-${index + 1}`,
    label,
    sort: (index + 1) * 10,
    active: true,
  })),
  reads: [],
  version: 0,
}) as Store;

const { staff, shifts, entries, tasks, tags, reads } = store;

function touch() {
  store.version += 1;
}

/** Однопиксельный PNG: драйверу в памяти негде взять настоящее фото. */
const PLACEHOLDER_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/** Тот же план зала, что и в базе: зал 101–121, лаундж, VIP, бар. */
const tables: DiningTable[] = [
  ...Array.from({ length: 21 }, (_, i) => ({
    code: String(101 + i),
    zone: "restaurant" as const,
    sort: 101 + i,
  })),
  ...Array.from({ length: 6 }, (_, i) => ({
    code: String(201 + i),
    zone: "lounge" as const,
    sort: 201 + i,
  })),
  { code: "VIP 1", zone: "vip", sort: 301 },
  { code: "VIP 2", zone: "vip", sort: 302 },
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
  seedPreviousShift();
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Вчерашняя смена с типичными для отчётов происшествиями: без неё блок
 * «Передача смены» в e2e и на скриншотах был бы пустым.
 */
function seedPreviousShift() {
  const now = Date.now();
  const shiftDate = shiftDateFor(new Date(now - DAY_MS));
  const shift: Shift = {
    id: `shift-${shiftDate}`,
    shiftDate,
    booked: 18,
    walkins: 9,
  };
  shifts.push(shift);

  const tagId = (label: string) =>
    tags.find((tag) => tag.label === label)?.id ?? "";
  const at = (hoursAgo: number) => new Date(now - hoursAgo * 60 * 60 * 1000).toISOString();
  const manager = "22222222-2222-4222-8222-222222222222";
  const waiter = "11111111-1111-4111-8111-111111111111";

  const seeded: Array<Omit<EntryRow, "shiftId" | "editedAt" | "deletedAt" | "photoUrl">> = [
    {
      id: "seed-1",
      kind: "note",
      createdAt: at(26),
      tagIds: [tagId("Оборудование/температура")],
      note: "В лаундже холодно, гости просили пледы. Инженер отеля обещал посмотреть отопление.",
      tableCode: "203",
      authorId: waiter,
      authorName: "Айгерим",
      pinned: false,
    },
    {
      id: "seed-2",
      kind: "note",
      createdAt: at(25),
      tagIds: [tagId("Жалоба"), tagId("Долгая подача")],
      note: "Горячее ждали 40 минут, извинились, предложили десерт.",
      tableCode: "112",
      authorId: waiter,
      authorName: "Айгерим",
      pinned: false,
    },
    {
      id: "seed-3",
      kind: "note",
      createdAt: at(24.5),
      tagIds: [tagId("VIP"), tagId("ДР")],
      note: "Гости VIP 1 отмечали день рождения, просили караоке до 01:30.",
      tableCode: "VIP 1",
      authorId: manager,
      authorName: "Данияр",
      pinned: false,
    },
    {
      id: "seed-4",
      kind: "announcement",
      createdAt: at(27),
      tagIds: [],
      note: "С понедельника лайнап в 12:30: обновлённое меню завтраков.",
      tableCode: null,
      authorId: manager,
      authorName: "Данияр",
      pinned: true,
    },
  ];
  for (const entry of seeded) {
    entries.push({
      ...entry,
      shiftId: shift.id,
      editedAt: null,
      deletedAt: null,
      photoUrl: null,
    });
  }
  tasks.push({
    id: "seed-task-1",
    title: "В лаундже холодно, гости просили пледы.",
    category: "Оборудование/температура",
    status: "open",
    note: "Стол 203",
    createdAt: at(26),
    closedAt: null,
    closedByName: null,
    sourceEntryId: "seed-1",
  });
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

function shiftDateOf(shiftId: string): string {
  return shifts.find((shift) => shift.id === shiftId)?.shiftDate ?? "";
}

function toFeed(entry: EntryRow): FeedEntry {
  const task = tasks.find((item) => item.sourceEntryId === entry.id);
  return {
    id: entry.id,
    kind: entry.kind,
    shiftDate: shiftDateOf(entry.shiftId),
    createdAt: entry.createdAt,
    editedAt: entry.editedAt,
    tagIds: [...entry.tagIds],
    note: entry.note,
    tableCode: entry.tableCode,
    authorId: entry.authorId,
    authorName: entry.authorName,
    photoUrl: entry.photoUrl,
    pinned: entry.pinned,
    task: task
      ? { id: task.id, status: task.status, closedByName: task.closedByName }
      : null,
    reads:
      entry.kind === "announcement"
        ? reads
            .filter((read) => read.entryId === entry.id)
            .map(({ staffId, readAt }) => ({ staffId, readAt }))
        : [],
  };
}

const newestFirst = (a: EntryRow, b: EntryRow) =>
  b.createdAt.localeCompare(a.createdAt);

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
    touch();
    return summary(created);
  },

  async setStaffPin(staffId, pinHash) {
    await ready();
    const found = find(staffId);
    if (!found) return;
    found.pinHash = pinHash;
    found.failedAttempts = 0;
    found.lockedUntil = null;
    touch();
  },

  async setStaffActive(staffId, active) {
    await ready();
    const found = find(staffId);
    if (found) found.active = active;
    touch();
  },

  async setStaffRole(staffId, role) {
    await ready();
    const found = find(staffId);
    if (found) found.role = role;
    touch();
  },

  async listDiningTables() {
    return [...tables];
  },

  async listTags() {
    return tags.map((tag) => ({ ...tag }));
  },

  async createTag(input) {
    const created: EntryTagDef = {
      id: `tag-${tags.length + 1}`,
      label: input.label,
      sort: input.sort,
      active: true,
    };
    tags.push(created);
    touch();
    return { ...created };
  },

  async updateTag(tagId, edit) {
    const tag = tags.find((candidate) => candidate.id === tagId);
    if (!tag) return;
    if (edit.label !== undefined) tag.label = edit.label;
    if (edit.sort !== undefined) tag.sort = edit.sort;
    if (edit.active !== undefined) tag.active = edit.active;
    touch();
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

  async findPreviousShift(beforeShiftDate) {
    return (
      shifts
        .filter((shift) => shift.shiftDate < beforeShiftDate)
        .sort((a, b) => b.shiftDate.localeCompare(a.shiftDate))[0] ?? null
    );
  },

  async setShiftCounts(shiftId, counts) {
    const shift = shifts.find((candidate) => candidate.id === shiftId);
    if (!shift) return;
    shift.booked = counts.booked;
    shift.walkins = counts.walkins;
    touch();
  },

  async listEntries(shiftId) {
    await ready();
    return entries
      .filter((entry) => entry.shiftId === shiftId && !entry.deletedAt)
      .sort(newestFirst)
      .map(toFeed);
  },

  async listAnnouncements(sinceShiftDate) {
    await ready();
    return entries
      .filter(
        (entry) =>
          entry.kind === "announcement" &&
          !entry.deletedAt &&
          (entry.pinned || shiftDateOf(entry.shiftId) >= sinceShiftDate),
      )
      .sort(newestFirst)
      .map(toFeed);
  },

  async findEntry(entryId) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (!entry) return null;
    return {
      id: entry.id,
      kind: entry.kind,
      tagIds: [...entry.tagIds],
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
      kind: input.kind,
      shiftId: input.shiftId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      tagIds: [...input.tagIds],
      note: input.note,
      tableCode: input.tableCode,
      authorId: input.authorId,
      authorName: author?.name ?? "—",
      pinned: input.pinned,
      // Настоящего хранилища в тестах нет: показываем крошечную заглушку.
      photoUrl: input.photoPath ? PLACEHOLDER_PHOTO : null,
    });
    touch();
    return id;
  },

  async updateEntry(entryId, edit: EntryEdit) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (!entry) return;
    entry.tagIds = [...edit.tagIds];
    entry.note = edit.note;
    entry.tableCode = edit.tableCode;
    entry.editedAt = new Date().toISOString();
    touch();
  },

  async softDeleteEntry(entryId) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (entry) entry.deletedAt = new Date().toISOString();
    touch();
  },

  async setEntryPinned(entryId, pinned) {
    const entry = entries.find((candidate) => candidate.id === entryId);
    if (entry) entry.pinned = pinned;
    touch();
  },

  async acknowledgeAnnouncement(entryId, staffId) {
    if (reads.some((read) => read.entryId === entryId && read.staffId === staffId)) {
      return;
    }
    reads.push({ entryId, staffId, readAt: new Date().toISOString() });
    touch();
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
    touch();
  },

  async setTaskStatus(taskId, status: TaskStatus, byStaffId) {
    await ready();
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (!task) return;
    const done = status === "done";
    task.status = status;
    task.closedAt = done ? new Date().toISOString() : null;
    task.closedByName = done ? nameOf(byStaffId) : null;
    touch();
  },

  async changeStamp() {
    return String(store.version);
  },
};

/** Дата смены «сейчас» — удобно для e2e. */
export function fakeCurrentShiftDate() {
  return shiftDateFor(new Date());
}
