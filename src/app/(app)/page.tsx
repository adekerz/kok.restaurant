import { Suspense } from "react";

import { Dashboard } from "@/components/dashboard/dashboard";
import { PageSkeleton } from "@/components/shell/page-skeleton";
import { requireUser } from "@/lib/auth/guard";
import { loadShiftData } from "@/lib/portal/shift-data";

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await requireUser();
  const data = await loadShiftData(user);
  return <Dashboard data={data} user={user} />;
}
