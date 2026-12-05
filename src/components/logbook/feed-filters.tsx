"use client";

import { Icon } from "@/components/icons";
import type { EntryTagDef } from "@/lib/data/types";
import { type FeedFilter, EMPTY_FILTER, isFilterEmpty } from "@/lib/entries/filter";

/**
 * Фильтры ленты.
 *
 * Чипы тегов выбираются по нескольку (запись подходит, если у неё есть
 * любой из выбранных). Стол и автор — выпадающими списками: их бывает
 * два десятка, полосой они бы не поместились. Полоса чипов прокручивается
 * жестом, но без видимой полосы прокрутки.
 */
export function FeedFilters({
  filter,
  onChange,
  tags,
  tagCounts,
  openCount,
  tables,
  authors,
}: {
  filter: FeedFilter;
  onChange: (next: FeedFilter) => void;
  tags: EntryTagDef[];
  tagCounts: Map<string, number>;
  /** Открытых задач всего — то же число, что во вкладке «Задачи». */
  openCount: number;
  tables: string[];
  authors: { id: string; name: string }[];
}) {
  const used = tags.filter((tag) => (tagCounts.get(tag.id) ?? 0) > 0 || filter.tagIds.includes(tag.id));

  function toggleTag(id: string) {
    const tagIds = filter.tagIds.includes(id)
      ? filter.tagIds.filter((value) => value !== id)
      : [...filter.tagIds, id];
    onChange({ ...filter, tagIds });
  }

  return (
    <section aria-label="Фильтры ленты" className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <label className="relative flex min-w-0 flex-[1_1_14rem] items-center">
          <span className="sr-only">Поиск в ленте</span>
          <Icon name="search" className="pointer-events-none absolute left-3 size-4 text-ink-muted" />
          <input
            type="search"
            value={filter.query}
            onChange={(event) => onChange({ ...filter, query: event.target.value })}
            placeholder="Текст, стол, тег, автор"
            enterKeyHint="search"
            className="min-h-11 w-full rounded-md border border-line bg-surface pr-3 pl-9 text-[15px] outline-none placeholder:text-ink-muted focus-visible:border-primary"
          />
        </label>
        <Select
          label="Стол"
          value={filter.tableCode ?? ""}
          onChange={(value) => onChange({ ...filter, tableCode: value || null })}
          options={tables.map((code) => ({ value: code, label: `Стол ${code}` }))}
          all="Все столы"
        />
        <Select
          label="Автор"
          value={filter.authorId ?? ""}
          onChange={(value) => onChange({ ...filter, authorId: value || null })}
          options={authors.map((author) => ({ value: author.id, label: author.name }))}
          all="Все авторы"
        />
      </div>

      <ul className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <li className="shrink-0">
          <Chip
            selected={filter.needsAction}
            tone="attention"
            onClick={() => onChange({ ...filter, needsAction: !filter.needsAction })}
            label="Требует действий"
            count={openCount}
          />
        </li>
        {used.map((tag) => (
          <li key={tag.id} className="shrink-0">
            <Chip
              selected={filter.tagIds.includes(tag.id)}
              onClick={() => toggleTag(tag.id)}
              label={tag.label}
              count={tagCounts.get(tag.id) ?? 0}
            />
          </li>
        ))}
        {isFilterEmpty(filter) ? null : (
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => onChange(EMPTY_FILTER)}
              className="min-h-11 rounded-full px-3 text-sm text-accent-ink underline-offset-2 hover:underline"
            >
              Сбросить
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

function Chip({
  selected,
  onClick,
  label,
  count,
  tone,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  count: number;
  tone?: "attention";
}) {
  const on =
    tone === "attention"
      ? "border-attention bg-attention text-surface"
      : "border-primary bg-primary text-on-primary";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors ${
        selected ? on : "border-line bg-surface text-ink"
      }`}
    >
      {label}
      <span className={`tabular text-xs ${selected ? "opacity-90" : "text-ink-muted"}`}>{count}</span>
    </button>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  all,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  all: string;
}) {
  return (
    <label className="flex min-w-0 flex-[1_1_8rem]">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[15px]"
      >
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
