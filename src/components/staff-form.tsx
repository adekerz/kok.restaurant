"use client";

import { useActionState, useEffect, useRef } from "react";

import { createStaffAction } from "@/app/(app)/admin/staff/actions";
import { ROLES, ROLE_LABELS } from "@/lib/auth/policy";
import { initialStaffFormState } from "@/lib/staff/form-state";

export function StaffForm() {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    createStaffAction,
    initialStaffFormState,
  );

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form
      ref={form}
      action={action}
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4"
    >
      <h2 className="text-base font-semibold">Новый сотрудник</h2>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Имя</span>
        <input
          name="name"
          required
          maxLength={80}
          autoComplete="off"
          className="min-h-12 rounded-lg border border-line bg-canvas px-3 text-[15px] outline-none focus-visible:border-accent-ink"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Роль</span>
        <select
          name="role"
          defaultValue="waiter"
          className="min-h-12 rounded-lg border border-line bg-canvas px-3 text-[15px]"
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">PIN — шесть цифр</span>
        <input
          name="pin"
          required
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="off"
          className="min-h-12 rounded-lg border border-line bg-canvas px-3 text-[15px] tabular outline-none focus-visible:border-accent-ink"
        />
        <span className="text-xs text-ink-muted">
          Сообщите его сотруднику лично: восстановить PIN нельзя, только выдать
          новый.
        </span>
      </label>

      {state.error ? (
        <p role="alert" className="text-sm text-attention">
          {state.error}
        </p>
      ) : null}
      {state.created ? (
        <p role="status" className="text-sm text-accent-ink">
          {state.created} добавлен
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="min-h-13 rounded-lg bg-primary text-base font-medium text-on-primary transition-opacity active:opacity-85 disabled:opacity-50"
      >
        {pending ? "Сохраняем…" : "Добавить"}
      </button>
    </form>
  );
}
