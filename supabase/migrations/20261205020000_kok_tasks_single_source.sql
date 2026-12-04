-- Статус «требует действий» должен браться из задачи, а не из флага записи.
--
-- Расхождение возникало по двум причинам: записи, созданные до появления
-- задач, задачи не получили вовсе, а закрытие задачи не трогало флаг записи.
-- Поэтому лента считала по entries.needs_action, а вкладка — по tasks.

-- Кто закрыл задачу: нужно для подписи «Решено · имя» в ленте.
alter table public.tasks
  add column if not exists closed_by uuid references public.staff(id);

-- Обратное заполнение: у каждой помеченной записи должна быть задача.
insert into public.tasks (title, category, note, source_entry_id, created_by, created_at)
select
  left(split_part(coalesce(e.note, ''), E'\n', 1), 90),
  coalesce(e.tags[1], 'Сервис'),
  case when e.table_code is null then null else 'Стол ' || e.table_code end,
  e.id,
  e.author_id,
  e.created_at
from public.entries e
where e.needs_action
  and not exists (select 1 from public.tasks t where t.source_entry_id = e.id);

-- Одна запись — не больше одной задачи: иначе счётчики снова разъедутся.
create unique index if not exists tasks_source_entry_unique
  on public.tasks (source_entry_id)
  where source_entry_id is not null;

create index if not exists tasks_open_idx
  on public.tasks (status)
  where status <> 'done';
