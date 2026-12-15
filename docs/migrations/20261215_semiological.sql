-- Semiological, module de sémiologie du 1er cycle, en accès anticipé (15/12/2026).
-- Le dépôt du site est public : le contenu du module (fiches et schémas) n'y est pas.
-- Il est rangé ici, dans des tables privées, et ne se lit que par les fonctions ci-dessous :
--   - les membres de public.acces_anticipe (équipe, puis bêta-testeurs choisis) ;
--   - tout compte connecté, à partir de la date d'ouverture (private.semio_ouverture, 1er janvier 2027 à minuit, heure de Paris).
-- Les listes ne se modifient que dans Supabase (aucune écriture possible depuis le site, sauf l'import réservé aux administrateurs).

create table public.acces_anticipe (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.acces_anticipe enable row level security;
revoke all on public.acces_anticipe from anon, authenticated;

-- Date d'ouverture à tous les comptes. Pour avancer ou repousser : update private.semio_ouverture set ouvre_le = …;
create table private.semio_ouverture (
  id int primary key default 1 check (id = 1),
  ouvre_le timestamptz not null
);
revoke all on private.semio_ouverture from public, anon, authenticated;
insert into private.semio_ouverture (id, ouvre_le) values (1, timestamptz '2027-01-01 00:00:00 Europe/Paris');

-- Fiches : même format que fiches/<item>.json du site. Images : une URL data: par emplacement (O1, O2…).
create table private.semio_fiches (
  id text primary key check (id ~ '^sem-[a-z]{2}-\d{2}$'),
  appareil text not null,
  ordre int not null,
  titre text not null,
  fiche jsonb not null,
  maj timestamptz not null default now()
);
revoke all on private.semio_fiches from public, anon, authenticated;

create table private.semio_images (
  fiche text not null references private.semio_fiches(id) on delete cascade,
  ref text not null check (ref ~ '^O\d+$'),
  data text not null check (data ~ '^data:image/(svg\+xml|png|jpeg|webp);base64,'),
  primary key (fiche, ref)
);
revoke all on private.semio_images from public, anon, authenticated;

-- Droit de lecture du module.
create function private.semio_droit() returns boolean
  language sql stable security definer set search_path = ''
as $fn$ select (select auth.uid()) is not null and (
  exists (select 1 from public.acces_anticipe e where e.user_id = (select auth.uid()))
  or now() >= (select o.ouvre_le from private.semio_ouverture o where o.id = 1)) $fn$;
revoke execute on function private.semio_droit() from public, anon;
grant execute on function private.semio_droit() to authenticated;

-- Le site affiche l'onglet « Sémiologie » à qui y a droit.
create function public.semio_autorise() returns boolean
  language sql stable security definer set search_path = ''
as $fn$ select private.semio_droit() $fn$;
revoke execute on function public.semio_autorise() from public, anon;
grant execute on function public.semio_autorise() to authenticated;

-- Sommaire : identifiant, appareil, ordre, titre de chaque fiche.
create function public.semio_sommaire() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
begin
  if not private.semio_droit() then raise exception 'reserve_semio' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'appareil', f.appareil, 'ordre', f.ordre, 'titre', f.titre)
    order by f.appareil, f.ordre) from private.semio_fiches f), '[]'::jsonb);
end $fn$;
revoke execute on function public.semio_sommaire() from public, anon;
grant execute on function public.semio_sommaire() to authenticated;

-- Une fiche, avec l'URL data: de chaque image disponible à la place de son chemin.
create function public.semio_fiche(p_id text) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
declare f jsonb;
begin
  if not private.semio_droit() then raise exception 'reserve_semio' using errcode = '42501'; end if;
  select x.fiche into f from private.semio_fiches x where x.id = p_id;
  if f is null then return null; end if;
  return jsonb_set(f, '{iconographies}', coalesce((
    select jsonb_agg(case when i.data is not null then ic || jsonb_build_object('url', i.data) else ic end order by n)
    from jsonb_array_elements(coalesce(f->'iconographies', '[]'::jsonb)) with ordinality as t(ic, n)
    left join private.semio_images i on i.fiche = p_id and i.ref = ic->>'id'), '[]'::jsonb));
end $fn$;
revoke execute on function public.semio_fiche(text) from public, anon;
grant execute on function public.semio_fiche(text) to authenticated;

-- Import (administrateurs seulement ; être administrateur ne donne pas, à lui seul, le droit de lire le module) : p = {fiches:[{id, appareil, ordre, titre, fiche}], images:[{fiche, ref, data}]}.
-- Remplace les fiches et les images envoyées ; ne supprime rien d'autre.
create function public.semio_importer(p jsonb) returns jsonb
  language plpgsql volatile security definer set search_path = ''
as $fn$
declare nf int := 0; ni int := 0;
begin
  if not exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid())) then
    raise exception 'reserve_admin' using errcode = '42501';
  end if;
  insert into private.semio_fiches (id, appareil, ordre, titre, fiche, maj)
    select x->>'id', x->>'appareil', (x->>'ordre')::int, x->>'titre', x->'fiche', now()
    from jsonb_array_elements(coalesce(p->'fiches', '[]'::jsonb)) x
  on conflict (id) do update set appareil = excluded.appareil, ordre = excluded.ordre, titre = excluded.titre, fiche = excluded.fiche, maj = now();
  get diagnostics nf = row_count;
  insert into private.semio_images (fiche, ref, data)
    select x->>'fiche', x->>'ref', x->>'data' from jsonb_array_elements(coalesce(p->'images', '[]'::jsonb)) x
  on conflict (fiche, ref) do update set data = excluded.data;
  get diagnostics ni = row_count;
  return jsonb_build_object('fiches', nf, 'images', ni);
end $fn$;
revoke execute on function public.semio_importer(jsonb) from public, anon;
grant execute on function public.semio_importer(jsonb) to authenticated;
