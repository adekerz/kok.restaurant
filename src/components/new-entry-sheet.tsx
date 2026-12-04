"use client";

import { useEffect, useRef, useState } from "react";

import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable } from "@/lib/data/types";
import { compressPhoto } from "@/lib/entries/compress";
import { NOTE_MAX_HINT } from "@/lib/entries/form";
import { ENTRY_TAGS, TABLELESS_TAGS, TASK_TAGS } from "@/lib/entries/tags";
import { ZONE_LABELS, ZONE_ORDER } from "@/lib/entries/zones";

export function NewEntrySheet({
  role,
  tables,
  onSubmit,
}: {
  role: Role;
  tables: DiningTable[];
  onSubmit: (formData: FormData) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [needsAction, setNeedsAction] = useState(false);
  const [note, setNote] = useState("");

  const announcements = can(role, "entry:create_announcement");
  const available = ENTRY_TAGS.filter(
    (tag) => announcements || tag !== "Объявление",
  );
  const tableless = tags.length > 0 && tags.every((tag) =>
    (TABLELESS_TAGS as readonly string[]).includes(tag),
  );
  const ready = tags.length > 0 && note.trim().length > 0;

  function toggleTag(tag: string) {
    setTags((current) => {
      const next = current.includes(tag)
        ? current.filter((value) => value !== tag)
        : [...current, tag];
      // «Блюдо» и «Оборудование» ведут к задачам — подсказываем флагом,
      // а не заводим задачу втихаря. Снять галочку по-прежнему можно.
      if (next.some((value) => (TASK_TAGS as readonly string[]).includes(value))) {
        setNeedsAction(true);
      }
      return next;
    });
  }

  function reset() {
    form.current?.reset();
    setTags([]);
    setNeedsAction(false);
    setNote("");
  }

  function open() {
    reset();
    dialog.current?.showModal();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    const formData = new FormData(event.currentTarget);
    // Закрываем сразу: запись уже легла в ленту, ждать сервер незачем.
    dialog.current?.close();
    onSubmit(formData);
    reset();
  }

  return (
    <>
      <div className="sticky bottom-0 z-10 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        <button
          type="button"
          onClick={open}
          className="min-h-13 w-full rounded-lg bg-primary px-4 text-base font-medium text-on-primary transition-colors active:bg-primary-hover"
        >
          + Запись в логбук
        </button>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="new-entry-title"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-screen-sm overflow-y-auto rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/50 sm:mx-auto sm:mb-0"
      >
        <form
          ref={form}
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 p-4 pb-[calc(1rem+var(--safe-bottom))]"
        >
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
            <legend className="mb-2 text-sm font-medium">
              Тег{" "}
              <span className="font-normal text-ink-muted">
                — обязательно, можно несколько
              </span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {available.map((tag) => {
                const checked = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={checked}
                    className={`flex min-h-10 items-center rounded-full border px-3 text-sm transition-colors ${
                      checked
                        ? "border-primary bg-primary text-on-primary"
                        : "border-line bg-surface text-ink"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            {tags.map((tag) => (
              <input key={tag} type="hidden" name="tags" value={tag} />
            ))}
          </fieldset>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Что случилось</span>
            <textarea
              name="note"
              rows={4}
              maxLength={NOTE_MAX_HINT}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Что произошло и что нужно исправить"
              className="w-full resize-y rounded-lg border border-line bg-canvas p-3 text-[15px] outline-none focus-visible:border-accent-ink"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              Стол{" "}
              <span className="font-normal text-ink-muted">
                {tableless ? "— не требуется" : "— если применимо"}
              </span>
            </span>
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

          <PhotoField />

          <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line px-3">
            <span className="min-w-0 text-sm font-medium">
              Требует действий
              <span className="block text-xs font-normal text-ink-muted">
                Появится задача и перейдёт в следующую смену
              </span>
            </span>
            <input
              type="checkbox"
              name="needsAction"
              checked={needsAction}
              onChange={(event) => setNeedsAction(event.target.checked)}
              className="size-5 shrink-0 accent-[var(--attention)]"
            />
          </label>

          <button
            type="submit"
            disabled={!ready}
            className="min-h-13 w-full rounded-lg bg-primary text-base font-medium text-on-primary transition-colors active:bg-primary-hover disabled:opacity-40"
          >
            {tags.length === 0
              ? "Выберите тег"
              : note.trim().length === 0
                ? "Опишите, что случилось"
                : "Сохранить"}
          </button>
        </form>
      </dialog>
    </>
  );
}

/**
 * Фото к записи.
 *
 * Снимок с телефона весит мегабайты, поэтому он ужимается до 800 px прямо
 * здесь и только потом попадает в форму. Поле принимает камеру и галерею.
 */
function PhotoField() {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Объектные ссылки держат файл в памяти, пока их не отпустишь.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusy(true);
    try {
      const compressed = await compressPhoto(file);
      const transfer = new DataTransfer();
      transfer.items.add(compressed);
      if (input.current) input.current.files = transfer.files;
      setPreview(URL.createObjectURL(compressed));
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    if (input.current) input.current.value = "";
    setPreview(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">
        Фото{" "}
        <span className="font-normal text-ink-muted">— если нужно показать</span>
      </span>

      <input
        ref={input}
        type="file"
        name="photo"
        accept="image/*"
        capture="environment"
        onChange={pick}
        className="sr-only"
        id="entry-photo"
      />

      {preview ? (
        <div className="flex items-start gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Выбранное фото"
            className="h-20 w-20 rounded-md border border-line object-cover"
          />
          <button
            type="button"
            onClick={clear}
            className="min-h-10 rounded-md border border-line px-3 text-sm text-ink-muted"
          >
            Убрать
          </button>
        </div>
      ) : (
        <label
          htmlFor="entry-photo"
          className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line-strong text-sm text-ink-muted"
        >
          {busy ? "Сжимаем…" : "Снять или выбрать"}
        </label>
      )}
    </div>
  );
}
