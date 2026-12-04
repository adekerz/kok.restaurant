"use client";

import { useActionState, useEffect, useRef } from "react";

import { createEntryAction } from "@/app/(app)/actions";
import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable } from "@/lib/data/types";
import { ENTRY_TAGS, NOTE_MAX_HINT } from "@/lib/entries/form";
import { initialEntryFormState } from "@/lib/entries/form-state";
import { ZONE_LABELS, ZONE_ORDER } from "@/lib/entries/zones";

export function NewEntrySheet({
  role,
  tables,
}: {
  role: Role;
  tables: DiningTable[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    createEntryAction,
    initialEntryFormState,
  );

  // Закрытие и сброс — работа с DOM, а не состоянием React.
  useEffect(() => {
    if (state.ok) {
      form.current?.reset();
      dialog.current?.close();
    }
  }, [state]);

  const announcements = can(role, "entry:create_announcement");
  const tags = ENTRY_TAGS.filter(
    (tag) => announcements || tag !== "Объявление",
  );

  return (
    <>
      <div className="sticky bottom-0 border-t border-line bg-canvas/95 px-4 py-3 pb-[calc(0.75rem+var(--safe-bottom))] backdrop-blur">
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          className="min-h-13 w-full rounded-lg bg-primary px-4 text-base font-medium text-on-primary transition-opacity active:opacity-85"
        >
          + Запись в логбук
        </button>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="new-entry-title"
        onClick={(event) => {
          // Клик мимо карточки закрывает лист: цель — сам <dialog>.
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-0 mt-auto w-full max-w-screen-sm rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/40 sm:mx-auto sm:mb-0"
      >
        <form ref={form} action={action} className="flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="new-entry-title" className="text-base font-semibold">
              Запись в логбук
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-10 rounded-md px-3 text-sm text-ink-muted"
            >
              Отмена
            </button>
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">Тег</legend>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <label key={tag} className="cursor-pointer">
                  <input
                    type="checkbox"
                    name="tags"
                    value={tag}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-9 items-center rounded-full border border-line bg-surface px-3 text-sm peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-ink">
                    {tag}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Что случилось</span>
            <textarea
              name="note"
              rows={4}
              maxLength={NOTE_MAX_HINT}
              required
              placeholder="Что произошло и что нужно исправить"
              className="w-full resize-y rounded-lg border border-line bg-canvas p-3 text-[15px] outline-none focus-visible:border-accent-ink"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Стол</span>
            <select
              name="tableCode"
              defaultValue=""
              className="min-h-12 w-full rounded-lg border border-line bg-canvas px-3 text-[15px]"
            >
              <option value="">Без стола</option>
              {ZONE_ORDER.map((zone) => {
                const inZone = tables.filter((table) => table.zone === zone);
                if (inZone.length === 0) return null;
                return (
                  <optgroup key={zone} label={ZONE_LABELS[zone]}>
                    {inZone.map((table) => (
                      <option key={table.code} value={table.code}>
                        {table.code}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </label>

          <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line px-3">
            <span className="text-sm font-medium">Требует действий</span>
            <input
              type="checkbox"
              name="needsAction"
              className="size-5 accent-[var(--attention)]"
            />
          </label>

          {state.error ? (
            <p role="alert" className="text-sm text-attention">
              {state.error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="min-h-13 w-full rounded-lg bg-primary text-base font-medium text-on-primary transition-opacity active:opacity-85 disabled:opacity-50"
          >
            {pending ? "Сохраняем…" : "Сохранить"}
          </button>
        </form>
      </dialog>
    </>
  );
}
