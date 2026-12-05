"use client";

import { useCallback, useRef } from "react";

import { Icon } from "@/components/icons";
import { EntryCard } from "@/components/logbook/entry-card";
import { EntrySheet, type EntrySheetHandle } from "@/components/logbook/entry-sheet";
import { useEntryActions } from "@/components/logbook/use-entry-actions";
import { can, type Role } from "@/lib/auth/policy";
import type { DiningTable, EntryTagDef, FeedEntry, StaffSummary } from "@/lib/data/types";
import { canEditEntry } from "@/lib/entries/modify";
import { isUnread } from "@/lib/shifts/handover";

/**
 * Объявления: закреплённые сверху, затем по свежести. Каждый отмечает
 * «Ознакомлен», менеджер видит, кто прочитал, а кто нет, и закрепляет.
 */
export function Announcements({
  entries,
  staff,
  tags,
  tables,
  shiftDate,
  user,
}: {
  entries: FeedEntry[];
  staff: StaffSummary[];
  tags: EntryTagDef[];
  tables: DiningTable[];
  shiftDate: string;
  user: { id: string; name: string; role: Role };
}) {
  const sheet = useRef<EntrySheetHandle | null>(null);
  const register = useCallback((handle: EntrySheetHandle) => {
    sheet.current = handle;
  }, []);
  const actions = useEntryActions(entries, user, shiftDate);
  const canCreate = can(user.role, "entry:create_announcement");
  const sorted = [...actions.entries].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt),
  );
  const unread = sorted.filter((entry) => isUnread(entry, user.id)).length;
  const now = new Date();

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold md:text-2xl">Объявления</h1>
          <p className="text-sm text-ink-muted">
            {unread > 0
              ? `Не прочитано: ${unread}. Нажмите «Ознакомлен» под каждым.`
              : "Всё прочитано. Закреплённые остаются наверху, пока их не открепят."}
          </p>
        </div>
        {canCreate ? (
          <button
            type="button"
            onClick={() => sheet.current?.openForCreate({ kind: "announcement" })}
            className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            <Icon name="plus" className="size-4" />
            Объявление
          </button>
        ) : null}
      </header>

      {actions.error ? (
        <p role="alert" className="rounded-lg bg-attention-soft px-3 py-2 text-sm text-attention">
          {actions.error}
        </p>
      ) : null}

      {sorted.length === 0 ? (
        <div className="relative overflow-hidden rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
          <div aria-hidden="true" className="kok-pattern kok-pattern-arcs absolute inset-0 opacity-20" />
          <p className="relative text-sm text-ink-muted">
            Объявлений пока нет. Здесь появится то, что руководство просит прочитать всю смену.
          </p>
        </div>
      ) : (
        <ol className="grid grid-cols-1 max-w-3xl gap-3">
          {sorted.map((entry) => (
            <li key={entry.id}>
              <EntryCard
                entry={entry}
                tags={tags}
                viewerId={user.id}
                showShift
                staff={staff}
                canEdit={canEditEntry(user, { ...entry, deletedAt: null }, now)}
                canDelete={can(user.role, "entry:delete_any")}
                canManage={can(user.role, "announcement:manage")}
                onEdit={(value) => sheet.current?.openForEdit(value)}
                onDelete={actions.remove}
                onPin={actions.pin}
                onAcknowledge={actions.acknowledge}
              />
            </li>
          ))}
        </ol>
      )}

      {canCreate ? (
        <EntrySheet
          role={user.role}
          userId={user.id}
          tables={tables}
          tags={tags}
          onCreate={actions.create}
          onEdit={actions.edit}
          register={register}
        />
      ) : null}
    </main>
  );
}
