"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import { data } from "@/lib/data";
import type { StaffFormState } from "@/lib/staff/form-state";
import { createStaffMember } from "@/lib/staff/create";

export async function createStaffAction(
  _previous: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const user = await requireUser();

  const result = await createStaffMember({
    driver: data(),
    user,
    input: {
      name: String(formData.get("name") ?? ""),
      role: String(formData.get("role") ?? ""),
      pin: String(formData.get("pin") ?? ""),
    },
  });

  if (!result.ok) {
    return { ok: false, error: result.error, created: null };
  }

  refresh();
  return { ok: true, error: null, created: result.staff.name };
}
