"use client";

import { useOptimistic, useState, useTransition } from "react";

import { createEntryAction } from "@/app/(app)/actions";
import { EntryCard } from "@/components/entry-card";
import { FilterChips, type FilterChip } from "@/components/filter-chips";
import { NewEntrySheet } from "@/components/new-entry-sheet";
import { ShiftHeader } from "@/components/shift-header";
import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable, FeedEntry, Shift } from "@/lib/data/types";
import { ANNOUNCEMENT_TAG, ENTRY_TAGS } from "@/lib/entries/tags";

const ALL = "all";
const NEEDS_ACTION = "needs-action";

/**
 * Лента смены.
 *
 * Фильтры и добавление записи работают на клиенте и не ждут сервер: новая
 * запись появляется в ленте сразу, а запрос уходит следом. Если сервер
 * откажет, наложенная запись исчезнет вместе с приходом настоящих данных,
 * а причина покажется над лентой.
 */
export function Logbook({
  shift,
  entries,
  tables,
  role,
  authorName,
}: {
  shift: Shift;
  entries: FeedEntry[];
  tables: DiningTable[];
  role: Role;
  authorName: string;
}) {
  const [filter, setFilter] = useState(ALL);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, addOptimistic] = useOptimistic(
    entries,
    (state: FeedEntry[], entry: FeedEntry) => [entry, ...state],
  );

  function submit(formData: FormData) {
    startTransition(async () => {
      addOptimistic(previewEntry(formData, authorName));
      const result = await createEntryAction(formData);
      setError(result.ok ? null : result.error);
    });
  }

  const visible = optimistic.filter((entry) => {
    if (filter === ALL) return true;
    if (filter === NEEDS_ACTION) return entry.needsAction;
    return entry.tags.includes(filter);
  });

  const unfiltered = filter === ALL;
  const announcements = unfiltered
    ? visible.filter((entry) => entry.tags.includes(ANNOUNCEMENT_TAG))
    : [];
  const timeline = unfiltered
    ? visible.filter((entry) => !entry.tags.includes(ANNOUNCEMENT_TAG))
    : visible;

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        <ShiftHeader
          shift={shift}
          total={optimistic.length}
          canEdit={can(role, "shift:set_counts")}
        />

        <FilterChips
          chips={buildChips(optimistic)}
          active={filter}
          onSelect={setFilter}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-attention-soft px-3 py-2 text-sm text-attention"
          >
            {error}
          </p>
        ) : null}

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

      <NewEntrySheet role={role} tables={tables} onSubmit={submit} />
    </>
  );
}

/** Как запись будет выглядеть в ленте, пока сервер её подтверждает. */
function previewEntry(formData: FormData, authorName: string): FeedEntry {
  const photo = formData.get("photo");
  return {
    id: `preview-${Date.now()}`,
    createdAt: new Date().toISOString(),
    tags: formData.getAll("tags").map(String),
    note: String(formData.get("note") ?? ""),
    tableCode: String(formData.get("tableCode") ?? "") || null,
    needsAction: formData.get("needsAction") === "on",
    authorName,
    // Пока фото летит на сервер, показываем выбранный файл из памяти.
    photoUrl:
      photo instanceof File && photo.size > 0
        ? URL.createObjectURL(photo)
        : null,
  };
}

function buildChips(entries: FeedEntry[]): FilterChip[] {
  const chips: FilterChip[] = [
    { id: ALL, label: "Все", count: entries.length },
    {
      id: NEEDS_ACTION,
      label: "Требует действий",
      count: entries.filter((entry) => entry.needsAction).length,
    },
  ];

  // Показываем только те теги, которые в этой смене встречались.
  for (const tag of ENTRY_TAGS) {
    const count = entries.filter((entry) => entry.tags.includes(tag)).length;
    if (count > 0) chips.push({ id: tag, label: tag, count });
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
