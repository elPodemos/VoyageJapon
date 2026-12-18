-- Importance sur 5 étoiles (au lieu de 3).
-- Conversion des valeurs existantes, une seule fois :
--   3 (incontournable) -> 5, 2 (envie) -> 3, 1 (si on a le temps) -> 1
-- Le script peut être relancé sans risque : il ne convertit que si l'ancienne règle « 1 à 3 » est encore là.
do $$
declare
  def text;
begin
  select pg_get_constraintdef(oid) into def
  from pg_constraint
  where conrelid = 'public.activities'::regclass and conname = 'activities_priority_check';

  if def is not null and def like '%3%' and def not like '%5%' then
    alter table public.activities drop constraint activities_priority_check;
    update public.activities
      set priority = case priority when 3 then 5 when 2 then 3 else 1 end;
  end if;
end $$;

alter table public.activities alter column priority set default 3;

alter table public.activities drop constraint if exists activities_priority_check;
alter table public.activities
  add constraint activities_priority_check check (priority between 1 and 5);
