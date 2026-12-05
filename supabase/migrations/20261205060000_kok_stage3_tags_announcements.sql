-- Этап 3: несколько тегов на запись, объявление как тип записи,
-- отметки «Ознакомлен», роли-задел и метка изменений для живого обновления.
--
-- Данные не теряются: единственный тег записи переносится в массив,
-- «Объявление» превращается из тега в тип записи, старые теги, которых
-- нет в новом наборе, остаются в справочнике выключенными.

-- 1. Справочник тегов. Админ правит его из приложения; записи ссылаются
-- на идентификатор, поэтому переименование тега не ломает историю.
create table public.entry_tags (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (length(btrim(label)) between 1 and 40),
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.entry_tags enable row level security;

insert into public.entry_tags (label, sort) values
  ('ДР', 10),
  ('VIP', 20),
  ('Гость отеля', 30),
  ('Комплимент', 40),
  ('Жалоба', 50),
  ('Похвала', 60),
  ('Блюдо', 70),
  ('Долгая подача', 80),
  ('Стоп-лист', 90),
  ('Оборудование/температура', 100),
  ('Кальян', 110),
  ('Сервис', 120),
  ('Персонал', 130),
  ('Списание', 140),
  ('Пожелание гостя', 150);

-- Старое «Оборудование» — то же самое, что новое «Оборудование/температура».
-- Остальные теги прошлого набора, если они встречаются в записях,
-- сохраняются выключенными: в ленте видны, в форме не предлагаются.
insert into public.entry_tags (label, sort, active)
select distinct e.tag, 1000, false
from public.entries e
where e.tag not in ('Объявление', 'Оборудование')
  and not exists (select 1 from public.entry_tags t where t.label = e.tag);

-- 2. Тип записи и массив тегов.
alter table public.entries
  add column kind text not null default 'note'
    check (kind in ('note', 'announcement')),
  add column tag_ids uuid[] not null default '{}',
  add column pinned boolean not null default false,
  add column updated_at timestamptz not null default now();

update public.entries
set kind = 'announcement'
where tag = 'Объявление';

update public.entries e
set tag_ids = array[t.id]
from public.entry_tags t
where e.tag <> 'Объявление'
  and t.label = case e.tag
    when 'Оборудование' then 'Оборудование/температура'
    else e.tag
  end;

-- Страховка от потери данных: каждая обычная запись обязана получить тег.
do $$
begin
  if exists (
    select 1 from public.entries
    where kind = 'note' and cardinality(tag_ids) = 0
  ) then
    raise exception 'Перенос тегов неполный: остались записи без тега';
  end if;
end $$;

alter table public.entries drop constraint entries_announcement_check;
alter table public.entries drop constraint entries_tag_check;
drop index if exists public.entries_tag_idx;
alter table public.entries drop column tag;

-- Объявление — сообщение всей смене: без стола, без флага и без тегов.
alter table public.entries
  add constraint entries_announcement_check check (
    kind <> 'announcement'
    or (table_code is null and needs_action = false and cardinality(tag_ids) = 0)
  );

-- Обычной записи нужен хотя бы один тег; закрепить можно только объявление.
alter table public.entries
  add constraint entries_note_tags_check check (
    kind <> 'note' or cardinality(tag_ids) between 1 and 8
  ),
  add constraint entries_pinned_check check (
    pinned = false or kind = 'announcement'
  );

create index entries_tag_ids_idx on public.entries using gin (tag_ids);
create index entries_announcements_idx
  on public.entries (created_at desc)
  where kind = 'announcement' and deleted_at is null;

-- 3. «Ознакомлен» под объявлением.
create table public.announcement_reads (
  entry_id uuid not null references public.entries(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (entry_id, staff_id)
);

alter table public.announcement_reads enable row level security;

-- 4. Роли-задел. Права новых ролей пока равны правам официанта.
alter table public.staff drop constraint staff_role_check;
alter table public.staff
  add constraint staff_role_check check (
    role in ('waiter', 'bartender', 'cook', 'host', 'manager', 'admin')
  );

-- 5. Метка изменений для живого обновления.
-- Клиенты раз в 20 секунд спрашивают у сервера одну строку и
-- перезагружают данные, только если она изменилась.
alter table public.tasks
  add column updated_at timestamptz not null default now();
alter table public.shifts
  add column updated_at timestamptz not null default now();

create or replace function public.kok_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger entries_touch before update on public.entries
  for each row execute function public.kok_touch_updated_at();
create trigger tasks_touch before update on public.tasks
  for each row execute function public.kok_touch_updated_at();
create trigger shifts_touch before update on public.shifts
  for each row execute function public.kok_touch_updated_at();
create trigger entry_tags_touch before update on public.entry_tags
  for each row execute function public.kok_touch_updated_at();

create or replace function public.kok_change_stamp()
returns text
language sql
stable
set search_path = ''
as $$
  select concat_ws('|',
    (select count(*) || ':' || coalesce(max(updated_at)::text, '-') from public.entries),
    (select count(*) || ':' || coalesce(max(updated_at)::text, '-') from public.tasks),
    (select count(*) || ':' || coalesce(max(updated_at)::text, '-') from public.shifts),
    (select count(*) || ':' || coalesce(max(read_at)::text, '-') from public.announcement_reads),
    (select count(*) || ':' || coalesce(max(updated_at)::text, '-') from public.entry_tags)
  );
$$;

-- Функцию вызывает только сервер с сервисным ключом.
revoke execute on function public.kok_change_stamp() from public, anon, authenticated;
revoke execute on function public.kok_touch_updated_at() from public, anon, authenticated;
