import { type Action, type Role, ROLES, can } from "@/lib/auth/policy";

/**
 * Реестр модулей портала KÖK.
 *
 * Меню на всех экранах строится отсюда: сайдбар на ПК, нижняя панель и
 * выезжающее меню на телефоне. Модуль со статусом planned в меню не
 * попадает — это задел из docs/roadmap.md, а не пустая страница
 * «в разработке».
 */

export type ModuleIcon =
  | "home"
  | "logbook"
  | "tasks"
  | "megaphone"
  | "book"
  | "people"
  | "tag"
  | "check"
  | "graduation"
  | "calendar"
  | "wrench"
  | "phone"
  | "sparkles";

export type ModuleStatus = "ready" | "planned";

export type PortalModule = {
  id: string;
  label: string;
  href: string;
  icon: ModuleIcon;
  /** Кто видит модуль. Совпадает с правами действия requires, если оно есть. */
  roles: readonly Role[];
  /** Действие, без которого модуль бесполезен: страница проверяет его сама. */
  requires?: Action;
  status: ModuleStatus;
  /** На телефоне — в нижней панели; остальное уходит в меню «Ещё». */
  primary?: boolean;
};

const ALL = ROLES;

function rolesFor(action: Action): Role[] {
  return ROLES.filter((role) => can(role, action));
}

export const MODULES: readonly PortalModule[] = [
  { id: "dashboard", label: "Главная", href: "/", icon: "home", roles: ALL, status: "ready", primary: true },
  { id: "logbook", label: "Логбук", href: "/logbook", icon: "logbook", roles: ALL, status: "ready", primary: true },
  { id: "tasks", label: "Задачи", href: "/tasks", icon: "tasks", roles: ALL, status: "ready", primary: true },
  { id: "announcements", label: "Объявления", href: "/announcements", icon: "megaphone", roles: ALL, status: "ready", primary: true },
  { id: "rules", label: "Правила", href: "/rules", icon: "book", roles: ALL, status: "ready" },
  {
    id: "staff",
    label: "Сотрудники",
    href: "/staff",
    icon: "people",
    roles: rolesFor("staff:manage"),
    requires: "staff:manage",
    status: "ready",
  },
  {
    id: "tags",
    label: "Теги",
    href: "/settings/tags",
    icon: "tag",
    roles: rolesFor("tags:manage"),
    requires: "tags:manage",
    status: "ready",
  },

  // Будущее — см. docs/roadmap.md. В меню не показываются.
  { id: "knowledge", label: "База знаний", href: "/knowledge", icon: "book", roles: ALL, status: "planned" },
  { id: "checklists", label: "Чек-листы", href: "/checklists", icon: "check", roles: ALL, status: "planned" },
  { id: "training", label: "Тесты", href: "/training", icon: "graduation", roles: ALL, status: "planned" },
  { id: "schedule", label: "График", href: "/schedule", icon: "calendar", roles: ALL, status: "planned" },
  { id: "requests", label: "Заявки АХО/IT", href: "/requests", icon: "wrench", roles: ALL, status: "planned" },
  { id: "contacts", label: "Контакты", href: "/contacts", icon: "phone", roles: ALL, status: "planned" },
  { id: "insights", label: "ИИ-анализ", href: "/insights", icon: "sparkles", roles: ["manager", "admin"], status: "planned" },
];

/** Модули, которые видит роль: только готовые и только разрешённые. */
export function menuFor(role: Role): PortalModule[] {
  return MODULES.filter(
    (item) => item.status === "ready" && item.roles.includes(role),
  );
}

/** Активный модуль по адресу: «/» совпадает только сам с собой. */
export function isActive(item: PortalModule, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
