-- Объявление — сообщение всей смене, а не происшествие за столом:
-- ни стола, ни флага «требует действий» у него быть не может.

update public.entries
set table_code = null, needs_action = false
where tag = 'Объявление' and (table_code is not null or needs_action);

alter table public.entries
  add constraint entries_announcement_check check (
    tag <> 'Объявление'
    or (table_code is null and needs_action = false)
  );
