"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { Icon } from "@/components/icons";
import { EntryCard } from "@/components/logbook/entry-card";
import { EntrySheet, type EntrySheetHandle } from "@/components/logbook/entry-sheet";
import { FeedFilters } from "@/components/logbook/feed-filters";
import { HandoverPanel } from "@/components/logbook/handover-panel";
import { ReportButton } from "@/components/logbook/report-button";
import { ShiftCounts } from "@/components/logbook/shift-counts";
import { useEntryActions } from "@/components/logbook/use-entry-actions";
import { can, type Role } from "@/lib/auth/policy";
import type { FeedEntry } from "@/lib/data/types";
import {
  EMPTY_FILTER,
  type FeedFilter,
  authorsOf,
  filterEntries,
  isFilterEmpty,
  tablesOf,
  tagCounts,
} from "@/lib/entries/filter";
import { activeTags } from "@/lib/entries/tags";
import { canEditEntry } from "@/lib/entries/modify";
import { plural } from "@/lib/plural";
import type { ShiftData } from "@/lib/portal/shift-data";
import { formatShiftDate } from "@/lib/shift";
import { formatTaskAge } from "@/lib/tasks/age";
import { carriedOverTasks, openTasks } from "@/lib/tasks/open";

type User = { id: string; name: string; role: Role };

/**
 * Лента смены.
 *
 * Сверху — закреплённые объявления и объявления этой смены, ниже — записи
 * по времени. Счётчик «Требует действий» — все открытые задачи, ровно то
 * же число, что во вкладке «Задачи»: перенесённые из прошлых смен
 * показываются в фильтре отдельным блоком.
 */
export function Logbook({ data, user }: { data: ShiftData; user: User }) {
  const params = useSearchParams();
  const sheet = useRef<EntrySheetHandle | null>(null);
  const [filter, setFilter] = useState<FeedFilter>({
    ...EMPTY_FILTER,
    query: params.get("q") ?? "",
  });
  const actions = useEntryActions(data.entries, user, data.shift.shiftDate);
  const register = useCallback((handle: EntrySheetHandle) => {
    sheet.current = handle;
  }, []);

  const now = new Date();
  const notes = actions.entries.filter((entry) => entry.kind === "note");
  const visible = filterEntries(notes, filter, data.tags);
  const carried = filter.needsAction ? carriedOverTasks(data.tasks, notes) : [];
  const pinnedElsewhere = data.announcements.filter(
    (entry) => entry.pinned && !actions.entries.some((own) => own.id === entry.id),
  );
  const announcements = [
    ...actions.entries.filter((entry) => entry.kind === "announcement"),
    ...pinnedElsewhere,
  ].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));

  const card = (entry: FeedEntry) => (
    <EntryCard
      entry={entry}
      tags={data.tags}
      viewerId={user.id}
      showShift={entry.shiftDate !== data.shift.shiftDate}
      staff={data.staff}
      canEdit={canEditEntry(user, { ...entry, deletedAt: null }, now)}
      canDelete={can(user.role, "entry:delete_any")}
      canManage={can(user.role, "announcement:manage")}
      onEdit={(value) => sheet.current?.openForEdit(value)}
      onDelete={actions.remove}
      onPin={actions.pin}
      onAcknowledge={actions.acknowledge}
    />
  );

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
        <header className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold md:text-2xl">Логбук смены</h1>
            <p className="text-sm text-ink-muted first-letter:uppercase">
              {formatShiftDate(data.shift.shiftDate)} · {notes.length}{" "}
              {plural(notes.length, "запись", "записи", "записей")}
            </p>
          </div>
          {can(user.role, "report:export") ? (
            <div className="w-full sm:w-auto">
              <ReportButton
                shift={data.shift}
                entries={actions.entries}
                tasks={data.tasks}
                tags={data.tags}
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => sheet.current?.openForCreate()}
            className="hidden min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary hover:bg-primary-hover md:flex"
          >
            <Icon name="plus" className="size-4" />
            Запись
          </button>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <section
              aria-label="Счётчики смены"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3"
            >
              <ShiftCounts shift={data.shift} canEdit={can(user.role, "shift:set_counts")} />
            </section>

            <details className="group rounded-xl lg:hidden" open={false}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2 [&::-webkit-details-marker]:hidden">
                <Icon name="handover" className="size-4 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">Передача смены</span>
                  <span className="tabular block text-xs text-ink-muted">
                    Открытых задач {data.handover.openTasks.length} · непрочитанных объявлений{" "}
                    {data.handover.unread.length}
                  </span>
                </span>
                <Icon name="chevron" className="size-4 transition-transform group-open:rotate-90" />
              </summary>
              <div className="mt-2">
                <HandoverPanel handover={data.handover} tags={data.tags} onAcknowledge={actions.acknowledge} />
              </div>
            </details>

            {announcements.length > 0 ? (
              <section aria-label="Объявления" className="flex flex-col gap-2">
                {announcements.map((entry) => (
                  <div key={entry.id}>{card(entry)}</div>
                ))}
              </section>
            ) : null}

            <FeedFilters
              filter={filter}
              onChange={setFilter}
              tags={activeTags(data.tags).concat(data.tags.filter((tag) => !tag.active))}
              tagCounts={tagCounts(notes)}
              openCount={openTasks(data.tasks).length}
              tables={tablesOf(notes, data.tables.map((table) => table.code))}
              authors={authorsOf(notes)}
            />

            {actions.error ? (
              <p role="alert" className="rounded-lg bg-attention-soft px-3 py-2 text-sm text-attention">
                {actions.error}
              </p>
            ) : null}

            {visible.length === 0 && carried.length === 0 ? (
              <EmptyFeed filtered={!isFilterEmpty(filter)} />
            ) : (
              <ol className="flex flex-col gap-2" aria-label="Записи смены">
                {visible.map((entry) => (
                  <li key={entry.id}>{card(entry)}</li>
                ))}
              </ol>
            )}

            {carried.length > 0 ? (
              <section aria-labelledby="carried-title" className="flex flex-col gap-2">
                <h2 id="carried-title" className="text-sm font-medium text-ink-muted">
                  Из прошлых смен · {carried.length}
                </h2>
                <ul className="flex flex-col gap-2">
                  {carried.map((task) => (
                    <li
                      key={task.id}
                      className="rounded-lg border border-line border-l-4 border-l-attention bg-surface px-3.5 py-3"
                    >
                      <p className="text-[15px] leading-snug">{task.title}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {task.category}
                        {task.note ? ` · ${task.note}` : ""} · {formatTaskAge(task.createdAt, now)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className="hidden lg:sticky lg:top-24 lg:block">
            <HandoverPanel handover={data.handover} tags={data.tags} onAcknowledge={actions.acknowledge} />
          </aside>
        </div>
      </main>

      <ComposeFab onClick={() => sheet.current?.openForCreate()} />

      <EntrySheet
        role={user.role}
        userId={user.id}
        tables={data.tables}
        tags={data.tags}
        onCreate={actions.create}
        onEdit={actions.edit}
        register={register}
      />
    </>
  );
}

/** Плавающая кнопка над нижним меню — только на телефоне. */
export function ComposeFab({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed right-4 bottom-[calc(4.75rem+var(--safe-bottom))] z-20 flex min-h-13 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-medium text-on-primary shadow-lg shadow-primary/30 active:bg-primary-hover md:hidden"
    >
      <Icon name="plus" className="size-5" />
      Запись
    </button>
  );
}

function EmptyFeed({ filtered }: { filtered: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
      <div aria-hidden="true" className="kok-pattern kok-pattern-leaf absolute inset-0 opacity-25" />
      <p className="relative text-sm text-ink-muted">
        {filtered
          ? "По этим фильтрам записей нет. Сбросьте фильтры или измените поиск."
          : "В этой смене записей пока нет. Нажмите «Запись», чтобы добавить первую."}
      </p>
    </div>
  );
}
