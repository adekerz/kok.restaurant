import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DataDriver, StaffCredentials } from "@/lib/data/types";
import { LOCKOUT_MINUTES, MAX_ATTEMPTS, attemptLogin } from "./login";
import { hashPin } from "./pin";

const STAFF_ID = "11111111-1111-4111-8111-111111111111";
const RIGHT = "493021";
const WRONG = "000000";

let pinHash: string;

/** Драйвер-заглушка: хранит счётчики так же, как это делала бы база. */
function makeDriver(overrides: Partial<StaffCredentials> = {}) {
  const record: StaffCredentials = {
    id: STAFF_ID,
    name: "Айгерим",
    role: "waiter",
    pinHash,
    failedAttempts: 0,
    lockedUntil: null,
    ...overrides,
  };

  const driver = {
    findCredentials: vi.fn(async (id: string) =>
      id === STAFF_ID ? { ...record } : null,
    ),
    registerFailedAttempt: vi.fn(
      async (_id: string, attempts: number, lockedUntil: Date | null) => {
        record.failedAttempts = attempts;
        record.lockedUntil = lockedUntil;
      },
    ),
    clearFailedAttempts: vi.fn(async () => {
      record.failedAttempts = 0;
      record.lockedUntil = null;
    }),
  } as unknown as DataDriver;

  return { driver, record };
}

beforeEach(async () => {
  pinHash ??= await hashPin(RIGHT);
});

describe("attemptLogin", () => {
  it("пускает с верным PIN", async () => {
    const { driver } = makeDriver();
    const result = await attemptLogin({ driver, staffId: STAFF_ID, pin: RIGHT });
    expect(result).toEqual({
      status: "ok",
      staff: { id: STAFF_ID, name: "Айгерим", role: "waiter" },
    });
  });

  it("не отличает неизвестного сотрудника от неверного PIN", async () => {
    const { driver } = makeDriver();
    const unknown = await attemptLogin({
      driver,
      staffId: "00000000-0000-4000-8000-000000000000",
      pin: RIGHT,
    });
    const wrong = await attemptLogin({ driver, staffId: STAFF_ID, pin: WRONG });
    expect(unknown).toEqual({ status: "invalid" });
    expect(wrong).toEqual({ status: "invalid" });
  });

  it("считает неверные попытки и блокирует на пятой", async () => {
    const { driver, record } = makeDriver();

    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      const result = await attemptLogin({ driver, staffId: STAFF_ID, pin: WRONG });
      expect(result).toEqual({ status: "invalid" });
      expect(record.failedAttempts).toBe(attempt);
      expect(record.lockedUntil).toBeNull();
    }

    const fifth = await attemptLogin({ driver, staffId: STAFF_ID, pin: WRONG });
    expect(fifth).toEqual({ status: "locked", minutesLeft: LOCKOUT_MINUTES });
    expect(record.lockedUntil).toBeInstanceOf(Date);
  });

  it("во время блокировки не сверяет PIN даже верный", async () => {
    const now = new Date("2026-12-04T18:00:00Z");
    const { driver } = makeDriver({
      failedAttempts: MAX_ATTEMPTS,
      lockedUntil: new Date(now.getTime() + 10 * 60 * 1000),
    });

    const result = await attemptLogin({
      driver,
      staffId: STAFF_ID,
      pin: RIGHT,
      now,
    });

    expect(result).toEqual({ status: "locked", minutesLeft: 10 });
    expect(driver.registerFailedAttempt).not.toHaveBeenCalled();
    expect(driver.clearFailedAttempts).not.toHaveBeenCalled();
  });

  it("открывает вход после истечения блокировки", async () => {
    const lockedUntil = new Date("2026-12-04T18:00:00Z");
    const after = new Date("2026-12-04T18:00:01Z");
    const { driver } = makeDriver({ failedAttempts: MAX_ATTEMPTS, lockedUntil });

    const result = await attemptLogin({
      driver,
      staffId: STAFF_ID,
      pin: RIGHT,
      now: after,
    });

    expect(result.status).toBe("ok");
  });

  it("после истечения блокировки даёт новые пять попыток", async () => {
    const lockedUntil = new Date("2026-12-04T18:00:00Z");
    const after = new Date("2026-12-04T18:00:01Z");
    const { driver, record } = makeDriver({
      failedAttempts: MAX_ATTEMPTS,
      lockedUntil,
    });

    const result = await attemptLogin({
      driver,
      staffId: STAFF_ID,
      pin: WRONG,
      now: after,
    });

    expect(result).toEqual({ status: "invalid" });
    expect(record.failedAttempts).toBe(1);
    expect(record.lockedUntil).toBeNull();
  });

  it("сбрасывает счётчик после удачного входа", async () => {
    const { driver, record } = makeDriver({ failedAttempts: 3 });
    await attemptLogin({ driver, staffId: STAFF_ID, pin: RIGHT });
    expect(driver.clearFailedAttempts).toHaveBeenCalledWith(STAFF_ID);
    expect(record.failedAttempts).toBe(0);
  });

  it("считает PIN неверного формата обычной неудачной попыткой", async () => {
    const { driver, record } = makeDriver();
    const result = await attemptLogin({ driver, staffId: STAFF_ID, pin: "12" });
    expect(result).toEqual({ status: "invalid" });
    expect(record.failedAttempts).toBe(1);
  });
});
