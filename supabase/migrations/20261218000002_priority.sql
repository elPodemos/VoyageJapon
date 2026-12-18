-- Importance d'une activité : 3 = incontournable, 2 = envie, 1 = si on a le temps
alter table public.activities
  add column if not exists priority smallint not null default 2
  check (priority between 1 and 3);
