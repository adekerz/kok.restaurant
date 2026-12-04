import type { Metadata } from "next";
import { Suspense } from "react";

import { PinLogin } from "@/components/pin-login";
import { Wordmark } from "@/components/wordmark";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-10">
      <header className="flex flex-col items-center gap-2">
        <Wordmark className="text-accent" width={120} />
        <p className="text-xs tracking-widest text-ink-muted uppercase">
          Логбук смены
        </p>
      </header>

      <Suspense fallback={<StaffSkeleton />}>
        <StaffChooser />
      </Suspense>
    </main>
  );
}

async function StaffChooser() {
  const staff = await (await requestData()).listLoginStaff();
  return <PinLogin staff={staff} />;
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
