"use client";

import { useEffect, useRef, useState } from "react";

import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable, EntryKind, EntryTagDef, FeedEntry } from "@/lib/data/types";
import { compressPhoto } from "@/lib/entries/compress";
import { MAX_TAGS_PER_ENTRY, NOTE_MAX_HINT } from "@/lib/entries/form";
import { activeTags, orderByRecent, pushRecent } from "@/lib/entries/tags";
import { ZONE_LABELS, ZONE_ORDER } from "@/lib/entries/zones";

export type EntrySheetHandle = {
  openForCreate: (options?: { kind?: EntryKind }) => void;
  openForEdit: (entry: FeedEntry) => void;
};

/**
 * Форма записи — «Запись по столу».
 *
 * Порядок повторяет то, как официант думает о смене: стол → что случилось
 * (чипы тегов) → пара слов текстом → сохранить. Это три касания плюс текст,
 * а «Сохранить и следующий стол» оставляет форму открытой, чтобы пройти
 * зал подряд. Голосовой ввод работает через микрофон клавиатуры телефона:
 * поле обычное, без inputmode и подмен.
 *
 * Тегов может быть несколько, и они ничего не включают сами: задача
 * появляется только от флага «Требует действий». Объявление — отдельный
 * тип записи: без стола, тегов и флага.
 */
export function EntrySheet({
  role,
  userId,
  tables,
  tags,
  onCreate,
  onEdit,
  register,
}: {
  role: Role;
  userId: string;
  tables: DiningTable[];
  tags: EntryTagDef[];
  onCreate: (formData: FormData) => void;
  onEdit: (entryId: string, formData: FormData) => void;
  register: (handle: EntrySheetHandle) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<FeedEntry | null>(null);
  const [kind, setKind] = useState<EntryKind>("note");
  const [tableCode, setTableCode] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [needsAction, setNeedsAction] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [photoKey, setPhotoKey] = useState(0);

  const recentKey = `kok-recent-tags:${userId}`;
  const canAnnounce = can(role, "entry:create_announcement");
  const isAnnouncement = kind === "announcement";
  const offered = orderByRecent(
    // При правке выключенный тег, уже стоящий на записи, остаётся видимым.
    [...activeTags(tags), ...tags.filter((tag) => !tag.active && tagIds.includes(tag.id))],
    recent,
  );
  const ready = note.trim().length > 0 && (isAnnouncement || tagIds.length > 0);

  function reset(next: { kind?: EntryKind; keepSaved?: boolean } = {}) {
    setKind(next.kind ?? "note");
    setTableCode("");
    setTagIds([]);
    setNote("");
    setNeedsAction(false);
    setPinned(false);
    setPhotoKey((key) => key + 1);
    if (!next.keepSaved) setSaved(null);
  }

  useEffect(() => {
    function loadRecent() {
      try {
        const stored = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
        setRecent(Array.isArray(stored) ? stored.map(String) : []);
      } catch {
        setRecent([]);
      }
    }
    register({
      openForCreate(options) {
        setEditing(null);
        reset({ kind: options?.kind });
        loadRecent();
        dialog.current?.showModal();
      },
      openForEdit(entry) {
        setEditing(entry);
        setKind(entry.kind);
        setTableCode(entry.tableCode ?? "");
        setTagIds(entry.tagIds);
        setNote(entry.note);
        setNeedsAction(false);
        setPinned(entry.pinned);
        setSaved(null);
        loadRecent();
        dialog.current?.showModal();
      },
    });
  }, [register, recentKey]);

  function toggleTag(id: string) {
    setTagIds((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length >= MAX_TAGS_PER_ENTRY) return current;
      return [...current, id];
    });
  }

  function remember(used: string[]) {
    const next = pushRecent(recent, used);
    setRecent(next);
    try {
      localStorage.setItem(recentKey, JSON.stringify(next));
    } catch {
      // Без localStorage порядок тегов просто не запомнится.
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const next = submitter?.value === "next";
    const formData = new FormData(event.currentTarget);
    const target = editing;

    if (!isAnnouncement) remember(tagIds);

    if (target) {
      dialog.current?.close();
      onEdit(target.id, formData);
      return;
    }
    onCreate(formData);

    if (next) {
      // Форма остаётся открытой: следующий стол — без лишних касаний.
      setSaved(tableCode ? `Стол ${tableCode} записан. Выберите следующий стол.` : "Запись сохранена.");
      reset({ keepSaved: true });
      body.current?.scrollTo({ top: 0 });
      return;
    }
    // Закрываем сразу: лента уже показала запись, ждать сервер незачем.
    dialog.current?.close();
  }

  const title = editing
    ? "Исправить запись"
    : isAnnouncement
      ? "Объявление"
      : "Запись по столу";

  return (
    <dialog
      ref={dialog}
      aria-labelledby="entry-sheet-title"
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
      className="m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/50 md:m-auto md:max-h-[88dvh] md:max-w-[640px] md:rounded-2xl"
    >
      <form ref={form} onSubmit={submit} className="flex max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
          <h2 id="entry-sheet-title" className="text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-11 rounded-md px-3 text-sm text-ink-muted"
          >
            Закрыть
          </button>
        </div>

        <div ref={body} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {saved ? (
            <p role="status" className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">
              {saved}
            </p>
          ) : null}

          {canAnnounce && !editing ? (
            <div role="radiogroup" aria-label="Тип записи" className="grid grid-cols-2 gap-1 rounded-lg bg-surface-sunken p-1">
              {(
                [
                  ["note", "Запись"],
                  ["announcement", "Объявление"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={kind === value}
                  onClick={() => {
                    setKind(value);
                    if (value === "announcement") {
                      setTableCode("");
                      setTagIds([]);
                      setNeedsAction(false);
                    }
                  }}
                  className={`min-h-11 rounded-md text-sm font-medium ${
                    kind === value ? "bg-surface text-ink shadow-sm" : "text-ink-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          <input type="hidden" name="kind" value={kind} />

          {isAnnouncement ? null : (
            <fieldset className="min-w-0">
              <legend className="mb-2 flex w-full items-baseline justify-between text-sm font-medium">
                <span>Стол</span>
                <button
                  type="button"
                  onClick={() => setTableCode("")}
                  aria-pressed={tableCode === ""}
                  className={`min-h-9 rounded-md px-2 text-xs ${
                    tableCode === "" ? "text-accent-ink underline" : "text-ink-muted"
                  }`}
                >
                  Без стола
                </button>
              </legend>
              <div className="flex flex-col gap-2.5">
                {ZONE_ORDER.map((zone) => {
                  const inZone = tables.filter((table) => table.zone === zone);
                  if (inZone.length === 0) return null;
                  return (
                    <div key={zone}>
                      <p className="mb-1 text-xs text-ink-muted">{ZONE_LABELS[zone]}</p>
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(3.1rem,1fr))] gap-1.5">
                        {inZone.map((table) => {
                          const selected = tableCode === table.code;
                          return (
                            <button
                              key={table.code}
                              type="button"
                              aria-pressed={selected}
                              aria-label={`Стол ${table.code}`}
                              onClick={() => setTableCode(selected ? "" : table.code)}
                              className={`tabular min-h-11 rounded-md border text-sm font-medium transition-colors ${
                                selected
                                  ? "border-primary bg-primary text-on-primary"
                                  : "border-line bg-canvas text-ink active:bg-surface-sunken"
                              }`}
                            >
                              {table.code}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <input type="hidden" name="tableCode" value={tableCode} />
            </fieldset>
          )}

          {isAnnouncement ? null : (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-medium">
                Теги <span className="font-normal text-ink-muted">— можно несколько</span>
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {offered.map((tag) => {
                  const selected = tagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleTag(tag.id)}
                      className={`flex min-h-11 items-center rounded-full border px-3.5 text-sm transition-colors ${
                        selected
                          ? "border-primary bg-primary text-on-primary"
                          : "border-line bg-surface text-ink active:bg-surface-sunken"
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
              {tagIds.map((id) => (
                <input key={id} type="hidden" name="tagIds" value={id} />
              ))}
            </fieldset>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              {isAnnouncement ? "Текст объявления" : "Что случилось"}
            </span>
            <textarea
              name="note"
              rows={3}
              maxLength={NOTE_MAX_HINT}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={
                isAnnouncement
                  ? "Что должна знать вся смена"
                  : "Что произошло и что нужно сделать. Можно надиктовать с клавиатуры"
              }
              autoCapitalize="sentences"
              spellCheck
              className="w-full resize-y rounded-lg border border-line bg-canvas p-3 text-[15px] outline-none focus-visible:border-primary"
            />
          </label>

          {editing || isAnnouncement ? null : <PhotoField key={photoKey} />}

          {isAnnouncement ? (
            <ToggleRow
              name="pinned"
              checked={pinned}
              onChange={setPinned}
              title="Закрепить"
              hint="Останется наверху ленты в следующих сменах, пока не открепят"
            />
          ) : editing ? null : (
            <ToggleRow
              name="needsAction"
              checked={needsAction}
              onChange={setNeedsAction}
              title="Требует действий"
              hint="Появится задача и перейдёт в следующую смену"
              tone="attention"
            />
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line px-4 pt-3 pb-[calc(0.75rem+var(--safe-bottom))] sm:flex-row-reverse">
          <button
            type="submit"
            value="save"
            disabled={!ready}
            className="min-h-12 flex-1 rounded-lg bg-primary text-[15px] font-medium text-on-primary transition-colors active:bg-primary-hover disabled:opacity-40"
          >
            {ready
              ? "Сохранить"
              : !isAnnouncement && tagIds.length === 0
                ? "Выберите тег"
                : "Опишите, что случилось"}
          </button>
          {!editing && !isAnnouncement && tableCode ? (
            <button
              type="submit"
              value="next"
              disabled={!ready}
              className="min-h-12 flex-1 rounded-lg border border-primary text-[15px] font-medium text-primary transition-colors active:bg-accent-soft disabled:opacity-40"
            >
              Сохранить и следующий стол
            </button>
          ) : null}
        </div>
      </form>
    </dialog>
  );
}

function ToggleRow({
  name,
  checked,
  onChange,
  title,
  hint,
  tone,
}: {
  name: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  hint: string;
  tone?: "attention";
}) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
      <span className="min-w-0 text-sm font-medium">
        {title}
        <span className="block text-xs font-normal text-ink-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className={`size-5 shrink-0 ${
          tone === "attention" ? "accent-[var(--attention)]" : "accent-[var(--primary)]"
        }`}
      />
    </label>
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
        Фото <span className="font-normal text-ink-muted">— если нужно показать</span>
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
            className="min-h-11 rounded-md border border-line px-3 text-sm text-ink-muted"
          >
            Убрать
          </button>
        </div>
      ) : (
        <label
          htmlFor="entry-photo"
          className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line-strong text-sm text-ink-muted"
        >
          {busy ? "Сжимаем…" : "Снять или выбрать"}
        </label>
      )}
    </div>
  );
}
