-- Правка и мягкое удаление записи.
--
-- Записи не удаляются физически: логбук — журнал смены, и след о том,
-- что запись была и кто её убрал, важнее чистоты таблицы.

alter table public.entries
  add column if not exists edited_at  timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.staff(id);

alter table public.entries
  add constraint entries_deleted_pair_check check (
    (deleted_at is null) = (deleted_by is null)
  );

-- Лента читает только живые записи.
create index if not exists entries_alive_idx
  on public.entries (shift_id, created_at desc)
  where deleted_at is null;
