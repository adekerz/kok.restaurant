"use client";

import { useCallback, useOptimistic, useRef, useState, useTransition } from "react";

import {
  createEntryAction,
  deleteEntryAction,
  editEntryAction,
} from "@/app/(app)/actions";
import { EntryCard } from "@/components/entry-card";
import { EntrySheet, type EntrySheetHandle } from "@/components/entry-sheet";
import { FilterChips, type FilterChip } from "@/components/filter-chips";
import { ReportButton } from "@/components/report-button";
import { ShiftHeader } from "@/components/shift-header";
import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable, FeedEntry, Shift, Task } from "@/lib/data/types";
import { canEditEntry } from "@/lib/entries/modify";
import { ANNOUNCEMENT_TAG, ENTRY_TAGS } from "@/lib/entries/tags";
import { entriesNeedingAction } from "@/lib/tasks/open";

const ALL = "all";
const NEEDS_ACTION = "needs-action";

type Patch =
  | { kind: "add"; entry: FeedEntry }
  | { kind: "edit"; id: string; entry: Partial<FeedEntry> }
  | { kind: "remove"; id: string };

/**
 * Лента смены.
 *
 * Фильтры и изменения работают на клиенте и не ждут сервер. Счётчик
 * «Требует действий» считается тем же предикатом, что и вкладка «Задачи»,
 * и берёт статус из задачи — флаг записи больше не источник правды.
 */
export function Logbook({
  shift,
  entries,
  tasks,
  tables,
  user,
}: {
  shift: Shift;
  entries: FeedEntry[];
  tasks: Task[];
  tables: DiningTable[];
  user: { id: string; name: string; role: Role };
}) {
  const sheet = useRef<EntrySheetHandle | null>(null);
  const [filter, setFilter] = useState(ALL);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, apply] = useOptimistic(
    entries,
    (state: FeedEntry[], patch: Patch) => {
      if (patch.kind === "add") return [patch.entry, ...state];
      if (patch.kind === "remove")
        return state.filter((entry) => entry.id !== patch.id);
      return state.map((entry) =>
        entry.id === patch.id ? { ...entry, ...patch.entry } : entry,
      );
    },
  );

  const register = useCallback((handle: EntrySheetHandle) => {
    sheet.current = handle;
  }, []);

  function create(formData: FormData) {
    startTransition(async () => {
      apply({ kind: "add", entry: previewEntry(formData, user) });
      const result = await createEntryAction(formData);
      setError(result.ok ? null : result.error);
    });
  }

  function edit(entryId: string, formData: FormData) {
    startTransition(async () => {
      apply({
        kind: "edit",
        id: entryId,
        entry: {
          tag: String(formData.get("tag") ?? ""),
          note: String(formData.get("note") ?? ""),
          tableCode: String(formData.get("tableCode") ?? "") || null,
          editedAt: new Date().toISOString(),
        },
      });
      const result = await editEntryAction(entryId, formData);
      setError(result.ok ? null : result.error);
    });
  }

  function remove(entry: FeedEntry) {
    startTransition(async () => {
      apply({ kind: "remove", id: entry.id });
      const result = await deleteEntryAction(entry.id);
      setError(result.ok ? null : result.error);
    });
  }

  const now = new Date();
  const visible = optimistic.filter((entry) => {
    if (filter === ALL) return true;
    if (filter === NEEDS_ACTION)
      return entry.task !== null && entry.task.status !== "done";
    return entry.tag === filter;
  });

  const unfiltered = filter === ALL;
  const announcements = unfiltered
    ? visible.filter((entry) => entry.tag === ANNOUNCEMENT_TAG)
    : [];
  const timeline = unfiltered
    ? visible.filter((entry) => entry.tag !== ANNOUNCEMENT_TAG)
    : visible;

  const card = (entry: FeedEntry) => (
    <EntryCard
      entry={entry}
      canEdit={canEditEntry(user, toOwnership(entry), now)}
      canDelete={can(user.role, "entry:delete_any")}
      onEdit={(value) => sheet.current?.openForEdit(value)}
      onDelete={remove}
    />
  );

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4 pb-32">
        <ShiftHeader
          shift={shift}
          total={optimistic.length}
          canEdit={can(user.role, "shift:set_counts")}
        />

        {can(user.role, "report:export") ? (
          <ReportButton shift={shift} entries={optimistic} tasks={tasks} />
        ) : null}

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
              <div key={entry.id}>{card(entry)}</div>
            ))}
          </section>
        ) : null}

        {timeline.length === 0 && announcements.length === 0 ? (
          <EmptyFeed filtered={!unfiltered} />
        ) : (
          <ol className="flex flex-col gap-2">
            {timeline.map((entry) => (
              <li key={entry.id}>{card(entry)}</li>
            ))}
          </ol>
        )}
      </main>

      {/* Плавающая кнопка, а не вторая панель: внизу экрана телефона
          две полосы съедали около 150 px. */}
      <button
        type="button"
        onClick={() => sheet.current?.openForCreate()}
        className="fixed bottom-[calc(4.5rem+var(--safe-bottom))] left-1/2 z-20 min-h-12 -translate-x-1/2 rounded-full bg-primary px-5 text-[15px] font-medium text-on-primary shadow-lg transition-colors active:bg-primary-hover"
      >
        + Запись
      </button>

      <EntrySheet
        role={user.role}
        tables={tables}
        onCreate={create}
        onEdit={edit}
        register={register}
      />
    </>
  );
}

function toOwnership(entry: FeedEntry) {
  return {
    id: entry.id,
    authorId: entry.authorId,
    createdAt: entry.createdAt,
    deletedAt: null,
  };
}

/** Как запись будет выглядеть в ленте, пока сервер её подтверждает. */
function previewEntry(
  formData: FormData,
  user: { id: string; name: string },
): FeedEntry {
  const photo = formData.get("photo");
  const needsAction = formData.get("needsAction") === "on";
  return {
    id: `preview-${Date.now()}`,
    createdAt: new Date().toISOString(),
    editedAt: null,
    tag: String(formData.get("tag") ?? ""),
    note: String(formData.get("note") ?? ""),
    tableCode: String(formData.get("tableCode") ?? "") || null,
    authorId: user.id,
    authorName: user.name,
    // Пока фото летит на сервер, показываем выбранный файл из памяти.
    photoUrl:
      photo instanceof File && photo.size > 0 ? URL.createObjectURL(photo) : null,
    task: needsAction
      ? { id: "preview-task", status: "open", closedByName: null }
      : null,
  };
}

function buildChips(entries: FeedEntry[]): FilterChip[] {
  const chips: FilterChip[] = [
    { id: ALL, label: "Все", count: entries.length },
    {
      id: NEEDS_ACTION,
      label: "Требует действий",
      count: entriesNeedingAction(entries).length,
    },
  ];

  // Показываем только те теги, которые в этой смене встречались.
  for (const tag of ENTRY_TAGS) {
    const count = entries.filter((entry) => entry.tag === tag).length;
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
