import { describe, expect, it } from "vitest";

import {
  SESSION_HOURS,
  type SessionUser,
  sessionExpiry,
  signSession,
  verifySessionToken,
} from "./token";

const SECRET = "ВGUEnLiKQB1pmSoZLVoHFZEqQmDvJBKnyXHLoiVOFDM=";
const OTHER_SECRET = "p52cDhRZ5SKQqNMTNkqPs8TqOqMZZz2mDz1DJhb2Qzg=";

const user: SessionUser = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Данияр",
  role: "manager",
};

function inOneHour() {
  return new Date(Date.now() + 60 * 60 * 1000);
}

describe("signSession / verifySessionToken", () => {
  it("возвращает того же пользователя", async () => {
    const token = await signSession(user, SECRET, inOneHour());
    await expect(verifySessionToken(token, SECRET)).resolves.toEqual(user);
  });

  it("не принимает токен, подписанный другим ключом", async () => {
    const token = await signSession(user, OTHER_SECRET, inOneHour());
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it("не принимает испорченный токен", async () => {
    const token = await signSession(user, SECRET, inOneHour());
    const [header, payload, signature] = token.split(".");
    const tampered = `${header}.${payload}x.${signature}`;
    await expect(verifySessionToken(tampered, SECRET)).resolves.toBeNull();
  });

  it("не принимает просроченный токен", async () => {
    const past = new Date(Date.now() - 60 * 1000);
    const token = await signSession(user, SECRET, past);
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it.each(["", "не токен", "a.b.c"])("не падает на мусоре %j", async (value) => {
    await expect(verifySessionToken(value, SECRET)).resolves.toBeNull();
  });

  it("не доверяет роли, которой нет в системе", async () => {
    const token = await signSession(
      { ...user, role: "owner" as SessionUser["role"] },
      SECRET,
      inOneHour(),
    );
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });
});

describe("sessionExpiry", () => {
  it("даёт срок на одну смену", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    expect(sessionExpiry(now).toISOString()).toBe(
      new Date(now.getTime() + SESSION_HOURS * 3600 * 1000).toISOString(),
    );
  });
});
