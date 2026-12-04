"use server";

import { refresh } from "next/cache";

import { requireUser } from "@/lib/auth/guard";
import type { Role } from "@/lib/auth/policy";
import { data } from "@/lib/data";
import { createStaffMember } from "@/lib/staff/create";
import type { StaffFormState } from "@/lib/staff/form-state";
import { resetStaffPin, setStaffActive, setStaffRole } from "@/lib/staff/manage";

export type ManageState = { ok: boolean; error: string | null };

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

export async function resetPinAction(
  staffId: string,
  pin: string,
): Promise<ManageState> {
  const user = await requireUser();
  const result = await resetStaffPin({
    driver: data(),
    user,
    input: { staffId, pin },
  });
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
}

export async function setActiveAction(
  staffId: string,
  active: boolean,
): Promise<ManageState> {
  const user = await requireUser();
  const result = await setStaffActive({
    driver: data(),
    user,
    input: { staffId, active },
  });
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
}

export async function setRoleAction(
  staffId: string,
  role: Role,
): Promise<ManageState> {
  const user = await requireUser();
  const result = await setStaffRole({
    driver: data(),
    user,
    input: { staffId, role },
  });
  if (!result.ok) return { ok: false, error: result.error };
  refresh();
  return { ok: true, error: null };
}
