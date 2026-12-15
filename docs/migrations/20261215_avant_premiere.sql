-- Avant-première (15/12/2026).
-- Certains contenus sont préparés pour la sortie officielle et ne doivent être vus, d'ici là, que par quelques comptes choisis.
-- Premier contenu concerné : les blocs « Comprendre » des fiches (un court texte rédigé en tête de section).
-- Ces blocs ne sont pas dans le dépôt du site, qui est public : ils sont dans une table privée, et la base ne les
-- donne qu'aux comptes de public.avant_premiere. La liste ne se modifie que dans Supabase (aucune écriture depuis le site).
-- Pour ouvrir à tous le jour venu : remplacer le corps de public.avant_premiere() (voir en bas).

create table public.avant_premiere (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.avant_premiere enable row level security;
revoke all on public.avant_premiere from anon, authenticated;

-- Une ligne par fiche ; blocs = { "<id de section>": { "avant": <indice du bloc devant lequel insérer>, "t": "<texte>" } }.
create table private.fiches_comprendre (
  item text primary key,
  blocs jsonb not null,
  maj timestamptz not null default now()
);
revoke all on private.fiches_comprendre from public, anon, authenticated;

create function public.avant_premiere() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.avant_premiere a where a.user_id = (select auth.uid())) $$;
revoke execute on function public.avant_premiere() from public, anon;
grant execute on function public.avant_premiere() to authenticated;

create function public.fiche_comprendre(p_item text) returns jsonb
  language sql stable security definer set search_path = ''
  as $$ select f.blocs from private.fiches_comprendre f where f.item = p_item and (select public.avant_premiere()) $$;
revoke execute on function public.fiche_comprendre(text) from public, anon;
grant execute on function public.fiche_comprendre(text) to authenticated;

-- Ouverture à tous les comptes connectés, le moment venu :
--   create or replace function public.avant_premiere() returns boolean
--     language sql stable security definer set search_path = '' as $$ select true $$;
