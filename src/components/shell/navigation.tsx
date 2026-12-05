"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

import { Icon } from "@/components/icons";
import { MonogramMark } from "@/components/monogram";
import { ROLE_LABELS, type Role } from "@/lib/auth/policy";
import { isActive, menuFor } from "@/lib/modules";

/**
 * Сайдбар: на ПК раскрыт, на планшете — полоса иконок, которую можно
 * раскрыть. Ширину задаёт CSS по data-sidebar на <html>, поэтому выбор
 * переживает перезагрузку без мигания (см. скрипт в корневом layout).
 */
export function Sidebar({ role, badges }: { role: Role; badges: Badges }) {
  const pathname = usePathname();
  const modules = menuFor(role);

  function toggle() {
    const root = document.documentElement;
    const width = parseFloat(getComputedStyle(root).getPropertyValue("--sidebar-w"));
    const next = width > 100 ? "collapsed" : "expanded";
    root.setAttribute("data-sidebar", next);
    try {
      localStorage.setItem("kok-sidebar", next);
    } catch {
      // Без localStorage выбор просто не запомнится.
    }
  }

  return (
    <aside
      aria-label="Меню портала"
      className="app-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col bg-sidebar text-sidebar-ink md:flex"
    >
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-line px-4">
        <MonogramMark className="h-9 w-auto shrink-0 text-accent" />
        <div className="sidebar-label min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold tracking-wide">KÖK</p>
          <p className="truncate text-xs text-sidebar-muted">Grand View · портал смены</p>
        </div>
      </div>

      <nav aria-label="Разделы" className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="flex flex-col gap-0.5">
          {modules.map((item) => {
            const active = isActive(item, pathname);
            const badge = badges[item.id];
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={`relative flex min-h-11 items-center gap-3 rounded-md px-3 text-[14px] transition-colors ${
                    active
                      ? "bg-sidebar-active font-medium text-sidebar-ink"
                      : "text-sidebar-muted hover:bg-sidebar-line hover:text-sidebar-ink"
                  }`}
                >
                  <Icon name={item.icon} />
                  <span className="sidebar-label min-w-0 flex-1 truncate">{item.label}</span>
                  {badge ? (
                    <span className="sidebar-badge tabular rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-5 text-[#1c364c]">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={toggle}
        className="flex min-h-11 items-center gap-3 border-t border-sidebar-line px-5 text-sm text-sidebar-muted hover:text-sidebar-ink"
      >
        <Icon name="collapse" className="sidebar-collapse-icon size-5" />
        <span className="sidebar-label">Свернуть меню</span>
        <span className="sr-only">Свернуть или раскрыть меню</span>
      </button>
    </aside>
  );
}

export type Badges = Partial<Record<string, number>>;

/**
 * Нижняя панель телефона: четыре главных раздела и «Ещё». Остальное —
 * в выезжающем меню, чтобы подписи не сжимались до нечитаемых.
 */
export function BottomNav({
  role,
  name,
  badges,
}: {
  role: Role;
  name: string;
  badges: Badges;
}) {
  const pathname = usePathname();
  const modules = menuFor(role);
  const primary = modules.filter((item) => item.primary);
  const rest = modules.filter((item) => !item.primary);
  const sheet = useRef<HTMLDialogElement>(null);
  const restActive = rest.some((item) => isActive(item, pathname));

  return (
    <>
      <nav
        aria-label="Разделы"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[var(--safe-bottom)] backdrop-blur md:hidden"
      >
        <ul className="flex">
          {primary.map((item) => {
            const active = isActive(item, pathname);
            const badge = badges[item.id];
            return (
              <li key={item.id} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 ${
                    active ? "text-primary" : "text-ink-muted"
                  }`}
                >
                  <Icon name={item.icon} className="size-6" />
                  <span className="w-full truncate text-center text-[11px] leading-none">
                    {item.label}
                  </span>
                  {badge ? (
                    <span className="tabular absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-attention px-1 text-center text-[10px] font-semibold leading-4 text-surface">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => sheet.current?.showModal()}
              aria-haspopup="dialog"
              className={`flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 ${
                restActive ? "text-primary" : "text-ink-muted"
              }`}
            >
              <Icon name="menu" className="size-6" />
              <span className="text-[11px] leading-none">Ещё</span>
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        ref={sheet}
        aria-label="Меню"
        onClick={(event) => {
          if (event.target === sheet.current) sheet.current?.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-xs text-ink-muted">{ROLE_LABELS[role]}</p>
          </div>
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            className="flex size-11 items-center justify-center rounded-md text-ink-muted"
            aria-label="Закрыть меню"
          >
            <Icon name="close" />
          </button>
        </div>
        <ul className="flex flex-col p-2">
          {rest.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={() => sheet.current?.close()}
                aria-current={isActive(item, pathname) ? "page" : undefined}
                className="flex min-h-12 items-center gap-3 rounded-md px-3 text-[15px] aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-ink"
              >
                <Icon name={item.icon} />
                {item.label}
              </Link>
            </li>
          ))}
          <li className="mt-1 border-t border-line pt-1">
            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-[15px] text-ink-muted"
              >
                <Icon name="logout" />
                Выйти
              </button>
            </form>
          </li>
        </ul>
        <div className="h-[var(--safe-bottom)]" />
      </dialog>
    </>
  );
}
