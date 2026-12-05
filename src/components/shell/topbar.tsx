"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/icons";
import { MonogramMark } from "@/components/monogram";
import { ThemeToggle } from "@/components/theme-toggle";
import { ROLE_LABELS, type Role } from "@/lib/auth/policy";

/**
 * Шапка портала: поиск по логбуку, тема и профиль.
 *
 * Поиск ведёт в ленту с параметром q — фильтр ленты подхватывает его,
 * поэтому найденное можно сразу сузить тегами и столом.
 */
export function Topbar({ name, role }: { name: string; role: Role }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    setOpen(false);
    router.push(query ? `/logbook?q=${encodeURIComponent(query)}` : "/logbook");
  }

  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 pt-[var(--safe-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-2 px-3 md:h-16 md:gap-3 md:px-6">
        <MonogramMark className="h-8 w-auto shrink-0 text-primary md:hidden" />

        <form
          role="search"
          onSubmit={submit}
          className={`${
            open ? "absolute inset-x-0 top-[var(--safe-top)] z-10 flex h-14 bg-surface px-3" : "hidden"
          } items-center gap-2 md:static md:flex md:h-auto md:max-w-md md:flex-1 md:bg-transparent md:px-0`}
        >
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Поиск по логбуку</span>
            <Icon name="search" className="pointer-events-none absolute left-3 size-4 text-ink-muted" />
            <input
              ref={input}
              type="search"
              name="q"
              defaultValue={params.get("q") ?? ""}
              placeholder="Поиск по записям, столам, тегам"
              enterKeyHint="search"
              className="min-h-11 w-full rounded-md border border-line bg-canvas pr-3 pl-9 text-[15px] outline-none placeholder:text-ink-muted focus-visible:border-primary"
            />
          </label>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-ink-muted md:hidden"
            aria-label="Закрыть поиск"
          >
            <Icon name="close" />
          </button>
        </form>

        <div className="ml-auto flex items-center gap-1 md:gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex size-11 items-center justify-center rounded-md text-ink-muted md:hidden"
            aria-label="Поиск"
          >
            <Icon name="search" />
          </button>
          <ThemeToggle />

          <details className="relative hidden md:block">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-2 hover:bg-surface-sunken [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink"
              >
                {initials}
              </span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block max-w-40 truncate text-sm font-medium">{name}</span>
                <span className="block text-xs text-ink-muted">{ROLE_LABELS[role]}</span>
              </span>
              <span className="sr-only lg:hidden">Профиль: {name}</span>
            </summary>
            <div className="absolute right-0 mt-1 w-56 rounded-lg border border-line bg-surface p-1 shadow-lg">
              <div className="border-b border-line px-3 py-2">
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="text-xs text-ink-muted">{ROLE_LABELS[role]}</p>
              </div>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-sm text-ink hover:bg-surface-sunken"
                >
                  <Icon name="logout" className="size-4" />
                  Выйти
                </button>
              </form>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
