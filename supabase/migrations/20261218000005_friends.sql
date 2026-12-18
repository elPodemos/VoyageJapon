-- =========================================================
-- Rôle « ami » : seuls les amis (choisis par l'admin) peuvent proposer
-- des activités. Les suggestions restent à valider par l'admin.
-- (peut être relancé sans risque)
-- =========================================================

alter table public.profiles add column if not exists is_friend boolean not null default false;

-- L'utilisateur connecté est-il un ami ?
create or replace function public.is_friend()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_friend from public.profiles where id = auth.uid()), false);
$$;
grant execute on function public.is_friend() to anon, authenticated;

-- Peut proposer des activités (et utiliser la fonction resolve-link)
create or replace function public.can_suggest()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_friend();
$$;
grant execute on function public.can_suggest() to anon, authenticated;

-- Suggestions : réservées aux amis
drop policy if exists "suggestion" on public.activities;
create policy "suggestion" on public.activities for insert to authenticated
  with check (status = 'pending' and suggested_by = auth.uid() and route_position is null and public.is_friend());

-- Seul l'admin peut changer le rôle, et uniquement la colonne is_friend
drop policy if exists "admin gère les amis" on public.profiles;
create policy "admin gère les amis" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke update on public.profiles from authenticated;
grant update (is_friend) on public.profiles to authenticated;
