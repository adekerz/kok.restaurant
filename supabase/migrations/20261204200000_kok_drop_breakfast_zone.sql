-- Зоны «Завтраки» нет: столы 101–121 целиком относятся к залу.

update public.dining_tables set zone = 'restaurant' where zone = 'breakfast';

alter table public.dining_tables drop constraint dining_tables_zone_check;

alter table public.dining_tables
  add constraint dining_tables_zone_check
  check (zone = any (array['restaurant', 'lounge', 'vip', 'bar']));
