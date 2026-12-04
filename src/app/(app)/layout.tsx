import { Suspense } from "react";

import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { ROLE_LABELS, can } from "@/lib/auth/policy";
import { requireUser } from "@/lib/auth/guard";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-screen-sm flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur pt-[calc(0.5rem+var(--safe-top))]">
        <Wordmark className="shrink-0 text-accent" width={58} />
        {/* Имя читается из запроса, поэтому приходит отдельным потоком. */}
        <Suspense fallback={<span className="min-w-0 flex-1" />}>
          <CurrentUser />
        </Suspense>
        <ThemeToggle />
        <form action="/api/auth/logout" method="post" className="shrink-0">
          <button
            type="submit"
            className="min-h-10 rounded-md border border-line px-3 text-sm text-ink-muted transition-colors active:bg-surface-sunken"
          >
            Выйти
          </button>
        </form>
      </header>

      {children}
    </div>
  );
}

async function CurrentUser() {
  const user = await requireUser();
  return (
    <div className="min-w-0 flex-1 leading-tight">
      <p className="truncate text-sm font-medium">{user.name}</p>
      {can(user.role, "staff:manage") ? (
        <Link
          href="/admin/staff"
          className="block truncate text-xs text-accent-ink underline-offset-2 hover:underline"
        >
          {ROLE_LABELS[user.role]} · Сотрудники
        </Link>
      ) : (
        <p className="truncate text-xs text-ink-muted">
          {ROLE_LABELS[user.role]}
        </p>
      )}
    </div>
  );
}
