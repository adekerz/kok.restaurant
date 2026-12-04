import { Suspense } from "react";

import { EntryCard } from "@/components/entry-card";
import { FilterChips, type FilterChip } from "@/components/filter-chips";
import { NewEntrySheet } from "@/components/new-entry-sheet";
import { ShiftHeader } from "@/components/shift-header";
import { requireUser } from "@/lib/auth/guard";
import type { FeedEntry } from "@/lib/data/types";
import { requestData } from "@/lib/data/request";
import { ANNOUNCEMENT_TAG, ENTRY_TAGS, isEntryTag } from "@/lib/entries/tags";
import { shiftDateFor } from "@/lib/shift";

export default function FeedPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Feed searchParams={searchParams} />
    </Suspense>
  );
}

async function Feed({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  // Сессию проверяем до чтения данных: proxy.ts лишь разворачивает по cookie.
  const user = await requireUser();

  const params = await searchParams;
  const onlyNeedsAction = params.needs === "1";
  const rawTag = Array.isArray(params.tag) ? params.tag[0] : params.tag;
  const activeTag = isEntryTag(rawTag) ? rawTag : null;

  const db = await requestData();
  const shift = await db.getOrCreateShift(shiftDateFor(new Date()));
  const entries = await db.listEntries(shift.id);
  const tables = await db.listDiningTables();

  const visible = entries.filter(
    (entry) =>
      (!onlyNeedsAction || entry.needsAction) &&
      (!activeTag || entry.tags.includes(activeTag)),
  );

  const unfiltered = !onlyNeedsAction && !activeTag;
  const announcements = unfiltered
    ? visible.filter((entry) => entry.tags.includes(ANNOUNCEMENT_TAG))
    : [];
  const timeline = unfiltered
    ? visible.filter((entry) => !entry.tags.includes(ANNOUNCEMENT_TAG))
    : visible;

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        <ShiftHeader shift={shift} total={entries.length} />

        <FilterChips chips={buildChips(entries, onlyNeedsAction, activeTag)} />

        {announcements.length > 0 ? (
          <section
            aria-label="Объявления"
            className="flex flex-col gap-2 rounded-lg bg-accent-soft p-2"
          >
            {announcements.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </section>
        ) : null}

        {timeline.length === 0 && announcements.length === 0 ? (
          <EmptyFeed filtered={!unfiltered} />
        ) : (
          <ol className="flex flex-col gap-2">
            {timeline.map((entry) => (
              <li key={entry.id}>
                <EntryCard entry={entry} />
              </li>
            ))}
          </ol>
        )}
      </main>

      <NewEntrySheet role={user.role} tables={tables} />
    </>
  );
}

function buildChips(
  entries: FeedEntry[],
  onlyNeedsAction: boolean,
  activeTag: string | null,
): FilterChip[] {
  const chips: FilterChip[] = [
    {
      label: "Все",
      count: entries.length,
      href: "/",
      active: !onlyNeedsAction && !activeTag,
    },
    {
      label: "Требует действий",
      count: entries.filter((entry) => entry.needsAction).length,
      href: "/?needs=1",
      active: onlyNeedsAction,
    },
  ];

  // Показываем только те теги, которые в этой смене встречались.
  for (const tag of ENTRY_TAGS) {
    const count = entries.filter((entry) => entry.tags.includes(tag)).length;
    if (count === 0) continue;
    chips.push({
      label: tag,
      count,
      href: `/?tag=${encodeURIComponent(tag)}`,
      active: activeTag === tag,
    });
  }

  return chips;
}

function EmptyFeed({ filtered }: { filtered: boolean }) {
  return (
    <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-sm text-ink-muted">
      {filtered
        ? "По этому фильтру записей нет."
        : "Записей пока нет. Первая появится здесь."}
    </p>
  );
}

function FeedSkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4" aria-hidden="true">
      <div className="h-20 rounded-lg border border-line bg-surface-sunken" />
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
