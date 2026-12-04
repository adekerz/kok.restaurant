"use client";

import { useState } from "react";

import type { FeedEntry } from "@/lib/data/types";
import { ANNOUNCEMENT_TAG } from "@/lib/entries/tags";
import { formatEntryStamp, formatEntryTime } from "@/lib/shift";

export function EntryCard({
  entry,
  canEdit = false,
  canDelete = false,
  onEdit,
  onDelete,
}: {
  entry: FeedEntry;
  canEdit?: boolean;
  canDelete?: boolean;
  onEdit?: (entry: FeedEntry) => void;
  onDelete?: (entry: FeedEntry) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const open = entry.task !== null && entry.task.status !== "done";

  return (
    <article
      className={`rounded-lg border border-line bg-surface p-3 ${
        open ? "border-l-4 border-l-attention" : ""
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <TagChip tag={entry.tag} />
        <time
          dateTime={entry.createdAt}
          title={formatEntryStamp(entry.createdAt)}
          className="shrink-0 text-xs text-ink-muted"
        >
          {formatEntryTime(entry.createdAt)}
          {entry.editedAt ? " · изменено" : ""}
        </time>
      </div>

      <p className="text-[15px] leading-snug whitespace-pre-line">
        {entry.note}
      </p>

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
              <img
                src={entry.photoUrl}
                alt="Фото к записи"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ) : null}
        </>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
        {entry.tableCode ? (
          <span className="rounded border border-line-strong px-1.5 py-0.5 text-ink">
            Стол {entry.tableCode}
          </span>
        ) : null}
        <span className="min-w-0 truncate">{entry.authorName}</span>
        <TaskBadge entry={entry} />
      </div>

      {canEdit || canDelete ? (
        <div className="mt-2 flex gap-2 border-t border-line pt-2">
          {canEdit ? (
            <button
              type="button"
              onClick={() => onEdit?.(entry)}
              className="min-h-9 rounded-md px-2 text-xs text-accent-ink"
            >
              Исправить
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              onClick={() => onDelete?.(entry)}
              className="ml-auto min-h-9 rounded-md px-2 text-xs text-ink-muted"
            >
              Убрать
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** Статус берётся из задачи — единственного источника правды. */
function TaskBadge({ entry }: { entry: FeedEntry }) {
  if (!entry.task) return null;

  if (entry.task.status === "done") {
    return (
      <span className="ml-auto text-ink-muted">
        Решено{entry.task.closedByName ? ` · ${entry.task.closedByName}` : ""}
      </span>
    );
  }

  return (
    <span className="ml-auto font-medium text-attention">
      {entry.task.status === "in_progress" ? "В работе" : "Требует действий"}
    </span>
  );
}

function TagChip({ tag }: { tag: string }) {
  const announcement = tag === ANNOUNCEMENT_TAG;
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-xs ${
        announcement
          ? "bg-accent-soft font-medium text-accent-ink"
          : "bg-surface-sunken text-ink-muted"
      }`}
    >
      {tag}
    </span>
  );
}
