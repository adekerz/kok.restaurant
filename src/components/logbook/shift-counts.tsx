"use client";

import { useState, useTransition } from "react";

import { setShiftCountsAction } from "@/app/(app)/actions";
import type { Shift } from "@/lib/data/types";

/** «По броням» и «без брони»: менеджер вводит, остальные видят. */
export function ShiftCounts({ shift, canEdit }: { shift: Shift; canEdit: boolean }) {
  return canEdit ? (
    <Counts key={shift.id} shift={shift} />
  ) : (
    <dl className="flex gap-5 text-sm">
      <ReadOnlyCount label="По броням" value={shift.booked} />
      <ReadOnlyCount label="Без брони" value={shift.walkins} />
    </dl>
  );
}

function ReadOnlyCount({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium tabular">{value ?? "—"}</dd>
    </div>
  );
}

/**
 * Счётчики смены для менеджера.
 *
 * Поля ввода, а не текст: раньше «По броням —» читалось как подпись, и было
 * непонятно, куда вводить цифры. Сохранение идёт по уходу из поля —
 * отдельная кнопка на телефоне только мешает.
 */
function Counts({ shift }: { shift: Shift }) {
  const [booked, setBooked] = useState(shift.booked?.toString() ?? "");
  const [walkins, setWalkins] = useState(shift.walkins?.toString() ?? "");
  // Другой менеджер мог поменять цифры — живое обновление принесёт новые
  // значения. Подхватываем их во время рендера, не пересоздавая поля:
  // иначе пропадало бы «Сохранено» после своего же сохранения.
  const [seen, setSeen] = useState({ booked: shift.booked, walkins: shift.walkins });
  if (seen.booked !== shift.booked || seen.walkins !== shift.walkins) {
    setSeen({ booked: shift.booked, walkins: shift.walkins });
    setBooked(shift.booked?.toString() ?? "");
    setWalkins(shift.walkins?.toString() ?? "");
  }
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [, startTransition] = useTransition();

  function save(nextBooked: string, nextWalkins: string) {
    const unchanged =
      nextBooked === (shift.booked?.toString() ?? "") &&
      nextWalkins === (shift.walkins?.toString() ?? "");
    if (unchanged) return;

    startTransition(async () => {
      const result = await setShiftCountsAction(
        shift.id,
        nextBooked,
        nextWalkins,
      );
      if (result.ok) {
        setError(null);
        setSaved(true);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <div className="flex gap-3">
        <CountField
          label="По броням"
          value={booked}
          onChange={setBooked}
          onCommit={() => save(booked, walkins)}
        />
        <CountField
          label="Без брони"
          value={walkins}
          onChange={setWalkins}
          onCommit={() => save(booked, walkins)}
        />
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-attention">
          {error}
        </p>
      ) : saved ? (
        <p role="status" className="mt-1.5 text-xs text-ink-muted">
          Сохранено
        </p>
      ) : null}
    </div>
  );
}

function CountField({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-xs text-ink-muted">{label}</span>
      <input
        value={value}
        onChange={(event) =>
          onChange(event.target.value.replace(/[^0-9]/g, "").slice(0, 3))
        }
        onBlur={onCommit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        inputMode="numeric"
        placeholder="—"
        className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-[15px] font-medium tabular outline-none focus-visible:border-primary"
      />
    </label>
  );
}
