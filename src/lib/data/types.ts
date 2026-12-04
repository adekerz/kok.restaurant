import type { Role } from "@/lib/auth/policy";

/** Сотрудник в списке входа: ни хеша, ни счётчиков наружу. */
export type StaffSummary = {
  id: string;
  name: string;
  role: Role;
};

/** Сотрудник в админке: нужен ещё признак «работает». */
export type StaffRecord = StaffSummary & {
  active: boolean;
  lockedUntil: Date | null;
};

/** Полная запись сотрудника — только для обработчика входа. */
export type StaffCredentials = StaffSummary & {
  pinHash: string;
  failedAttempts: number;
  /** Момент, до которого вход закрыт, либо null. */
  lockedUntil: Date | null;
};

export type DiningTableZone = "restaurant" | "lounge" | "vip" | "bar";

export type DiningTable = {
  code: string;
  zone: DiningTableZone;
  sort: number;
};

export type Shift = {
  id: string;
  /** YYYY-MM-DD, см. shiftDateFor. */
  shiftDate: string;
  booked: number | null;
  walkins: number | null;
};

export type TaskStatus = "open" | "in_progress" | "done";

/** Задача считается открытой, пока не закрыта. Один предикат на всё приложение. */
export function isTaskOpen(status: TaskStatus): boolean {
  return status !== "done";
}

/** Состояние задачи, привязанной к записи. Единственный источник статуса. */
export type EntryTask = {
  id: string;
  status: TaskStatus;
  closedByName: string | null;
};

export type FeedEntry = {
  id: string;
  createdAt: string;
  editedAt: string | null;
  tag: string;
  note: string;
  tableCode: string | null;
  authorId: string;
  authorName: string;
  /** Подписанная ссылка на фото: бакет закрытый, прямых ссылок нет. */
  photoUrl: string | null;
  /** null — запись не требовала действий. */
  task: EntryTask | null;
};

export type NewEntry = {
  shiftId: string;
  authorId: string;
  tag: string;
  note: string;
  tableCode: string | null;
  needsAction: boolean;
  photoPath: string | null;
};

export type EntryEdit = {
  tag: string;
  note: string;
  tableCode: string | null;
};

/** Запись в том виде, в каком её проверяют права: без лишних join. */
export type EntryOwnership = {
  id: string;
  authorId: string;
  createdAt: string;
  deletedAt: string | null;
};

export type Task = {
  id: string;
  title: string;
  category: string;
  status: TaskStatus;
  note: string | null;
  createdAt: string;
  closedAt: string | null;
  closedByName: string | null;
  sourceEntryId: string | null;
};

export type NewTask = {
  title: string;
  category: string;
  note: string | null;
  sourceEntryId: string | null;
  createdBy: string;
};

export type NewStaff = {
  name: string;
  role: Role;
  pinHash: string;
};

/**
 * Единственная точка доступа к данным. Страницы и обработчики не знают,
 * откуда приходят записи, поэтому e2e-прогон может подставить фальшивый
 * драйвер и не трогать боевую базу.
 */
export interface DataDriver {
  listLoginStaff(): Promise<StaffSummary[]>;
  /** Все сотрудники, включая отключённых: нужно админке. */
  listAllStaff(): Promise<StaffRecord[]>;
  findCredentials(staffId: string): Promise<StaffCredentials | null>;
  registerFailedAttempt(
    staffId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  clearFailedAttempts(staffId: string): Promise<void>;
  findStaff(staffId: string): Promise<StaffSummary | null>;
  createStaff(input: NewStaff): Promise<StaffSummary>;
  setStaffPin(staffId: string, pinHash: string): Promise<void>;
  setStaffActive(staffId: string, active: boolean): Promise<void>;
  setStaffRole(staffId: string, role: Role): Promise<void>;

  listDiningTables(): Promise<DiningTable[]>;
  getOrCreateShift(shiftDate: string): Promise<Shift>;
  setShiftCounts(
    shiftId: string,
    counts: { booked: number | null; walkins: number | null },
  ): Promise<void>;

  listEntries(shiftId: string): Promise<FeedEntry[]>;
  findEntry(entryId: string): Promise<EntryOwnership | null>;
  /** Кладёт сжатый снимок в закрытый бакет и возвращает путь к нему. */
  uploadEntryPhoto(file: {
    bytes: ArrayBuffer;
    contentType: string;
  }): Promise<string>;
  /** Возвращает идентификатор созданной записи: из неё растёт задача. */
  createEntry(input: NewEntry): Promise<string>;
  updateEntry(entryId: string, edit: EntryEdit): Promise<void>;
  softDeleteEntry(entryId: string, byStaffId: string): Promise<void>;

  listTasks(): Promise<Task[]>;
  createTask(input: NewTask): Promise<void>;
  setTaskStatus(
    taskId: string,
    status: TaskStatus,
    byStaffId: string,
  ): Promise<void>;
}
