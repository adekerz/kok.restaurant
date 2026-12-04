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

export type DiningTableZone =
  | "restaurant"
  | "breakfast"
  | "lounge"
  | "vip"
  | "bar";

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
};

export type NewEntry = {
  shiftId: string;
  authorId: string;
  tags: string[];
  note: string;
  tableCode: string | null;
  needsAction: boolean;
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
  listEntries(shiftId: string): Promise<FeedEntry[]>;
  createEntry(input: NewEntry): Promise<void>;
}
