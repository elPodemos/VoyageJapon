-- =========================================================
-- Villes, profils, votes, suggestions et commentaires
-- (peut être relancé sans risque)
-- =========================================================

-- ---------- Ville ----------
alter table public.activities add column if not exists city text;

-- ---------- Suggestions ----------
alter table public.activities add column if not exists status text not null default 'approved';
alter table public.activities drop constraint if exists activities_status_check;
alter table public.activities add constraint activities_status_check check (status in ('approved', 'pending'));
alter table public.activities add column if not exists suggested_by uuid references auth.users(id) on delete set null;

-- ---------- Profils publics (nom + photo, jamais l'email) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Voyageur',
  avatar_url text,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profils publics" on public.profiles;
create policy "profils publics" on public.profiles for select to anon, authenticated using (true);

-- Créé / mis à jour automatiquement à chaque connexion Google
create or replace function public.sync_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', 'Voyageur'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do update
    set name = excluded.name, avatar_url = excluded.avatar_url, updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_profile on auth.users;
create trigger on_auth_user_profile
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sync_profile();

-- Profils des comptes déjà existants
insert into public.profiles (id, name, avatar_url)
select id,
       coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', 'Voyageur'),
       coalesce(raw_user_meta_data ->> 'avatar_url', raw_user_meta_data ->> 'picture')
from auth.users
on conflict (id) do nothing;

-- ---------- Activités : lecture et suggestions ----------
drop policy if exists "lecture publique" on public.activities;
drop policy if exists "lecture" on public.activities;
create policy "lecture" on public.activities for select to anon, authenticated
  using (status = 'approved' or public.is_admin() or suggested_by = auth.uid());

drop policy if exists "suggestion" on public.activities;
create policy "suggestion" on public.activities for insert to authenticated
  with check (status = 'pending' and suggested_by = auth.uid() and route_position is null);

drop policy if exists "retirer sa suggestion" on public.activities;
create policy "retirer sa suggestion" on public.activities for delete to authenticated
  using (status = 'pending' and suggested_by = auth.uid());

-- ---------- Votes ----------
create table if not exists public.activity_votes (
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);
alter table public.activity_votes enable row level security;
drop policy if exists "votes publics" on public.activity_votes;
drop policy if exists "voter" on public.activity_votes;
drop policy if exists "retirer son vote" on public.activity_votes;
create policy "votes publics" on public.activity_votes for select to anon, authenticated using (true);
create policy "voter" on public.activity_votes for insert to authenticated with check (user_id = auth.uid());
create policy "retirer son vote" on public.activity_votes for delete to authenticated using (user_id = auth.uid());

-- ---------- Commentaires ----------
create table if not exists public.activity_comments (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists activity_comments_activity_idx on public.activity_comments (activity_id, created_at);
alter table public.activity_comments enable row level security;
drop policy if exists "commentaires publics" on public.activity_comments;
drop policy if exists "commenter" on public.activity_comments;
drop policy if exists "supprimer commentaire" on public.activity_comments;
create policy "commentaires publics" on public.activity_comments for select to anon, authenticated using (true);
create policy "commenter" on public.activity_comments for insert to authenticated with check (user_id = auth.uid());
create policy "supprimer commentaire" on public.activity_comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------- Droits d'accès de l'API ----------
grant select on public.profiles, public.activity_votes, public.activity_comments to anon, authenticated;
grant insert, delete on public.activity_votes, public.activity_comments to authenticated;
