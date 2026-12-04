import type { Role } from "@/lib/auth/policy";

/** Сотрудник в списке входа: ни хеша, ни счётчиков наружу. */
export type StaffSummary = {
  id: string;
  name: string;
  role: Role;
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

export type FeedEntry = {
  id: string;
  createdAt: string;
  tags: string[];
  note: string;
  tableCode: string | null;
  needsAction: boolean;
  authorName: string;
  /** Подписанная ссылка на фото: бакет закрытый, прямых ссылок нет. */
  photoUrl: string | null;
};

export type NewEntry = {
  shiftId: string;
  authorId: string;
  tags: string[];
  note: string;
  tableCode: string | null;
  needsAction: boolean;
  photoPath: string | null;
};

export type TaskStatus = "open" | "in_progress" | "done";

export type Task = {
  id: string;
  title: string;
  category: string;
  status: TaskStatus;
  note: string | null;
  createdAt: string;
  closedAt: string | null;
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
  findCredentials(staffId: string): Promise<StaffCredentials | null>;
  registerFailedAttempt(
    staffId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  clearFailedAttempts(staffId: string): Promise<void>;
  findStaff(staffId: string): Promise<StaffSummary | null>;
  createStaff(input: NewStaff): Promise<StaffSummary>;

  listDiningTables(): Promise<DiningTable[]>;
  getOrCreateShift(shiftDate: string): Promise<Shift>;
  setShiftCounts(
    shiftId: string,
    counts: { booked: number | null; walkins: number | null },
  ): Promise<void>;
  listEntries(shiftId: string): Promise<FeedEntry[]>;
  /** Кладёт сжатый снимок в закрытый бакет и возвращает путь к нему. */
  uploadEntryPhoto(file: {
    bytes: ArrayBuffer;
    contentType: string;
  }): Promise<string>;
  /** Возвращает идентификатор созданной записи: из неё растёт задача. */
  createEntry(input: NewEntry): Promise<string>;

  listTasks(): Promise<Task[]>;
  createTask(input: NewTask): Promise<void>;
  setTaskStatus(taskId: string, status: TaskStatus): Promise<void>;
}
