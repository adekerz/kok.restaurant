import { ANNOUNCEMENT_TAG } from "@/lib/entries/tags";
import { formatEntryStamp, formatEntryTime } from "@/lib/shift";
import type { FeedEntry } from "@/lib/data/types";

export function EntryCard({ entry }: { entry: FeedEntry }) {
  return (
    <article
      className={`rounded-lg border border-line bg-surface p-3 ${
        entry.needsAction ? "border-l-4 border-l-attention" : ""
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <ul className="flex min-w-0 flex-wrap gap-1.5">
          {entry.tags.map((tag) => (
            <li key={tag}>
              <TagChip tag={tag} />
            </li>
          ))}
        </ul>
        <time
          dateTime={entry.createdAt}
          title={formatEntryStamp(entry.createdAt)}
          className="shrink-0 text-xs text-ink-muted"
        >
          {formatEntryTime(entry.createdAt)}
        </time>
      </div>

      <p className="text-[15px] leading-snug whitespace-pre-line">
        {entry.note}
      </p>

      {entry.photoUrl ? (
        <a
          href={entry.photoUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block overflow-hidden rounded-md border border-line"
        >
          {/* Обычный img: ссылка подписана и живёт час, оптимизатор Next
              кэшировал бы её дольше, чем она действительна. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.photoUrl}
            alt="Фото к записи"
            loading="lazy"
            className="max-h-64 w-full object-cover"
          />
        </a>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
        {entry.tableCode ? (
          <span className="rounded border border-line-strong px-1.5 py-0.5 text-ink">
            Стол {entry.tableCode}
          </span>
        ) : null}
        <span className="min-w-0 truncate">{entry.authorName}</span>
        {entry.needsAction ? (
          <span className="ml-auto font-medium text-attention">
            Требует действий
          </span>
        ) : null}
      </div>
    </article>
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
