-- Fiches illustrées (22/12/2026), accès anticipé.
-- Une fiche en trois moments : Explications, Synthèse, Me tester. Le texte est en relecture : il n'est pas dans le dépôt du site,
-- qui est public. Il est dans une table privée, et la base ne le donne qu'aux comptes de public.acces_anticipe (fonction avant_premiere).
-- Les planches, sans aucun texte, sont dans images/<item>/ ; la mise en page est dans modele/modele.js.
-- Un administrateur importe un fichier depuis Relecture > Retours. Retirer une fiche : delete from private.fiches_illustrees where item = '...'.

create table private.fiches_illustrees (
  item text primary key check (item ~ '^[0-9]{1,3}$'),
  titre text not null,
  html text not null check (length(html) < 400000),
  maj timestamptz not null default now()
);
alter table private.fiches_illustrees enable row level security;
revoke all on private.fiches_illustrees from public, anon, authenticated;

create function public.fiches_illustrees() returns jsonb
  language sql stable security definer set search_path = ''
  as $$ select case when (select public.avant_premiere()) then (select coalesce(jsonb_agg(f.item order by f.item::int), '[]'::jsonb) from private.fiches_illustrees f) else '[]'::jsonb end $$;
revoke execute on function public.fiches_illustrees() from public, anon;
grant execute on function public.fiches_illustrees() to authenticated;

create function public.fiche_illustree(p_item text) returns jsonb
  language sql stable security definer set search_path = ''
  as $$ select jsonb_build_object('titre', f.titre, 'html', f.html, 'maj', f.maj) from private.fiches_illustrees f where f.item = p_item and (select public.avant_premiere()) $$;
revoke execute on function public.fiche_illustree(text) from public, anon;
grant execute on function public.fiche_illustree(text) to authenticated;

create function public.fiches_illustrees_importer(p jsonb) returns int
  language plpgsql volatile security definer set search_path = ''
as $fn$
declare n int;
begin
  if not exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid())) then
    raise exception 'reserve_admin' using errcode = '42501';
  end if;
  insert into private.fiches_illustrees (item, titre, html, maj)
    select x->>'item', x->>'titre', x->>'html', now() from jsonb_array_elements(coalesce(p->'fiches', '[]'::jsonb)) x
  on conflict (item) do update set titre = excluded.titre, html = excluded.html, maj = now();
  get diagnostics n = row_count;
  return n;
end $fn$;
revoke execute on function public.fiches_illustrees_importer(jsonb) from public, anon;
grant execute on function public.fiches_illustrees_importer(jsonb) to authenticated;
