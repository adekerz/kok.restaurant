/**
 * Сценарий входа по PIN.
 *
 * Вынесен из обработчика и не знает ни про cookie, ни про HTTP: на вход
 * драйвер данных и часы, на выход — исход. Поэтому блокировку можно
 * проверить тестами целиком, не поднимая сервер.
 */
import type { DataDriver, StaffSummary } from "@/lib/data/types";
import { isValidPinFormat, verifyPin } from "./pin";

/** После пятой неверной попытки вход закрывается. */
export const MAX_ATTEMPTS = 5;

/** На сколько минут закрывается вход. */
export const LOCKOUT_MINUTES = 15;

const MINUTE_MS = 60 * 1000;

export type LoginOutcome =
  | { status: "ok"; staff: StaffSummary }
  | { status: "invalid" }
  | { status: "locked"; minutesLeft: number };

export function minutesLeft(lockedUntil: Date, now: Date): number {
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / MINUTE_MS));
}

export async function attemptLogin(options: {
  driver: DataDriver;
  staffId: string;
  pin: string;
  now?: Date;
}): Promise<LoginOutcome> {
  const { driver, staffId, pin } = options;
  const now = options.now ?? new Date();

  const credentials = await driver.findCredentials(staffId);
  if (!credentials) {
    // Несуществующий или отключённый сотрудник выглядит как неверный PIN:
    // по ответу нельзя перебрать список работающих.
    return { status: "invalid" };
  }

  const { lockedUntil } = credentials;
  if (lockedUntil && lockedUntil > now) {
    // Пока блокировка держится, PIN даже не сверяем.
    return { status: "locked", minutesLeft: minutesLeft(lockedUntil, now) };
  }

  // Истёкшая блокировка обнуляет счётчик: сотрудник получает новые пять попыток.
  const previousAttempts = lockedUntil ? 0 : credentials.failedAttempts;

  const correct =
    isValidPinFormat(pin) && (await verifyPin(pin, credentials.pinHash));

  if (!correct) {
    const attempts = previousAttempts + 1;
    const lock =
      attempts >= MAX_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_MINUTES * MINUTE_MS)
        : null;
    await driver.registerFailedAttempt(staffId, attempts, lock);
    return lock
      ? { status: "locked", minutesLeft: LOCKOUT_MINUTES }
      : { status: "invalid" };
  }

  if (credentials.failedAttempts !== 0 || lockedUntil) {
    await driver.clearFailedAttempts(staffId);
  }

  return {
    status: "ok",
    staff: {
      id: credentials.id,
      name: credentials.name,
      role: credentials.role,
    },
  };
}
