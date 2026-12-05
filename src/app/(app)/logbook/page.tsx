import type { Metadata } from "next";
import { Suspense } from "react";

import { Logbook } from "@/components/logbook/logbook";
import { PageSkeleton } from "@/components/shell/page-skeleton";
import { requireUser } from "@/lib/auth/guard";
import { loadShiftData } from "@/lib/portal/shift-data";

export const metadata: Metadata = { title: "Логбук" };

export default function LogbookPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Feed />
    </Suspense>
  );
}

async function Feed() {
  // Сессию проверяем до чтения данных: proxy.ts лишь разворачивает по cookie.
  const user = await requireUser();
  const data = await loadShiftData(user);
  return <Logbook data={data} user={user} />;
}
