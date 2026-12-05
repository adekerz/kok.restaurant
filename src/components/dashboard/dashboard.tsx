"use client";

import Link from "next/link";
import { useCallback, useRef } from "react";

import { Icon } from "@/components/icons";
import { EntrySheet, type EntrySheetHandle } from "@/components/logbook/entry-sheet";
import { HandoverPanel } from "@/components/logbook/handover-panel";
import { ComposeFab } from "@/components/logbook/logbook";
import { useEntryActions } from "@/components/logbook/use-entry-actions";
import { can, type Role } from "@/lib/auth/policy";
import { tagLabels } from "@/lib/entries/tags";
import type { ShiftData } from "@/lib/portal/shift-data";
import { formatEntryTime, formatShiftDate } from "@/lib/shift";
import { openTasks } from "@/lib/tasks/open";

type User = { id: string; name: string; role: Role };

/**
 * Главная — дашборд смены.
 *
 * Четыре карточки отвечают на вопросы начала смены: что висит, что уже
 * записано, сколько гостей и что прочитать. Ниже — «Передача смены» и
 * последние записи. Цифры считаются теми же функциями, что лента и задачи.
 */
export function Dashboard({ data, user }: { data: ShiftData; user: User }) {
  const sheet = useRef<EntrySheetHandle | null>(null);
  const register = useCallback((handle: EntrySheetHandle) => {
    sheet.current = handle;
  }, []);
  const actions = useEntryActions(data.entries, user, data.shift.shiftDate);

  const notes = actions.entries.filter((entry) => entry.kind === "note");
  const open = openTasks(data.tasks);
  const stale = data.handover.openTasks.filter((task) => task.ageInShifts >= 2).length;
  const unread = data.handover.unread.length;
  const firstName = user.name.split(/\s+/)[0];

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:gap-5 md:px-6 md:py-6">
        <section className="relative overflow-hidden rounded-xl bg-sidebar px-5 py-5 text-sidebar-ink md:px-7 md:py-6">
          <div
            aria-hidden="true"
            className="kok-pattern kok-pattern-waves absolute inset-x-0 bottom-0 h-full opacity-30 [--pattern:var(--accent)] [mask-position:right_bottom] [-webkit-mask-position:right_bottom]"
          />
          <div className="relative flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-sidebar-muted first-letter:uppercase">
                Смена · {formatShiftDate(data.shift.shiftDate)}
              </p>
              <h1 className="mt-1 text-2xl font-semibold md:text-[28px]">
                Добрый день, {firstName}
              </h1>
            </div>
            <div className="flex gap-2">
              <Link
                href="/logbook"
                className="flex min-h-11 items-center rounded-lg border border-sidebar-muted/50 px-4 text-sm font-medium text-sidebar-ink hover:bg-sidebar-active"
              >
                Открыть логбук
              </Link>
              <button
                type="button"
                onClick={() => sheet.current?.openForCreate()}
                className="hidden min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-[#1c364c] hover:bg-[#b7cde2] md:flex"
              >
                <Icon name="plus" className="size-4" />
                Запись
              </button>
            </div>
          </div>
        </section>

        <section aria-label="Сводка смены" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            href="/tasks"
            icon="tasks"
            label="Открытые задачи"
            value={open.length}
            note={stale > 0 ? `${stale} висят 2+ смены` : open.length > 0 ? "переходят между сменами" : "всё закрыто"}
            tone={stale > 0 ? "attention" : undefined}
          />
          <StatCard
            href="/logbook"
            icon="logbook"
            label="Записи смены"
            value={notes.length}
            note={
              notes.length > 0
                ? `последняя в ${formatEntryTime(notes[0].createdAt)}`
                : "пока ни одной"
            }
          />
          <StatCard
            href="/logbook"
            icon="people"
            label="Брони / без брони"
            value={`${data.shift.booked ?? "—"} / ${data.shift.walkins ?? "—"}`}
            note={
              can(user.role, "shift:set_counts") ? "заполните в логбуке" : "по факту — столы без брони"
            }
          />
          <StatCard
            href="/announcements"
            icon="megaphone"
            label="Непрочитанные объявления"
            value={unread}
            note={unread > 0 ? "нажмите «Ознакомлен»" : "всё прочитано"}
            tone={unread > 0 ? "accent" : undefined}
          />
        </section>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <HandoverPanel handover={data.handover} tags={data.tags} onAcknowledge={actions.acknowledge} />

          <section aria-labelledby="recent-title" className="rounded-xl border border-line bg-surface">
            <header className="flex items-center border-b border-line px-4 py-3">
              <h2 id="recent-title" className="text-[15px] font-semibold">
                Последние записи
              </h2>
              <Link href="/logbook" className="ml-auto inline-flex min-h-11 items-center px-1 text-sm text-accent-ink hover:underline">
                Вся лента
              </Link>
            </header>
            {notes.length === 0 ? (
              <div className="relative overflow-hidden px-4 py-10 text-center">
                <div aria-hidden="true" className="kok-pattern kok-pattern-arcs absolute inset-0 opacity-20" />
                <p className="relative text-sm text-ink-muted">
                  В этой смене записей пока нет.
                </p>
              </div>
            ) : (
              <ol className="divide-y divide-line">
                {notes.slice(0, 6).map((entry) => {
                  const open = entry.task && entry.task.status !== "done";
                  return (
                    <li key={entry.id} className="flex gap-3 px-4 py-2.5">
                      <span className="tabular w-11 shrink-0 pt-0.5 text-xs text-ink-muted">
                        {formatEntryTime(entry.createdAt)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm leading-snug">
                          {entry.tableCode ? (
                            <span className="font-medium">Стол {entry.tableCode} — </span>
                          ) : null}
                          {entry.note}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          {entry.authorName} · {tagLabels(entry.tagIds, data.tags).join(", ")}
                          {open ? <span className="font-medium text-attention"> · требует действий</span> : null}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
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

function StatCard({
  href,
  icon,
  label,
  value,
  note,
  tone,
}: {
  href: string;
  icon: "tasks" | "logbook" | "people" | "megaphone";
  label: string;
  value: number | string;
  note: string;
  tone?: "attention" | "accent";
}) {
  const accent =
    tone === "attention"
      ? "bg-attention-soft text-attention"
      : tone === "accent"
        ? "bg-accent-soft text-accent-ink"
        : "bg-surface-sunken text-primary";
  return (
    <Link
      href={href}
      className="group flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong md:p-4"
    >
      <div className="flex items-center gap-2">
        <span className={`flex size-9 items-center justify-center rounded-lg ${accent}`}>
          <Icon name={icon} className="size-[18px]" />
        </span>
        <span className="min-w-0 text-xs leading-tight text-ink-muted md:text-sm">{label}</span>
      </div>
      <p className="tabular text-2xl font-semibold md:text-3xl">{value}</p>
      <p className="text-xs leading-snug text-ink-muted">{note}</p>
    </Link>
  );
}

