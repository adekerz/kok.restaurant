/**
 * Токен сессии.
 *
 * Подписанный JWT вместо таблицы сессий: состав смены меняется редко,
 * а лишний запрос к базе на каждый рендер ни к чему. Функции чистые и не
 * знают про cookie — обёртка над ними лежит в ./session.
 */
import { SignJWT, jwtVerify } from "jose";

import { isRole, type Role } from "./policy";

export type SessionUser = {
  id: string;
  name: string;
  role: Role;
};

/**
 * Смена длится с 12:00 до 02:00, поэтому шестнадцати часов хватает на одну
 * смену и не хватает на следующую: телефон может быть рабочим и общим.
 */
export const SESSION_HOURS = 16;

const ALGORITHM = "HS256";

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signSession(
  user: SessionUser,
  secret: string,
  expiresAt: Date,
): Promise<string> {
  return new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(key(secret));
}

/** Возвращает null на любой негодный токен: просроченный, чужой, испорченный. */
export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      algorithms: [ALGORITHM],
    });
    const { sub, name, role } = payload;
    if (typeof sub !== "string" || typeof name !== "string" || !isRole(role)) {
      return null;
    }
    return { id: sub, name, role };
  } catch {
    return null;
  }
}

export function sessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_HOURS * 60 * 60 * 1000);
}
