import "server-only";

import { redirect } from "next/navigation";

import { type Action, ForbiddenError, can } from "./policy";
import { type SessionUser, readSession } from "./session";

/**
 * Пользователь текущего запроса. Без сессии уводит на вход.
 * redirect бросает исключение, поэтому ниже по коду user всегда есть.
 */
export async function requireUser(): Promise<SessionUser> {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

/**
 * Проверка действия на сервере. Вызывается до любой записи в базу —
 * спрятанная в интерфейсе кнопка защитой не считается.
 */
export async function requireAccess(action: Action): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user.role, action)) {
    throw new ForbiddenError(action);
  }
  return user;
}
