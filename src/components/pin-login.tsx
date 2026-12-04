"use client";

import { useState } from "react";

import { ROLE_LABELS } from "@/lib/auth/policy";
import { PIN_LENGTH } from "@/lib/auth/pin";
import type { StaffSummary } from "@/lib/data/types";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinLogin({ staff }: { staff: StaffSummary[] }) {
  const [selected, setSelected] = useState<StaffSummary | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function choose(person: StaffSummary) {
    setSelected(person);
    setPin("");
    setError(null);
  }

  function back() {
    setSelected(null);
    setPin("");
    setError(null);
  }

  async function submit(staffId: string, value: string) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin: value }),
      });
      const result = (await response.json()) as {
        status: "ok" | "invalid" | "locked";
        minutesLeft?: number;
      };

      if (result.status === "ok") {
        // Жёсткий переход, а не router.replace: мягкая навигация оставляет
        // экран входа вместе с введённым PIN в DOM скрытым поддеревом.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
        return;
      }

      setPin("");
      setError(
        result.status === "locked"
          ? `Вход закрыт на ${result.minutesLeft ?? 15} мин после пяти неверных попыток`
          : "Неверный PIN",
      );
    } catch {
      setPin("");
      setError("Нет связи с сервером. Попробуйте ещё раз");
    } finally {
      setPending(false);
    }
  }

  function press(digit: string) {
    if (!selected || pending || pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === PIN_LENGTH) {
      void submit(selected.id, next);
    }
  }

  function erase() {
    if (pending) return;
    setPin((value) => value.slice(0, -1));
    setError(null);
  }

  if (!selected) {
    return (
      <section aria-labelledby="choose-staff" className="w-full">
        <h2
          id="choose-staff"
          className="mb-3 text-sm font-medium text-ink-muted"
        >
          Выберите себя
        </h2>
        {staff.length === 0 ? (
          <p className="rounded-lg border border-line bg-surface p-4 text-sm text-ink-muted">
            Сотрудников пока нет. Их заводит администратор.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {staff.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => choose(person)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left transition-colors active:bg-surface-sunken"
                >
                  <span className="min-w-0 truncate font-medium">
                    {person.name}
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {ROLE_LABELS[person.role]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="enter-pin" className="w-full">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="enter-pin" className="truncate font-medium">
            {selected.name}
          </h2>
          <p className="text-xs text-ink-muted">{ROLE_LABELS[selected.role]}</p>
        </div>
        <button
          type="button"
          onClick={back}
          className="shrink-0 rounded-md px-3 py-2 text-sm text-accent-ink underline-offset-4 hover:underline"
        >
          Это не я
        </button>
      </div>

      <div
        className="mb-2 flex justify-center gap-3"
        aria-hidden="true"
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <span
            key={index}
            className={`size-3 rounded-full border ${
              index < pin.length
                ? "border-primary bg-primary"
                : "border-line-strong"
            }`}
          />
        ))}
      </div>
      <p className="sr-only" role="status">
        Введено {pin.length} из {PIN_LENGTH} цифр
      </p>

      <p
        role="alert"
        className="mb-4 min-h-10 text-center text-sm text-attention"
      >
        {error}
      </p>

      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((digit) => (
          <PinKey key={digit} onClick={() => press(digit)} disabled={pending}>
            {digit}
          </PinKey>
        ))}
        <span />
        <PinKey onClick={() => press("0")} disabled={pending}>
          0
        </PinKey>
        <PinKey
          onClick={erase}
          disabled={pending || pin.length === 0}
          label="Стереть цифру"
        >
          ←
        </PinKey>
      </div>
    </section>
  );
}

function PinKey({
  children,
  onClick,
  disabled,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="min-h-16 rounded-lg border border-line bg-surface text-xl font-medium tabular transition-colors active:bg-surface-sunken disabled:opacity-40"
    >
      {children}
    </button>
  );
}
