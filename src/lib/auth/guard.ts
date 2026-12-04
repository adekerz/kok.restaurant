import "server-only";

import { redirect } from "next/navigation";

import { data } from "@/lib/data";
import { type Action, ForbiddenError, can } from "./policy";
import { type SessionUser, readSession } from "./session";

/**
 * Пользователь текущего запроса.
 *
 * Подписанный токен — ещё не допуск: сверяем его с базой на каждом запросе.
 * Поэтому отключённый сотрудник теряет сессию сразу, а не через шестнадцать
 * часов, и смена роли вступает в силу без перелогина. Это один поиск по
 * первичному ключу — для смены из четырёх человек цена пустяковая.
 */
export async function requireUser(): Promise<SessionUser> {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }

  const staff = await data().findStaff(session.id);
  if (!staff) {
    // Cookie во время рендера менять нельзя, поэтому не стираем её здесь,
    // а помечаем адрес: экран входа по этому признаку не отбрасывает
    // обратно и объясняет, что сессия закрыта.
    redirect("/login?expired=1");
  }

  return { id: staff.id, name: staff.name, role: staff.role };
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
