"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import { createEntry } from "@/lib/entries/create";
import type { EntryFormState } from "@/lib/entries/form-state";
import { deleteEntry, editEntry } from "@/lib/entries/modify";
import { setShiftCounts } from "@/lib/shifts/counts";

function fields(formData: FormData) {
  return {
    tag: String(formData.get("tag") ?? ""),
    note: String(formData.get("note") ?? ""),
    tableCode: String(formData.get("tableCode") ?? "") || null,
    needsAction: formData.get("needsAction") === "on",
  };
}

export async function createEntryAction(
  formData: FormData,
): Promise<EntryFormState> {
  const user = await requireUser();

  // Файл сжат на клиенте до ~800 px, поэтому читаем его целиком в память.
  const file = formData.get("photo");
  const photo =
    file instanceof File && file.size > 0
      ? { bytes: await file.arrayBuffer(), contentType: file.type }
      : null;

  const result = await createEntry({
    driver: data(),
    user,
    photo,
    input: fields(formData),
  });

  if (!result.ok) return { ok: false, error: result.error };

  // Лента не кэшируется на сервере, поэтому достаточно перезапустить
  // динамическую часть текущего маршрута.
  refresh();
  return { ok: true, error: null };
}

export async function editEntryAction(
  entryId: string,
  formData: FormData,
): Promise<EntryFormState> {
  const user = await requireUser();

  const result = await editEntry({
    driver: data(),
    user,
    entryId,
    input: fields(formData),
  });

  if (!result.ok) return { ok: false, error: result.error };

  refresh();
  return { ok: true, error: null };
}

export async function deleteEntryAction(
  entryId: string,
): Promise<EntryFormState> {
  const user = await requireUser();

  const result = await deleteEntry({
    driver: data(),
    user,
    input: { entryId },
  });

  if (!result.ok) return { ok: false, error: result.error };

  refresh();
  return { ok: true, error: null };
}

export async function setShiftCountsAction(
  shiftId: string,
  booked: string,
  walkins: string,
): Promise<{ ok: boolean; error: string | null }> {
  const user = await requireUser();

  const result = await setShiftCounts({
    driver: data(),
    user,
    input: { shiftId, booked, walkins },
  });

  if (!result.ok) return { ok: false, error: result.error };

  refresh();
  return { ok: true, error: null };
}
