"use client";

import { useOptimistic, useState, useTransition } from "react";

import {
  acknowledgeAction,
  createEntryAction,
  deleteEntryAction,
  editEntryAction,
  pinAnnouncementAction,
} from "@/app/(app)/actions";
import type { FeedEntry } from "@/lib/data/types";

type Patch =
  | { kind: "add"; entry: FeedEntry }
  | { kind: "edit"; id: string; entry: Partial<FeedEntry> }
  | { kind: "remove"; id: string };

export type EntryActions = ReturnType<typeof useEntryActions>;

/**
 * Изменения ленты без ожидания сервера.
 *
 * Карточка появляется, правится или исчезает сразу; когда сервер ответит,
 * useOptimistic заменит наложенное значение настоящими данными, а при
 * отказе — откатит и покажет ошибку.
 */
export function useEntryActions(
  entries: FeedEntry[],
  user: { id: string; name: string },
  shiftDate: string,
) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, apply] = useOptimistic(
    entries,
    (state: FeedEntry[], patch: Patch) => {
      if (patch.kind === "add") return [patch.entry, ...state];
      if (patch.kind === "remove") return state.filter((entry) => entry.id !== patch.id);
      return state.map((entry) =>
        entry.id === patch.id ? { ...entry, ...patch.entry } : entry,
      );
    },
  );

  function run(patch: Patch | null, action: () => Promise<{ ok: boolean; error: string | null }>) {
    startTransition(async () => {
      if (patch) apply(patch);
      const result = await action();
      setError(result.ok ? null : result.error);
    });
  }

  return {
    entries: optimistic,
    error,
    dismissError: () => setError(null),
    create(formData: FormData) {
      run({ kind: "add", entry: previewEntry(formData, user, shiftDate) }, () =>
        createEntryAction(formData),
      );
    },
    edit(entryId: string, formData: FormData) {
      run(
        {
          kind: "edit",
          id: entryId,
          entry: {
            tagIds: formData.getAll("tagIds").map(String),
            note: String(formData.get("note") ?? ""),
            tableCode: String(formData.get("tableCode") ?? "") || null,
            editedAt: new Date().toISOString(),
          },
        },
        () => editEntryAction(entryId, formData),
      );
    },
    remove(entry: FeedEntry) {
      run({ kind: "remove", id: entry.id }, () => deleteEntryAction(entry.id));
    },
    pin(entry: FeedEntry, pinned: boolean) {
      run({ kind: "edit", id: entry.id, entry: { pinned } }, () =>
        pinAnnouncementAction(entry.id, pinned),
      );
    },
    acknowledge(entry: FeedEntry) {
      run(
        {
          kind: "edit",
          id: entry.id,
          entry: {
            reads: [...entry.reads, { staffId: user.id, readAt: new Date().toISOString() }],
          },
        },
        () => acknowledgeAction(entry.id),
      );
    },
  };
}

/** Как запись будет выглядеть в ленте, пока сервер её подтверждает. */
function previewEntry(
  formData: FormData,
  user: { id: string; name: string },
  shiftDate: string,
): FeedEntry {
  const photo = formData.get("photo");
  const announcement = formData.get("kind") === "announcement";
  return {
    id: `preview-${Date.now()}`,
    kind: announcement ? "announcement" : "note",
    shiftDate,
    createdAt: new Date().toISOString(),
    editedAt: null,
    tagIds: formData.getAll("tagIds").map(String),
    note: String(formData.get("note") ?? ""),
    tableCode: String(formData.get("tableCode") ?? "") || null,
    authorId: user.id,
    authorName: user.name,
    // Пока фото летит на сервер, показываем выбранный файл из памяти.
    photoUrl: photo instanceof File && photo.size > 0 ? URL.createObjectURL(photo) : null,
    pinned: formData.get("pinned") === "on",
    reads: [],
    task:
      formData.get("needsAction") === "on"
        ? { id: "preview-task", status: "open", closedByName: null }
        : null,
  };
}
