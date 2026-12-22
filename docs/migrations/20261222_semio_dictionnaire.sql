-- Dictionnaire de Semiological (22/12/2026), même accès que les fiches du module (private.semio_droit) :
-- les membres de public.acces_anticipe, puis tous les comptes à la date de private.semio_ouverture.
-- Le dépôt du site est public : les entrées n'y sont pas. Un administrateur les importe depuis Relecture > Retours.
-- Une entrée : {t terme, v variantes, d définition, r recherche, m mécanisme, o orientation, f fiches}.

create table private.semio_dictionnaire (
  appareil text not null check (appareil ~ '^[a-z]{2}$'),
  ordre int not null,
  entree jsonb not null check (coalesce(length(entree->>'t'), 0) > 0 and coalesce(length(entree->>'d'), 0) > 0),
  maj timestamptz not null default now(),
  primary key (appareil, ordre)
);
alter table private.semio_dictionnaire enable row level security;
revoke all on private.semio_dictionnaire from public, anon, authenticated;

create function public.semio_dictionnaire() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
begin
  if not private.semio_droit() then raise exception 'reserve_semio' using errcode = '42501'; end if;
  return jsonb_build_object(
    'entrees', coalesce((select jsonb_agg(d.entree || jsonb_build_object('a', d.appareil) order by d.appareil, d.ordre) from private.semio_dictionnaire d), '[]'::jsonb),
    'fiches', coalesce((select jsonb_object_agg(f.id, f.titre) from private.semio_fiches f), '{}'::jsonb));
end $fn$;
revoke execute on function public.semio_dictionnaire() from public, anon;
grant execute on function public.semio_dictionnaire() to authenticated;

-- Remplace tout le dictionnaire par p = {entrees:[{a, t, v, d, r, m, o, f}]} ; refuse un envoi vide.
create function public.semio_dictionnaire_importer(p jsonb) returns int
  language plpgsql volatile security definer set search_path = ''
as $fn$
declare n int;
begin
  if not exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid())) then
    raise exception 'reserve_admin' using errcode = '42501';
  end if;
  if jsonb_typeof(p->'entrees') is distinct from 'array' or jsonb_array_length(p->'entrees') = 0 then
    raise exception 'dictionnaire_vide' using errcode = '22023';
  end if;
  delete from private.semio_dictionnaire where true;
  insert into private.semio_dictionnaire (appareil, ordre, entree)
    select e.x->>'a', e.rang::int, e.x - 'a' from jsonb_array_elements(p->'entrees') with ordinality as e(x, rang);
  get diagnostics n = row_count;
  return n;
end $fn$;
revoke execute on function public.semio_dictionnaire_importer(jsonb) from public, anon;
grant execute on function public.semio_dictionnaire_importer(jsonb) to authenticated;
