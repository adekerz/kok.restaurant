import type { Metadata } from "next";
import { Suspense } from "react";

import { Announcements } from "@/components/announcements/announcements";
import { PageSkeleton } from "@/components/shell/page-skeleton";
import { requireUser } from "@/lib/auth/guard";
import { can } from "@/lib/auth/policy";
import { requestData } from "@/lib/data/request";
import { shiftDateFor } from "@/lib/shift";

export const metadata: Metadata = { title: "Объявления" };

/** Незакреплённые объявления старше месяца уходят из списка. */
const HISTORY_DAYS = 30;

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <List />
    </Suspense>
  );
}

async function List() {
  const user = await requireUser();
  const db = await requestData();
  const now = new Date();
  const since = shiftDateFor(new Date(now.getTime() - HISTORY_DAYS * 24 * 60 * 60 * 1000));
  const [entries, staff, tags, tables] = await Promise.all([
    db.listAnnouncements(since),
    can(user.role, "announcement:manage") ? db.listLoginStaff() : Promise.resolve([]),
    db.listTags(),
    db.listDiningTables(),
  ]);
  return (
    <Announcements
      entries={entries}
      staff={staff}
      tags={tags}
      tables={tables}
      shiftDate={shiftDateFor(now)}
      user={user}
    />
  );
}
