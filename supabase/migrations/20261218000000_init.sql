-- =========================================================
-- Voyage Japon : schéma initial
-- Lecture publique, écriture réservée aux admins (table admins)
-- =========================================================

-- ---------- Admins ----------
create table public.admins (
  email text primary key
);
alter table public.admins enable row level security;
-- Aucune policy : personne ne lit/écrit cette table via l'API.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Paramètres (une seule ligne) ----------
create table public.settings (
  id int primary key default 1 check (id = 1),
  trip_title text not null default 'Voyage au Japon',
  trip_start date not null default '2027-10-25',
  trip_end date not null default '2027-11-14',
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- ---------- Catégories ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text not null,
  color text not null default '#c8402f',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (name, emoji, color, sort_order) values
  ('Temple / sanctuaire', '⛩️', '#c8402f', 1),
  ('Château / histoire', '🏯', '#7a4a2a', 2),
  ('Restaurant', '🍜', '#d9822b', 3),
  ('Street food / snack', '🍡', '#e0a33a', 4),
  ('Café', '☕', '#8a6a4f', 5),
  ('Bar / nightlife', '🍶', '#5b3f8c', 6),
  ('Shopping', '🛍️', '#c2557a', 7),
  ('Pop culture / anime', '🎮', '#2f6db5', 8),
  ('Musée', '🏛️', '#5c6b73', 9),
  ('Parc / jardin', '🌳', '#4f7f3a', 10),
  ('Nature / rando', '🗻', '#2f6b5f', 11),
  ('Onsen', '♨️', '#b5523b', 12),
  ('Point de vue', '🌅', '#e06a4e', 13),
  ('Parc d''attraction', '🎢', '#d1495b', 14),
  ('Expérience / atelier', '🎎', '#9c3d54', 15);

-- ---------- Activités ----------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  address text,
  google_maps_url text,
  -- [{ "url": "...", "videoId": "123..." }]
  tiktoks jsonb not null default '[]'::jsonb,
  -- position dans le tracé ; null = non planifiée
  route_position int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activities_route_idx on public.activities (route_position);

-- ---------- Hébergements ----------
create table public.accommodations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lat double precision not null,
  lng double precision not null,
  address text,
  google_maps_url text,
  check_in date,
  check_out date,
  booking_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- updated_at automatique ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger activities_touch before update on public.activities
  for each row execute function public.touch_updated_at();
create trigger accommodations_touch before update on public.accommodations
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------- RLS ----------
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.activities enable row level security;
alter table public.accommodations enable row level security;

do $$
declare t text;
begin
  foreach t in array array['settings','categories','activities','accommodations'] loop
    execute format('create policy "lecture publique" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "ajout admin" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format('create policy "modif admin" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy "suppr admin" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- settings : on interdit l'ajout/suppression (une seule ligne)
drop policy "ajout admin" on public.settings;
drop policy "suppr admin" on public.settings;

-- ---------- Réordonner le tracé en une seule requête ----------
-- ids : liste ordonnée des activités dans le tracé ; les autres passent en "non planifiées"
create or replace function public.set_route_order(ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  update public.activities set route_position = null
    where route_position is not null and not (id = any(ids));
  update public.activities a set route_position = o.pos
    from unnest(ids) with ordinality as o(id, pos)
    where a.id = o.id;
end;
$$;
grant execute on function public.set_route_order(uuid[]) to authenticated;
