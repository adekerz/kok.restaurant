import "server-only";

import { cookies } from "next/headers";

import { requireEnv } from "@/lib/env";
import { SESSION_COOKIE } from "./cookie";
import {
  type SessionUser,
  sessionExpiry,
  signSession,
  verifySessionToken,
} from "./token";

export type { SessionUser };

export async function startSession(user: SessionUser): Promise<void> {
  const expiresAt = sessionExpiry();
  const token = await signSession(user, requireEnv("SESSION_SECRET"), expiresAt);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Текущий пользователь или null. Читает запрос, поэтому требует Suspense. */
export async function readSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token, requireEnv("SESSION_SECRET"));
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
