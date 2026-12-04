import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { StaffForm } from "@/components/staff-form";
import { requireUser } from "@/lib/auth/guard";
import { ROLE_LABELS, can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Сотрудники" };

export default function AdminStaffPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-ink-muted">Загрузка…</p>}>
      <StaffAdmin />
    </Suspense>
  );
}

async function StaffAdmin() {
  // Доступ проверяется здесь, а не только отсутствием ссылки в шапке.
  // Без права страница не читает ни строки из базы.
  const user = await requireUser();
  if (!can(user.role, "staff:manage")) {
    return <AccessDenied />;
  }

  const staff = await (await requestData()).listLoginStaff();

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 pb-[calc(1rem+var(--safe-bottom))]">
      <Link href="/" className="text-sm text-accent-ink underline-offset-4 hover:underline">
        ← К ленте
      </Link>

      <section>
        <h1 className="mb-2 text-base font-semibold">Сотрудники</h1>
        <ul className="flex flex-col gap-2">
          {staff.map((person) => (
            <li
              key={person.id}
              className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3"
            >
              <span className="min-w-0 truncate font-medium">{person.name}</span>
              <span className="shrink-0 text-xs text-ink-muted">
                {ROLE_LABELS[person.role]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <StaffForm />
    </main>
  );
}

function AccessDenied() {
  return (
    <main className="flex flex-1 flex-col gap-3 px-4 py-6">
      <h1 className="text-base font-semibold">Доступа нет</h1>
      <p className="text-sm text-ink-muted">
        Сотрудников заводит администратор.
      </p>
      <Link
        href="/"
        className="text-sm text-accent-ink underline-offset-4 hover:underline"
      >
        ← К ленте
      </Link>
    </main>
  );
}
