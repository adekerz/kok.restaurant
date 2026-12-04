import type { Shift } from "@/lib/data/types";
import { entriesWord } from "@/lib/plural";
import { formatShiftDate } from "@/lib/shift";

export function ShiftHeader({
  shift,
  total,
}: {
  shift: Shift;
  total: number;
}) {
  return (
    <section className="rounded-lg border border-line bg-surface-sunken p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h1 className="text-base font-semibold first-letter:uppercase">
          {formatShiftDate(shift.shiftDate)}
        </h1>
        <span className="shrink-0 text-xs text-ink-muted tabular">
          {total} {entriesWord(total)}
        </span>
      </div>
      <dl className="mt-2 flex gap-5 text-sm">
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">По броням</dt>
          <dd className="font-medium tabular">{shift.booked ?? "—"}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-muted">Без брони</dt>
          <dd className="font-medium tabular">{shift.walkins ?? "—"}</dd>
        </div>
      </dl>
    </section>
  );
}
