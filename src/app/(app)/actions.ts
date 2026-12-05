"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import { createEntry } from "@/lib/entries/create";
import type { EntryFormState } from "@/lib/entries/form-state";
import { acknowledge, deleteEntry, editEntry, pinAnnouncement } from "@/lib/entries/modify";
import { setShiftCounts } from "@/lib/shifts/counts";

function fields(formData: FormData) {
  return {
    kind: formData.get("kind") === "announcement" ? "announcement" : "note",
    tagIds: formData.getAll("tagIds").map(String).filter(Boolean),
    note: String(formData.get("note") ?? ""),
    tableCode: String(formData.get("tableCode") ?? "") || null,
    needsAction: formData.get("needsAction") === "on",
    pinned: formData.get("pinned") === "on",
  };
}

type Result = { ok: true } | { ok: false; error: string };

/** Ответ формы: лента не кэшируется, достаточно перезапустить маршрут. */
function done(result: Result): EntryFormState {
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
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

  return done(
    await createEntry({ driver: data(), user, photo, input: fields(formData) }),
  );
}

export async function editEntryAction(
  entryId: string,
  formData: FormData,
): Promise<EntryFormState> {
  const user = await requireUser();
  return done(
    await editEntry({ driver: data(), user, entryId, input: fields(formData) }),
  );
}

export async function deleteEntryAction(
  entryId: string,
): Promise<EntryFormState> {
  const user = await requireUser();
  return done(await deleteEntry({ driver: data(), user, input: { entryId } }));
}

export async function pinAnnouncementAction(
  entryId: string,
  pinned: boolean,
): Promise<EntryFormState> {
  const user = await requireUser();
  return done(
    await pinAnnouncement({ driver: data(), user, input: { entryId, pinned } }),
  );
}

export async function acknowledgeAction(
  entryId: string,
): Promise<EntryFormState> {
  const user = await requireUser();
  return done(await acknowledge({ driver: data(), user, input: { entryId } }));
}

export async function setShiftCountsAction(
  shiftId: string,
  booked: string,
  walkins: string,
): Promise<{ ok: boolean; error: string | null }> {
  const user = await requireUser();
  return done(
    await setShiftCounts({
      driver: data(),
      user,
      input: { shiftId, booked, walkins },
    }),
  );
}
