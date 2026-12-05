"use client";

import { useRef, useState } from "react";

import type { EntryTagDef, FeedEntry, Shift, Task } from "@/lib/data/types";
import { buildShiftReport } from "@/lib/shifts/report";

/**
 * Отчёт смены для рабочей группы.
 *
 * Текст собирается на клиенте из уже загруженных данных — ждать сервер
 * незачем. Если буфер обмена недоступен (старый браузер, страница без
 * https, отказ в доступе), показываем текст выделенным: скопировать
 * руками всегда можно.
 */
export function ReportButton({
  shift,
  entries,
  tasks,
  tags,
}: {
  shift: Shift;
  entries: FeedEntry[];
  tasks: Task[];
  tags: EntryTagDef[];
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    const report = buildShiftReport({ shift, entries, tasks, tags });

    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setFallback(null);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFallback(report);
      // Текст уже на экране: выделяем, чтобы осталось одно нажатие.
      window.setTimeout(() => {
        area.current?.focus();
        area.current?.select();
      }, 0);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={copy}
        className="min-h-11 w-full rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-sunken active:bg-surface-sunken"
      >
        {copied ? "Отчёт скопирован" : "Скопировать отчёт смены"}
      </button>

      {fallback ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-ink-muted">
            Браузер не дал доступ к буферу. Текст выделен — скопируйте вручную.
          </p>
          <textarea
            ref={area}
            readOnly
            value={fallback}
            rows={10}
            className="w-full rounded-lg border border-line bg-canvas p-3 font-mono text-xs"
          />
        </div>
      ) : null}
    </div>
  );
}
