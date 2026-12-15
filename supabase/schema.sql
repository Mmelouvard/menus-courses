-- Menus & Courses : table des données du foyer dans Supabase.
-- À coller dans Supabase → SQL Editor → New query, puis « Run ». Peut être relancé sans risque.
--
-- Une ligne par compte : toutes les données de l'appli (menus, listes, notes, réglages) en JSON,
-- avec un numéro de version qui permet aux téléphones de ne jamais écraser les modifications de l'autre.

create table if not exists public.foyers (
  proprietaire uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees jsonb not null,
  version integer not null default 1,
  modifie_le timestamptz not null default now()
);

-- Chaque compte ne voit et ne modifie que sa propre ligne.
alter table public.foyers enable row level security;

drop policy if exists "Lire ses données" on public.foyers;
create policy "Lire ses données" on public.foyers
  for select to authenticated
  using ((select auth.uid()) = proprietaire);

drop policy if exists "Créer ses données" on public.foyers;
create policy "Créer ses données" on public.foyers
  for insert to authenticated
  with check ((select auth.uid()) = proprietaire);

drop policy if exists "Modifier ses données" on public.foyers;
create policy "Modifier ses données" on public.foyers
  for update to authenticated
  using ((select auth.uid()) = proprietaire)
  with check ((select auth.uid()) = proprietaire);

-- Rien pour les visiteurs non connectés ; lecture, création et modification pour le compte connecté.
revoke all on public.foyers from anon;
grant select, insert, update on public.foyers to authenticated;

-- Temps réel : prévenir les téléphones dès que la ligne change.
do $$
begin
  alter publication supabase_realtime add table public.foyers;
exception
  when duplicate_object then null; -- déjà fait lors d'un lancement précédent
end
$$;
