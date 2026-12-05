"use client";

import Link from "next/link";
import { useId } from "react";

import { Icon } from "@/components/icons";
import type { EntryTagDef, FeedEntry } from "@/lib/data/types";
import { tagLabels } from "@/lib/entries/tags";
import { plural } from "@/lib/plural";
import type { Handover } from "@/lib/shifts/handover";
import { formatEntryTime, formatShiftDate } from "@/lib/shift";

function age(shifts: number): string {
  if (shifts === 0) return "эта смена";
  return `${shifts} ${plural(shifts, "смена", "смены", "смен")}`;
}

/**
 * «Передача смены» — первое, что видит новая смена после 05:00.
 *
 * Открытые задачи, ключевое прошлой смены (жалобы, оборудование, VIP)
 * и объявления, которые этот сотрудник ещё не отметил.
 */
export function HandoverPanel({
  handover,
  tags,
  onAcknowledge,
  limit = 5,
}: {
  handover: Handover;
  tags: EntryTagDef[];
  onAcknowledge: (entry: FeedEntry) => void;
  limit?: number;
}) {
  const { previous } = handover;
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line px-4 py-3">
        <h2 id={titleId} className="flex items-center gap-2 text-[15px] font-semibold">
          <Icon name="handover" className="size-4 text-primary" />
          Передача смены
        </h2>
        {previous ? (
          <p className="text-xs text-ink-muted">
            от смены <span className="first-letter:uppercase">{formatShiftDate(previous.shift.shiftDate)}</span>:
            {" "}
            {previous.notes} {plural(previous.notes, "запись", "записи", "записей")}, по брони{" "}
            {previous.shift.booked ?? "—"}, без брони {previous.shift.walkins ?? "—"}
          </p>
        ) : (
          <p className="text-xs text-ink-muted">Прошлых смен в логбуке ещё нет</p>
        )}
      </header>

      <div className="grid grid-cols-1 divide-y divide-line">
        <Block
          title="Открытые задачи"
          count={handover.openTasks.length}
          empty="Всё закрыто"
          more={handover.openTasks.length > limit ? { href: "/tasks", label: "Все задачи" } : null}
        >
          {handover.openTasks.slice(0, limit).map((task) => (
            <li key={task.id} className="flex items-start gap-2 py-1.5">
              <span
                className={`mt-1.5 size-2 shrink-0 rounded-full ${
                  task.status === "in_progress" ? "bg-accent" : "bg-attention"
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 text-sm leading-snug">
                {task.title}
                {task.note ? <span className="text-ink-muted"> · {task.note}</span> : null}
              </span>
              <span
                className={`tabular shrink-0 text-xs ${
                  task.ageInShifts >= 2 ? "font-medium text-attention" : "text-ink-muted"
                }`}
              >
                {age(task.ageInShifts)}
              </span>
            </li>
          ))}
        </Block>

        <Block
          title="Ключевое прошлой смены"
          count={handover.highlights.length}
          empty="Жалоб, поломок и VIP не было"
        >
          {handover.highlights.slice(0, limit).map((entry) => (
            <li key={entry.id} className="py-1.5 text-sm leading-snug">
              <span className="tabular text-xs text-ink-muted">
                {formatEntryTime(entry.createdAt)}
                {entry.tableCode ? ` · стол ${entry.tableCode}` : ""} ·{" "}
              </span>
              {entry.note}
              <span className="mt-0.5 block text-xs text-ash-ink">
                {tagLabels(entry.tagIds, tags).join(", ")}
              </span>
            </li>
          ))}
        </Block>

        <Block
          title="Непрочитанные объявления"
          count={handover.unread.length}
          empty="Все объявления прочитаны"
        >
          {handover.unread.slice(0, limit).map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <p className="min-w-0 flex-[1_1_12rem] text-sm leading-snug">
                {entry.pinned ? <Icon name="pin" className="mr-1 inline size-3.5 text-accent-ink" /> : null}
                {entry.note}
                <span className="text-xs text-ink-muted"> · {entry.authorName}</span>
              </p>
              <button
                type="button"
                onClick={() => onAcknowledge(entry)}
                className="min-h-11 rounded-md border border-primary px-3 text-sm font-medium text-primary active:bg-accent-soft"
              >
                Ознакомлен
              </button>
            </li>
          ))}
        </Block>
      </div>
    </section>
  );
}

function Block({
  title,
  count,
  empty,
  more,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  more?: { href: string; label: string } | null;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3">
      <h3 className="mb-1 flex items-center gap-2 text-xs font-medium text-ink-muted">
        {title}
        <span
          className={`tabular rounded-full px-1.5 leading-5 ${
            count > 0 ? "bg-surface-sunken text-ink" : "text-ink-muted"
          }`}
        >
          {count}
        </span>
        {more ? (
          <Link href={more.href} className="ml-auto inline-flex min-h-11 items-center px-1 text-accent-ink hover:underline">
            {more.label}
          </Link>
        ) : null}
      </h3>
      {count === 0 ? (
        <p className="py-1 text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul>{children}</ul>
      )}
    </div>
  );
}
