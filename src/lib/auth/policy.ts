/**
 * Права ролей одной таблицей.
 *
 * Все проверки доступа идут через can() и requireAction(). Интерфейс прячет
 * кнопки, опираясь на эту же таблицу, но прятать — не защита: сервер обязан
 * проверять действие до любой записи в базу.
 */

export const ROLES = [
  "waiter",
  "bartender",
  "cook",
  "host",
  "manager",
  "admin",
] as const;
export type Role = (typeof ROLES)[number];

/**
 * Линейный персонал. Бармен, повар и хостес — задел под будущие модули
 * (чек-листы, база знаний): пока их права ровно как у официанта.
 */
export const LINE_ROLES = ["waiter", "bartender", "cook", "host"] as const;
const LEADS = ["manager", "admin"] as const;
const EVERYONE = [...LINE_ROLES, ...LEADS] as const;

export const ACTIONS = [
  /** Добавить запись в логбук. */
  "entry:create",
  /** Объявление — отдельный тип записи, закрепляется наверху ленты. */
  "entry:create_announcement",
  /** Править свою запись в течение окна после создания. */
  "entry:edit_own",
  /** Убрать любую запись из ленты. */
  "entry:delete_any",
  /** Отметить объявление как прочитанное. */
  "announcement:acknowledge",
  /** Видеть, кто прочитал объявление, и закреплять его. */
  "announcement:manage",
  /** Проставить «по броням» и «без брони» в шапке смены. */
  "shift:set_counts",
  /** Менять статус задачи, в том числе закрывать её. */
  "task:update",
  /** Скопировать отчёт смены для рабочей группы. */
  "report:export",
  /** Править справочник тегов. */
  "tags:manage",
  /** Заводить сотрудников, выдавать PIN, менять роль и отключать. */
  "staff:manage",
] as const;
export type Action = (typeof ACTIONS)[number];

const PERMISSIONS: Record<Action, readonly Role[]> = {
  "entry:create": EVERYONE,
  "entry:create_announcement": LEADS,
  // Своё можно поправить всем; чужое — никому, это проверяется отдельно.
  "entry:edit_own": EVERYONE,
  "entry:delete_any": LEADS,
  "announcement:acknowledge": EVERYONE,
  "announcement:manage": LEADS,
  "shift:set_counts": LEADS,
  // Все проблемы получает менеджер: отдельных ролей-исполнителей нет.
  "task:update": LEADS,
  "report:export": LEADS,
  "tags:manage": ["admin"],
  "staff:manage": ["admin"],
};

export const ROLE_LABELS: Record<Role, string> = {
  waiter: "Официант",
  bartender: "Бармен",
  cook: "Повар",
  host: "Хостес",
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
