"use client";

import { useState, useTransition } from "react";

import { addTagAction, changeTagAction } from "@/app/(app)/settings/tags/actions";
import type { EntryTagDef } from "@/lib/data/types";
import { TAG_LABEL_MAX } from "@/lib/entries/tags";

export function TagAdmin({ tags }: { tags: EntryTagDef[] }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [label, setLabel] = useState("");
  const [, startTransition] = useTransition();
  const sorted = [...tags].sort(
    (a, b) => Number(b.active) - Number(a.active) || a.sort - b.sort,
  );

  function run(action: () => Promise<{ ok: boolean; error: string | null }>, success: string) {
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? { ok: true, text: success } : { ok: false, text: result.error ?? "Ошибка" });
    });
  }

  return (
    <div className="grid grid-cols-1 max-w-3xl gap-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = label.trim();
          if (!value) return;
          setLabel("");
          run(() => addTagAction(value), `Тег «${value}» добавлен`);
        }}
        className="flex flex-wrap gap-2 rounded-xl border border-line bg-surface p-3"
      >
        <label className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
          <span className="text-sm font-medium">Новый тег</span>
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={TAG_LABEL_MAX}
            placeholder="Например, Детское меню"
            className="min-h-11 rounded-md border border-line bg-canvas px-3 text-[15px] outline-none focus-visible:border-primary"
          />
        </label>
        <button
          type="submit"
          disabled={!label.trim()}
          className="min-h-11 self-end rounded-lg bg-primary px-4 text-sm font-medium text-on-primary disabled:opacity-40"
        >
          Добавить
        </button>
      </form>

      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-md px-3 py-2 text-sm ${
            message.ok ? "bg-success-soft text-success" : "bg-attention-soft text-attention"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {sorted.map((tag) => (
          <TagRow
            key={`${tag.id}:${tag.label}:${tag.active}`}
            tag={tag}
            onRename={(next) => run(() => changeTagAction(tag.id, { label: next }), `Тег переименован в «${next}»`)}
            onToggle={() =>
              run(
                () => changeTagAction(tag.id, { active: !tag.active }),
                tag.active ? `«${tag.label}» выключен` : `«${tag.label}» включён`,
              )
            }
          />
        ))}
      </ul>
    </div>
  );
}

function TagRow({
  tag,
  onRename,
  onToggle,
}: {
  tag: EntryTagDef;
  onRename: (label: string) => void;
  onToggle: () => void;
}) {
  const [value, setValue] = useState(tag.label);
  const changed = value.trim() !== tag.label && value.trim() !== "";
  return (
    <li className={`flex flex-wrap items-center gap-2 px-3 py-2 ${tag.active ? "" : "bg-surface-sunken"}`}>
      <label className="min-w-0 flex-[1_1_12rem]">
        <span className="sr-only">Название тега {tag.label}</span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={TAG_LABEL_MAX}
          className="min-h-11 w-full rounded-md border border-transparent bg-transparent px-2 text-[15px] outline-none hover:border-line focus-visible:border-primary"
        />
      </label>
      {changed ? (
        <button
          type="button"
          onClick={() => onRename(value.trim())}
          className="min-h-11 rounded-md bg-primary px-3 text-sm font-medium text-on-primary"
        >
          Сохранить
        </button>
      ) : null}
      <span className={`text-xs ${tag.active ? "text-success" : "text-ink-muted"}`}>
        {tag.active ? "в форме" : "выключен"}
      </span>
      <button
        type="button"
        onClick={onToggle}
        className="min-h-11 rounded-md border border-line px-3 text-sm text-ink hover:bg-surface-sunken"
      >
        {tag.active ? "Выключить" : "Включить"}
      </button>
    </li>
  );
}
