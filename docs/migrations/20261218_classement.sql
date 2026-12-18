-- Classement des étudiants (#classement), 18/12/2026, en accès anticipé.
-- Deux classements au volume : fiches travaillées et questions faites, sur la semaine (du lundi, heure de Paris) et depuis le début.
-- Source : le document « badges/obtenus » que chaque compte synchronise déjà (f = fiches commencées, q = questions différentes répondues).
-- Ce sont des totaux déclarés par le site de l'étudiant, pas recomptés par la base.
-- La semaine = total du moment moins le relevé du lundi. La base fait un relevé par compte et par jour (pg_cron, toutes les heures,
-- seul le premier passage du jour écrit). Les relevés commencent le 18/12 : la première « semaine » part de ce jour-là.
--
-- Qui voit quoi :
--  - seuls les comptes de public.acces_anticipe peuvent appeler classement() ; les autres reçoivent null ;
--  - un étudiant ne voit que les comptes qui ont accepté les classements (profils.classements), plus sa propre ligne ;
--  - un administrateur membre de l'accès anticipé (les deux fondateurs) voit tous les comptes : c'est une vue interne,
--    à ne pas élargir sans revoir la promesse « Tu n'apparais dans les classements que si tu l'as accepté ».
-- Aucun identifiant ne sort : pseudo, faculté (déjà visibles des étudiants connectés) et les quatre nombres.

create table if not exists private.classement_releve (
  user_id uuid not null references auth.users (id) on delete cascade,
  jour date not null,
  f integer not null,
  q integer not null,
  primary key (user_id, jour)
);
alter table private.classement_releve enable row level security;
revoke all on private.classement_releve from public, anon, authenticated;

-- Totaux du moment, bornés (une valeur absurde envoyée par un navigateur ne casse pas le classement).
create or replace function private.classement_totaux() returns table (user_id uuid, f integer, q integer)
  language sql stable security definer set search_path = ''
as $fn$
  select d.user_id,
         case when jsonb_typeof(d.data -> 'f') = 'number' then least(greatest((d.data ->> 'f')::numeric, 0), 2000)::integer else 0 end,
         case when jsonb_typeof(d.data -> 'q') = 'number' then least(greatest((d.data ->> 'q')::numeric, 0), 100000)::integer else 0 end
  from public.documents d
  where d.collection = 'badges' and d.doc_id = 'obtenus' and not d.supprime
$fn$;
revoke all on function private.classement_totaux() from public, anon, authenticated;

create or replace function private.classement_relever() returns void
  language sql volatile security definer set search_path = ''
as $fn$
  insert into private.classement_releve (user_id, jour, f, q)
  select t.user_id, (now() at time zone 'Europe/Paris')::date, t.f, t.q from private.classement_totaux() t
  on conflict (user_id, jour) do nothing;
  delete from private.classement_releve where jour < (now() at time zone 'Europe/Paris')::date - 60;
$fn$;
revoke all on function private.classement_relever() from public, anon, authenticated;

create or replace function public.classement() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
declare
  moi uuid := (select auth.uid());
  auj date := (now() at time zone 'Europe/Paris')::date;
  lundi date := date_trunc('week', (now() at time zone 'Europe/Paris'))::date;
  debut date;
  depart date;
  complet boolean;
  res jsonb;
begin
  if moi is null or not exists (select 1 from public.acces_anticipe a where a.user_id = moi) then return null; end if;
  complet := exists (select 1 from public.administrateurs a where a.user_id = moi);
  select min(jour) into debut from private.classement_releve;
  -- Jour de départ de la semaine : le lundi, ou le premier jour de relevé s'il tombe après (première semaine).
  depart := greatest(lundi, coalesce(debut, auj));

  select jsonb_build_object(
    'complet', complet,
    'lundi', lundi,
    'depuis', depart,
    'acceptes', (select count(*) from public.profils p where p.classements),
    'lignes', coalesce(jsonb_agg(jsonb_build_object(
        'pseudo', x.pseudo, 'fac', x.faculte, 'moi', x.moi, 'ok', x.classements,
        'f', x.f, 'q', x.q, 'fs', x.fs, 'qs', x.qs) order by x.q desc, x.f desc, x.pseudo), '[]'::jsonb))
  into res
  from (
    select p.pseudo, p.faculte, p.classements, p.user_id = moi as moi,
           coalesce(t.f, 0) as f, coalesce(t.q, 0) as q,
           greatest(coalesce(t.f, 0) - coalesce(r.f, 0), 0) as fs,
           greatest(coalesce(t.q, 0) - coalesce(r.q, 0), 0) as qs
    from public.profils p
    left join private.classement_totaux() t on t.user_id = p.user_id
    -- Pas de relevé au jour de départ = compte arrivé depuis : sa semaine part de zéro.
    left join private.classement_releve r on r.user_id = p.user_id and r.jour = depart
    where (complet or p.classements or p.user_id = moi)
      and (p.user_id = moi or coalesce(t.f, 0) > 0 or coalesce(t.q, 0) > 0)
  ) x;
  return res;
end $fn$;
revoke all on function public.classement() from public, anon;
grant execute on function public.classement() to authenticated;

-- Premier relevé tout de suite, puis toutes les heures (le premier passage après minuit, heure de Paris, fait le relevé du jour).
select private.classement_relever();
select cron.schedule('classement-releve', '5 * * * *', 'select private.classement_relever()');
