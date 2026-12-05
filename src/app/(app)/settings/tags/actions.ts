"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import { addTag, changeTag } from "@/lib/entries/tag-admin";

type Result = { ok: boolean; error: string | null };

export async function addTagAction(label: string): Promise<Result> {
  const user = await requireUser();
  const result = await addTag({ driver: data(), user, input: { label } });
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
}

export async function changeTagAction(
  tagId: string,
  edit: { label?: string; active?: boolean },
): Promise<Result> {
  const user = await requireUser();
  const result = await changeTag({ driver: data(), user, input: { tagId, ...edit } });
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
}
