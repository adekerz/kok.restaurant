import type { Metadata } from "next";
import { Suspense } from "react";

import { StaffAdmin } from "@/components/staff-admin";
import { StaffForm } from "@/components/staff-form";
import { requireUser } from "@/lib/auth/guard";
import { can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";

export const metadata: Metadata = { title: "Сотрудники" };

export default function StaffPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-ink-muted">Загрузка…</p>}>
      <Staff />
    </Suspense>
  );
}

async function Staff() {
  // Доступ проверяется здесь, а не только отсутствием раздела в меню.
  // Без права страница не читает из базы ни строки.
  const user = await requireUser();
  if (!can(user.role, "staff:manage")) {
    return <AccessDenied />;
  }

  const staff = await (await requestData()).listAllStaff();

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 pb-8">
      <header>
        <h1 className="text-base font-semibold">Сотрудники</h1>
        <p className="text-sm text-ink-muted">
          Отключение действует сразу, в том числе на открытую сессию.
        </p>
      </header>

      <StaffAdmin staff={staff} currentUserId={user.id} />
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
    </main>
  );
}
