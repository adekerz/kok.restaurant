import { Suspense } from "react";

import { Logbook } from "@/components/logbook";
import { requireUser } from "@/lib/auth/guard";
import { requestData } from "@/lib/data/request";
import { shiftDateFor } from "@/lib/shift";

export default function LogbookPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Feed />
    </Suspense>
  );
}

async function Feed() {
  // Сессию проверяем до чтения данных: proxy.ts лишь разворачивает по cookie.
  const user = await requireUser();

  const db = await requestData();
  const shift = await db.getOrCreateShift(shiftDateFor(new Date()));
  const [entries, tasks, tables] = await Promise.all([
    db.listEntries(shift.id),
    db.listTasks(),
    db.listDiningTables(),
  ]);

  return (
    <Logbook
      shift={shift}
      entries={entries}
      tasks={tasks}
      tables={tables}
      user={user}
    />
  );
}

function FeedSkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4" aria-hidden="true">
      <div className="h-24 rounded-lg border border-line bg-surface-sunken" />
      <div className="h-9 rounded-full bg-surface-sunken" />
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-24 rounded-lg border border-line bg-surface"
        />
      ))}
    </main>
  );
}
