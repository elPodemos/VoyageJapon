-- Les projets Supabase récents n'exposent plus automatiquement les nouvelles
-- tables à l'API : on donne les droits explicitement.
-- Les règles RLS continuent de limiter l'écriture aux admins.

grant usage on schema public to anon, authenticated;

grant select on public.settings, public.categories, public.activities, public.accommodations
  to anon, authenticated;

grant insert, update, delete on public.categories, public.activities, public.accommodations
  to authenticated;

grant update on public.settings to authenticated;
