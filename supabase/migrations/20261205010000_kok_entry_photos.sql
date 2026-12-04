-- Фото к записи логбука.

-- Храним путь в хранилище, а не ссылку: бакет закрытый, ссылки подписываются
-- на время показа. На снимок зала может попасть гость, поэтому публичным
-- бакет делать нельзя.
alter table public.entries
  add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'entry-photos',
  'entry-photos',
  false,
  2 * 1024 * 1024,
  array['image/jpeg', 'image/webp']
)
on conflict (id) do nothing;
