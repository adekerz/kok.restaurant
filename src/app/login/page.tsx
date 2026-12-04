import type { Metadata } from "next";
import { Suspense } from "react";

import { PinLogin } from "@/components/pin-login";
import { Wordmark } from "@/components/wordmark";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-10">
      <header className="flex flex-col items-center gap-2">
        <Wordmark className="text-accent" width={120} />
        <p className="text-xs tracking-widest text-ink-muted uppercase">
          Логбук смены
        </p>
      </header>

      <Suspense fallback={<StaffSkeleton />}>
        <StaffChooser searchParams={searchParams} />
      </Suspense>
    </main>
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
