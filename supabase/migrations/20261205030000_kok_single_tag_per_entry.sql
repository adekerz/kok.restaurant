-- Один тег на запись.
--
-- Массив ломал фильтры, счётчики и будущий отчёт: одна запись попадала
-- в несколько групп сразу. Переходим на скалярное поле.

alter table public.entries add column if not exists tag text;

-- Правило свёртки: первый тег, кроме «Объявления»; «Объявление» —
-- только если других нет.
update public.entries
set tag = coalesce(
  (select t from unnest(tags) as t where t <> 'Объявление' limit 1),
  tags[1],
  'Сервис'
)
where tag is null;

alter table public.entries alter column tag set not null;

alter table public.entries
  add constraint entries_tag_check check (tag in (
    'Гости', 'Блюдо', 'Оборудование', 'Сервис', 'Стоп-лист',
    'Комплимент', 'Персонал', 'Списание', 'Объявление'
  ));

alter table public.entries drop column tags;

create index if not exists entries_tag_idx on public.entries (shift_id, tag);
