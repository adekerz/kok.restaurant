import { Suspense } from "react";

import { TabBar } from "@/components/tab-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/lib/auth/guard";
import { ROLE_LABELS } from "@/lib/auth/policy";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-screen-sm flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-2 pt-[calc(0.5rem+var(--safe-top))] backdrop-blur">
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

      <Suspense fallback={<div className="min-h-14 border-t border-line" />}>
        <Sections />
      </Suspense>
    </div>
  );
}

async function CurrentUser() {
  const user = await requireUser();
  return (
    <div className="min-w-0 flex-1 leading-tight">
      <p className="truncate text-sm font-medium">{user.name}</p>
      <p className="truncate text-xs text-ink-muted">{ROLE_LABELS[user.role]}</p>
    </div>
  );
}

async function Sections() {
  const user = await requireUser();
  return <TabBar role={user.role} />;
}
