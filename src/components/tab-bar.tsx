"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Role } from "@/lib/auth/policy";
import { SECTIONS, visibleSections } from "@/lib/sections";

const ICONS: Record<string, React.ReactNode> = {
  logbook: (
    <path
      d="M4 5h16M4 10h16M4 15h10"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  ),
  tasks: (
    <>
      <path
        d="M4 7.5 6 9.5 9.5 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 16.5 6 18.5 9.5 15M13 8h7M13 17h7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  rules: (
    <path
      d="M5 4.5h9a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5ZM16.5 7H19v12.5H7.5"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
  ),
  staff: (
    <>
      <circle cx="9" cy="8.5" r="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M16 6.2a2.8 2.8 0 0 1 0 5.3M17.5 14.9c1.6.6 2.7 1.9 3 4.1"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </>
  ),
};

/**
 * Нижняя навигация приложения.
 *
 * Логбук — один из разделов, а не всё приложение: сюда же встанут будущие
 * функции ресторана. Активный раздел определяется по адресу, поэтому
 * состояние переживает перезагрузку.
 */
export function TabBar({ role }: { role: Role }) {
  const pathname = usePathname();
  const sections = visibleSections(role);

  return (
    <nav
      aria-label="Разделы"
      className="sticky bottom-0 z-10 border-t border-line bg-canvas/95 pb-[var(--safe-bottom)] backdrop-blur"
    >
      <ul className="flex">
        {sections.map((section) => {
          const active =
            section.href === "/"
              ? pathname === "/"
              : pathname.startsWith(section.href);
          return (
            <li key={section.id} className="min-w-0 flex-1">
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 ${
                  active ? "text-accent-ink" : "text-ink-muted"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-6 shrink-0"
                  fill="none"
                  aria-hidden="true"
                >
                  {ICONS[section.id]}
                </svg>
                <span className="w-full truncate text-center text-[11px] leading-none">
                  {section.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export { SECTIONS };
