"use client";

import { useState, useTransition } from "react";

import {
  resetPinAction,
  setActiveAction,
  setRoleAction,
} from "@/app/(app)/staff/actions";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/auth/policy";
import type { StaffRecord } from "@/lib/data/types";

/**
 * Управление сотрудниками.
 *
 * Отключение действует сразу, в том числе на открытую сессию: токен
 * сверяется с базой на каждом запросе.
 */
export function StaffAdmin({
  staff,
  currentUserId,
}: {
  staff: StaffRecord[];
  currentUserId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(what: string, action: () => Promise<{ ok: boolean; error: string | null }>) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        setDone(what);
      } else {
        setDone(null);
        setError(result.error);
      }
    });
  }

  return (
    <section className="flex flex-col gap-2">
      {error ? (
        <p role="alert" className="text-sm text-attention">
          {error}
        </p>
      ) : null}
      {done ? (
        <p role="status" className="text-sm text-ink-muted">
          {done}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {staff.map((person) => (
          <li key={person.id}>
            <StaffRow
              person={person}
              isSelf={person.id === currentUserId}
              onRun={run}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function StaffRow({
  person,
  isSelf,
  onRun,
}: {
  person: StaffRecord;
  isSelf: boolean;
  onRun: (
    what: string,
    action: () => Promise<{ ok: boolean; error: string | null }>,
  ) => void;
}) {
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  return (
    <article
      className={`rounded-lg border border-line bg-surface p-3 ${
        person.active ? "" : "opacity-60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{person.name}</p>
          <p className="text-xs text-ink-muted">
            {ROLE_LABELS[person.role]}
            {person.active ? "" : " · отключён"}
            {person.lockedUntil && person.lockedUntil > new Date()
              ? " · вход заблокирован"
              : ""}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`role-${person.id}`}>
          Роль {person.name}
        </label>
        <select
          id={`role-${person.id}`}
          value={person.role}
          disabled={isSelf}
          onChange={(event) =>
            onRun(
              `${person.name}: роль изменена`,
              () => setRoleAction(person.id, event.target.value as Role),
            )
          }
          className="min-h-10 rounded-md border border-line bg-canvas px-2 text-sm disabled:opacity-50"
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setShowPin((value) => !value)}
          className="min-h-10 rounded-md border border-line px-3 text-sm"
        >
          Сбросить PIN
        </button>

        <button
          type="button"
          disabled={isSelf}
          onClick={() =>
            onRun(
              `${person.name}: ${person.active ? "отключён" : "включён"}`,
              () => setActiveAction(person.id, !person.active),
            )
          }
          className="ml-auto min-h-10 rounded-md border border-line px-3 text-sm text-ink-muted disabled:opacity-50"
        >
          {person.active ? "Отключить" : "Включить"}
        </button>
      </div>

      {showPin ? (
        <div className="mt-2 flex gap-2">
          <label className="sr-only" htmlFor={`pin-${person.id}`}>
            Новый PIN для {person.name}
          </label>
          <input
            id={`pin-${person.id}`}
            value={pin}
            onChange={(event) =>
              setPin(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))
            }
            inputMode="numeric"
            placeholder="6 цифр"
            className="min-h-10 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-sm tabular"
          />
          <button
            type="button"
            disabled={pin.length !== 6}
            onClick={() =>
              onRun(`${person.name}: новый PIN выдан`, async () => {
                const result = await resetPinAction(person.id, pin);
                if (result.ok) {
                  setPin("");
                  setShowPin(false);
                }
                return result;
              })
            }
            className="min-h-10 shrink-0 rounded-md bg-primary px-3 text-sm font-medium text-on-primary disabled:opacity-40"
          >
            Выдать
          </button>
        </div>
      ) : null}
    </article>
  );
}
