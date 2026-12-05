import type { Metadata } from "next";
import { Suspense } from "react";

import { PinLogin } from "@/components/pin-login";
import { MonogramMark } from "@/components/monogram";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-rows-none md:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,30rem)]">
      {/* Паттерн «волны» из гайдлайна: вид с 21 этажа на город и небо. */}
      <aside className="relative flex min-h-44 flex-col justify-between overflow-hidden bg-sidebar px-6 pt-[calc(1.5rem+var(--safe-top))] pb-6 text-sidebar-ink md:min-h-dvh md:px-10 md:py-10">
        <div aria-hidden="true" className="kok-pattern kok-pattern-waves absolute inset-x-0 bottom-0 h-3/4 opacity-40 [--pattern:var(--accent)] [mask-position:center_bottom] [-webkit-mask-position:center_bottom] [mask-size:900px_auto] [-webkit-mask-size:900px_auto]" />
        <div aria-hidden="true" className="kok-pattern kok-pattern-arcs absolute inset-x-0 top-0 h-1/3 opacity-[0.07] [--pattern:var(--accent)]" />
        <div className="relative flex items-center gap-4">
          <MonogramMark className="h-14 w-auto text-accent md:h-20" />
          <div>
            <p className="text-lg font-semibold tracking-wide md:text-xl">KÖK Grand View</p>
            <p className="text-sm text-sidebar-muted">Портал смены · 21 этаж, Diplomat</p>
          </div>
        </div>
        <p className="relative hidden max-w-sm text-sm text-sidebar-muted md:block">
          Логбук, задачи и объявления смены в одном месте. Записи сохраняются
          для следующей смены, проблемы — до закрытия.
        </p>
      </aside>

      <main className="flex flex-col justify-center gap-6 bg-canvas px-4 py-8 md:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Suspense fallback={<StaffSkeleton />}>
            <StaffChooser searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function StaffChooser({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const [params, staff] = await Promise.all([
    searchParams,
    requestData().then((db) => db.listLoginStaff()),
  ]);

  return (
    <div className="flex flex-col gap-3">
      {params.expired ? (
        <p
          role="status"
          className="rounded-lg bg-surface-sunken px-3 py-2 text-sm text-ink-muted"
        >
          Сессия закрыта. Войдите заново.
        </p>
      ) : null}
      <PinLogin staff={staff} />
    </div>
  );
}

function StaffSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-14 rounded-lg border border-line bg-surface-sunken"
        />
      ))}
    </div>
  );
}
