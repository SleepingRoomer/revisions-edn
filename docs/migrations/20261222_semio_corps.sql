-- Semiological : planches du corps et structures de chaque appareil (22/12/2026), même accès que les fiches (private.semio_droit).
-- Le dépôt du site est public : les planches et les textes n'y sont pas. Un administrateur les importe depuis Relecture > Retours.
-- Une ligne « base » (corps entier, corps = {reperes:{appareil:[x, y]}}), puis une ligne par appareil
-- (corps = {structures:[{n nom, p [x, y] ou null, fo rôle, s signes du dictionnaire, f fiches, relu}]}). Positions en % de la planche.

create table private.semio_corps (
  id text primary key check (id ~ '^(base|[a-z]{2})$'),
  image text not null check (image ~ '^data:image/(webp|png|jpeg);base64,'),
  corps jsonb not null check (coalesce(jsonb_typeof(corps->'reperes'), '') = 'object' or coalesce(jsonb_typeof(corps->'structures'), '') = 'array'),
  maj timestamptz not null default now()
);
alter table private.semio_corps enable row level security;
revoke all on private.semio_corps from public, anon, authenticated;

create function public.semio_corps(p_id text) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
begin
  if not private.semio_droit() then raise exception 'reserve_semio' using errcode = '42501'; end if;
  return (select c.corps || jsonb_build_object('image', c.image) from private.semio_corps c where c.id = p_id);
end $fn$;
revoke execute on function public.semio_corps(text) from public, anon;
grant execute on function public.semio_corps(text) to authenticated;

-- Remplace tout par p = {corps:[{id, image, corps}]} ; refuse un envoi vide ou sans la planche « base ».
create function public.semio_corps_importer(p jsonb) returns int
  language plpgsql volatile security definer set search_path = ''
as $fn$
declare n int;
begin
  if not exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid())) then
    raise exception 'reserve_admin' using errcode = '42501';
  end if;
  if jsonb_typeof(p->'corps') is distinct from 'array' then raise exception 'corps_vide' using errcode = '22023'; end if;
  if not exists (select 1 from jsonb_array_elements(p->'corps') x where x->>'id' = 'base') then
    raise exception 'corps_vide' using errcode = '22023';
  end if;
  delete from private.semio_corps where true;
  insert into private.semio_corps (id, image, corps)
    select x->>'id', x->>'image', x->'corps' from jsonb_array_elements(p->'corps') x;
  get diagnostics n = row_count;
  return n;
end $fn$;
revoke execute on function public.semio_corps_importer(jsonb) from public, anon;
grant execute on function public.semio_corps_importer(jsonb) to authenticated;
