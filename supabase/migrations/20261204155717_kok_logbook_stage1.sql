-- Этап 1: флаг «требует действий», блокировка входа, индексы ленты.

-- Блокировка после пяти неверных попыток PIN.
-- Счётчик живёт в БД: на Vercel инстансы не разделяют память.
alter table public.staff
  add column if not exists failed_attempts integer not null default 0,
  add column if not exists locked_until    timestamptz;

-- Признак «требует действий»: из таких записей вырастают задачи.
alter table public.entries
  add column if not exists needs_action boolean not null default false;

-- Записи с тегами «Объявление», «Персонал», «Стоп-лист» к столу не привязаны.
alter table public.entries alter column table_code drop not null;

-- mood не используется этапом 1; столбец не удаляем, но перестаём требовать.
alter table public.entries alter column mood drop not null;

create index if not exists entries_shift_created_idx
  on public.entries (shift_id, created_at desc);

create index if not exists entries_needs_action_idx
  on public.entries (shift_id) where needs_action;
