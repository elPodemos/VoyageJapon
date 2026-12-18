-- Nouvelle catégorie « Quartier à visiter » (ajoutée en fin de liste, une seule fois)
insert into public.categories (name, emoji, color, sort_order)
select 'Quartier à visiter', '🏮', '#3d5a80', coalesce(max(sort_order), 0) + 1
from public.categories
where not exists (select 1 from public.categories where name = 'Quartier à visiter');
