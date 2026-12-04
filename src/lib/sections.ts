import { type Action, type Role, can } from "@/lib/auth/policy";

/**
 * Разделы приложения.
 *
 * КÖК — приложение ресторана; логбук смены лишь первый его раздел. Новые
 * функции добавляются сюда, и навигация с правами подхватят их сами.
 */
export type Section = {
  id: "logbook" | "tasks" | "rules" | "staff";
  label: string;
  href: string;
  /** Раздел виден только тем, кому разрешено это действие. */
  requires?: Action;
};

export const SECTIONS: Section[] = [
  { id: "logbook", label: "Логбук", href: "/" },
  { id: "tasks", label: "Задачи", href: "/tasks" },
  { id: "rules", label: "Правила", href: "/rules" },
  { id: "staff", label: "Сотрудники", href: "/staff", requires: "staff:manage" },
];

export function visibleSections(role: Role): Section[] {
  return SECTIONS.filter(
    (section) => !section.requires || can(role, section.requires),
  );
}
