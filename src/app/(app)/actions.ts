"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import { createEntry } from "@/lib/entries/create";
import type { EntryFormState } from "@/lib/entries/form-state";

export async function createEntryAction(
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const user = await requireUser();

  const result = await createEntry({
    driver: data(),
    user,
    input: {
      tags: formData.getAll("tags").map(String),
      note: String(formData.get("note") ?? ""),
      tableCode: String(formData.get("tableCode") ?? "") || null,
      needsAction: formData.get("needsAction") === "on",
    },
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  // Лента не кэшируется на сервере, поэтому достаточно перезапустить
  // динамическую часть текущего маршрута.
  refresh();
  return { ok: true, error: null };
}
