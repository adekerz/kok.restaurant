-- Применена до появления репозитория; выгружена из supabase_migrations
-- для полноты истории.

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null check (role in ('waiter','manager','admin')),
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.dining_tables (
  code text primary key,
  zone text not null check (zone in ('restaurant','breakfast','lounge','vip','bar')),
  sort int not null
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  shift_date date not null unique,
  booked int,
  walkins int,
  manager_id uuid references public.staff(id),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts(id) on delete cascade,
  table_code text not null references public.dining_tables(code),
  author_id uuid not null references public.staff(id),
  mood text not null check (mood in ('ok','bad')),
  tags text[] not null default '{}',
  category text,
  dish text,
  note text,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  note text,
  source_entry_id uuid references public.entries(id) on delete set null,
  created_by uuid references public.staff(id),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.compliments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries(id) on delete cascade,
  what text not null,
  reason text,
  status text not null default 'requested' check (status in ('requested','approved','declined')),
  requested_by uuid not null references public.staff(id),
  decided_by uuid references public.staff(id),
  created_at timestamptz not null default now()
);

create index on public.entries (shift_id, created_at);
create index on public.tasks (status);

alter table public.staff enable row level security;
alter table public.dining_tables enable row level security;
alter table public.shifts enable row level security;
alter table public.entries enable row level security;
alter table public.tasks enable row level security;
alter table public.compliments enable row level security;

insert into public.dining_tables (code, zone, sort)
select n::text, case when n <= 105 or n = 121 then 'breakfast' else 'restaurant' end, n from generate_series(101,121) n
union all select n::text, 'lounge', n from generate_series(201,206) n
union all select 'VIP 1','vip',301
union all select 'VIP 2','vip',302
union all select 'Бар','bar',400;
