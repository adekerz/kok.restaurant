"use client";

import { useState } from "react";

import { Icon } from "@/components/icons";
import type { EntryTagDef, FeedEntry, StaffSummary } from "@/lib/data/types";
import { tagLabels } from "@/lib/entries/tags";
import { formatEntryStamp, formatEntryTime, formatShiftDate } from "@/lib/shift";

export type EntryCardProps = {
  entry: FeedEntry;
  tags: EntryTagDef[];
  viewerId: string;
  /** Показывать дату смены: в списке объявлений они бывают из разных смен. */
  showShift?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  /** Менеджер: закрепление и список прочитавших. */
  canManage?: boolean;
  staff?: StaffSummary[];
  onEdit?: (entry: FeedEntry) => void;
  onDelete?: (entry: FeedEntry) => void;
  onPin?: (entry: FeedEntry, pinned: boolean) => void;
  onAcknowledge?: (entry: FeedEntry) => void;
};

export function EntryCard({
  entry,
  tags,
  viewerId,
  showShift = false,
  canEdit = false,
  canDelete = false,
  canManage = false,
  staff = [],
  onEdit,
  onDelete,
  onPin,
  onAcknowledge,
}: EntryCardProps) {
  const [zoom, setZoom] = useState(false);
  const announcement = entry.kind === "announcement";
  const open = entry.task !== null && entry.task.status !== "done";
  const labels = tagLabels(entry.tagIds, tags);
  const readByMe =
    entry.authorId === viewerId || entry.reads.some((read) => read.staffId === viewerId);

  return (
    <article
      className={`rounded-lg border bg-surface px-3.5 pt-3 pb-1.5 ${
        announcement ? "border-accent bg-accent-soft/60" : "border-line"
      } ${open ? "border-l-4 border-l-attention" : ""}`}
    >
      <header className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
        {announcement ? (
          <span className="flex items-center gap-1 font-medium text-accent-ink">
            <Icon name="megaphone" className="size-4" />
            Объявление
            {entry.pinned ? (
              <span className="flex items-center gap-0.5 font-normal">
                · <Icon name="pin" className="size-3.5" /> закреплено
              </span>
            ) : null}
          </span>
        ) : entry.tableCode ? (
          <span className="tabular rounded bg-primary px-1.5 py-0.5 font-medium text-on-primary">
            Стол {entry.tableCode}
          </span>
        ) : (
          <span className="rounded border border-line px-1.5 py-0.5">Без стола</span>
        )}
        <span className="min-w-0">{entry.authorName}</span>
        <time
          dateTime={entry.createdAt}
          title={formatEntryStamp(entry.createdAt)}
          className="ml-auto shrink-0 tabular"
        >
          {showShift ? `${formatShiftDate(entry.shiftDate)}, ` : ""}
          {formatEntryTime(entry.createdAt)}
          {entry.editedAt ? " · изменено" : ""}
        </time>
      </header>

      <p className="text-[15px] leading-snug whitespace-pre-line">{entry.note}</p>

      {entry.photoUrl ? (
        <>
          <button
            type="button"
            onClick={() => setZoom(true)}
            className="mt-2 block overflow-hidden rounded-md border border-line"
            aria-label="Открыть фото"
          >
            {/* Обычный img: ссылка подписана и живёт час, оптимизатор Next
                кэшировал бы её дольше, чем она действительна. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={entry.photoUrl}
              alt="Фото к записи"
              loading="lazy"
              className="h-[120px] w-auto max-w-full object-cover"
            />
          </button>
          {zoom ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Фото к записи"
              onClick={() => setZoom(false)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={entry.photoUrl} alt="Фото к записи" className="max-h-full max-w-full object-contain" />
            </div>
          ) : null}
        </>
      ) : null}

      {announcement ? (
        <Reads
          entry={entry}
          readByMe={readByMe}
          canManage={canManage}
          staff={staff}
          onAcknowledge={onAcknowledge}
        />
      ) : null}

      {/* Теги, статус и действия — одной строкой: лента остаётся плотной. */}
      {labels.length > 0 || entry.task || canEdit || canDelete || (announcement && canManage) ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          {labels.map((label) => (
            <span key={label} className="rounded-full bg-ash-soft px-2 py-0.5 text-ash-ink">
              {label}
            </span>
          ))}
          <TaskBadge entry={entry} />
          <span className="ml-auto flex items-center">
            {canEdit ? <CardButton onClick={() => onEdit?.(entry)}>Исправить</CardButton> : null}
            {announcement && canManage ? (
              <CardButton onClick={() => onPin?.(entry, !entry.pinned)}>
                {entry.pinned ? "Открепить" : "Закрепить"}
              </CardButton>
            ) : null}
            {canDelete ? (
              <CardButton muted onClick={() => onDelete?.(entry)}>
                Убрать
              </CardButton>
            ) : null}
          </span>
        </div>
      ) : null}
    </article>
  );
}

function CardButton({
  children,
  onClick,
  muted,
}: {
  children: React.ReactNode;
  onClick: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-md px-2 text-[13px] ${
        muted ? "text-ink-muted" : "text-accent-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** Статус берётся из задачи — единственного источника правды. */
function TaskBadge({ entry }: { entry: FeedEntry }) {
  if (!entry.task) return null;
  if (entry.task.status === "done") {
    return (
      <span className="font-medium text-success">
        Решено{entry.task.closedByName ? ` · ${entry.task.closedByName}` : ""}
      </span>
    );
  }
  return (
    <span className="font-medium text-attention">
      {entry.task.status === "in_progress" ? "В работе" : "Требует действий"}
    </span>
  );
}

/**
 * «Ознакомлен» для всех и список прочитавших для менеджера. Автор своё
 * объявление считает прочитанным: подтверждать самому себе незачем.
 */
function Reads({
  entry,
  readByMe,
  canManage,
  staff,
  onAcknowledge,
}: {
  entry: FeedEntry;
  readByMe: boolean;
  canManage: boolean;
  staff: StaffSummary[];
  onAcknowledge?: (entry: FeedEntry) => void;
}) {
  const audience = staff.filter((person) => person.id !== entry.authorId);
  const readIds = new Set(entry.reads.map((read) => read.staffId));
  const read = audience.filter((person) => readIds.has(person.id));
  const unread = audience.filter((person) => !readIds.has(person.id));

  return (
    <div className="mt-2.5 flex flex-col gap-2">
      {readByMe ? null : (
        <button
          type="button"
          onClick={() => onAcknowledge?.(entry)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary active:bg-primary-hover sm:self-start"
        >
          <Icon name="check" className="size-4" />
          Ознакомлен
        </button>
      )}
      {canManage && audience.length > 0 ? (
        <details className="rounded-md bg-surface/70 text-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-2 text-ink-muted [&::-webkit-details-marker]:hidden">
            <Icon name="eye" className="size-4" />
            <span className="tabular">
              Прочитали {read.length} из {audience.length}
            </span>
            <Icon name="chevron" className="ml-auto size-4" />
          </summary>
          <div className="grid gap-2 px-2 pb-2 sm:grid-cols-2">
            <PeopleList title="Прочитали" people={read} empty="Пока никто" />
            <PeopleList title="Не прочитали" people={unread} empty="Все прочитали" tone="attention" />
          </div>
        </details>
      ) : null}
    </div>
  );
}

function PeopleList({
  title,
  people,
  empty,
  tone,
}: {
  title: string;
  people: StaffSummary[];
  empty: string;
  tone?: "attention";
}) {
  return (
    <div>
      <p className={`mb-1 text-xs font-medium ${tone ? "text-attention" : "text-success"}`}>
        {title} · {people.length}
      </p>
      {people.length === 0 ? (
        <p className="text-xs text-ink-muted">{empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-1">
          {people.map((person) => (
            <li key={person.id} className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs">
              {person.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
