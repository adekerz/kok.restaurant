import { Suspense } from "react";

import { LiveRefresh } from "@/components/shell/live-refresh";
import { BottomNav, Sidebar } from "@/components/shell/navigation";
import { Topbar } from "@/components/shell/topbar";
import { requireUser } from "@/lib/auth/guard";
import { loadBadges } from "@/lib/portal/shift-data";

/**
 * Каркас портала KÖK.
 *
 * ПК: тёмный сайдбар и светлая рабочая область до 1280 px. Планшет: сайдбар
 * сворачивается в полосу иконок. Телефон: шапка сверху, нижнее меню из
 * четырёх разделов и «Ещё». Меню всех размеров строится из реестра модулей.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<ChromeSkeleton />}>
        <Chrome />
      </Suspense>

      <div className="app-main flex min-h-dvh flex-col">
        <Suspense fallback={<div className="h-14 border-b border-line bg-surface md:h-16" />}>
          <Header />
        </Suspense>
        <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col pb-[calc(4.5rem+var(--safe-bottom))] md:pb-8">
          {children}
        </div>
      </div>

      <LiveRefresh />
    </div>
  );
}

async function Header() {
  const user = await requireUser();
  return <Topbar name={user.name} role={user.role} />;
}

/** Меню читает сессию и счётчики, поэтому приходит отдельным потоком. */
async function Chrome() {
  const user = await requireUser();
  const counts = await loadBadges(user);
  const badges = {
    tasks: counts.tasks || undefined,
    announcements: counts.announcements || undefined,
  };
  return (
    <>
      <Sidebar role={user.role} badges={badges} />
      <BottomNav role={user.role} name={user.name} badges={badges} />
    </>
  );
}

function ChromeSkeleton() {
  return (
    <>
      <div className="app-sidebar fixed inset-y-0 left-0 hidden bg-sidebar md:block" />
      <div className="fixed inset-x-0 bottom-0 h-14 border-t border-line bg-surface md:hidden" />
    </>
  );
}
