/**
 * Права ролей одной таблицей.
 *
 * Все проверки доступа идут через can() и requireAction(). Интерфейс прячет
 * кнопки, опираясь на эту же таблицу, но прятать — не защита: сервер обязан
 * проверять действие до любой записи в базу.
 */

export const ROLES = ["waiter", "manager", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ACTIONS = [
  /** Добавить запись в логбук. */
  "entry:create",
  /** Запись с тегом «Объявление» — закрепляется наверху ленты. */
  "entry:create_announcement",
  /** Проставить «по броням» и «без брони» в шапке смены. */
  "shift:set_counts",
  /** Менять статус задачи, в том числе закрывать её. */
  "task:update",
  /** Заводить сотрудников и выдавать PIN. */
  "staff:manage",
] as const;
export type Action = (typeof ACTIONS)[number];

const PERMISSIONS: Record<Action, readonly Role[]> = {
  "entry:create": ["waiter", "manager", "admin"],
  "entry:create_announcement": ["manager", "admin"],
  "shift:set_counts": ["manager", "admin"],
  // Все проблемы получает менеджер: отдельных ролей-исполнителей нет.
  "task:update": ["manager", "admin"],
  "staff:manage": ["admin"],
};

export const ROLE_LABELS: Record<Role, string> = {
  waiter: "Официант",
  manager: "Менеджер",
  admin: "Администратор",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[action].includes(role);
}

/** Отказ в доступе. Сообщение намеренно общее — подробности в логах сервера. */
export class ForbiddenError extends Error {
  readonly action: Action;

  constructor(action: Action) {
    super("Недостаточно прав для этого действия");
    this.name = "ForbiddenError";
    this.action = action;
  }
}

export function requireAction(role: Role, action: Action): void {
  if (!can(role, action)) {
    throw new ForbiddenError(action);
  }
}
