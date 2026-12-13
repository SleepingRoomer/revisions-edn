-- Tableau de bord de l'équipe (13/12/2026).
-- Jusqu'ici, le tableau partagé était recalculé par une tâche planifiée sur l'ordinateur de l'administrateur :
-- quand l'ordinateur dormait ou qu'une exécution se bloquait, les chiffres restaient figés pendant des heures.
-- Désormais la base calcule elle-même un instantané de chiffres agrégés toutes les 5 minutes (pg_cron),
-- et le site l'affiche sur #tableau, seulement pour les administrateurs et les membres de public.equipe_tableau.
-- L'instantané ne contient que des totaux : aucune adresse, aucun pseudo, aucun identifiant, aucun texte d'étudiant.
-- Les facultés de moins de 3 comptes y sont regroupées dans « Autres facultés ».
-- La liste de l'équipe ne se modifie que dans Supabase (aucune écriture possible depuis le site).

create extension if not exists pg_cron;

create table public.equipe_tableau (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.equipe_tableau enable row level security;
revoke all on public.equipe_tableau from anon, authenticated;

create table private.tableau_instantane (
  id int primary key default 1 check (id = 1),
  donnees jsonb not null,
  calcule_le timestamptz not null default now()
);
revoke all on private.tableau_instantane from public, anon, authenticated;

-- Recalcule l'instantané (appelé par pg_cron ; personne d'autre ne peut l'exécuter).
create function private.tableau_calculer() returns void
  language plpgsql volatile security definer set search_path = public, pg_temp
as $fn$
declare d jsonb;
begin
  d := (
    with debut as (select timestamptz '2026-12-06 05:12:00+00' t),
    n as (select id, created_at from auth.users, debut where created_at >= debut.t),
    doc as (select user_id, bool_or(collection in ('memoire','parcours')) revise from documents where not coalesce(supprime,false) group by user_id),
    act as (select user_id from confirmations, debut where created_at >= debut.t union select user_id from avis, debut where created_at >= debut.t union select user_id from signalements, debut where created_at >= debut.t),
    av as (select a.* from avis a, debut where a.created_at >= debut.t),
    st as (select case when id in (select user_id from doc where revise) then 'A terminé une séance' when id in (select user_id from act) then 'En train de réviser' else 'Compte créé seulement' end s from n)
    select json_build_object(
     'genere_le', to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD"T"HH24:MI'),
     'kpis', json_build_array(json_build_object(
       'invites', (select count(*) from codes_acces where note like '%@%'),
       'comptes', (select count(*) from n),
       'actifs', (select count(*) from n where id in (select user_id from act) or id in (select user_id from doc where revise)),
       'seances_terminees', (select count(*) from n where id in (select user_id from doc where revise)),
       'pouces_haut', (select count(*) from av where cible in ('question','fiche') and note > 0),
       'pouces_bas', (select count(*) from av where cible in ('question','fiche') and note < 0),
       'sondages', (select count(*) from av where cible = 'sondage'),
       'sondage_moyenne', (select round(avg(note)::numeric, 1) from av where cible = 'sondage'),
       'avis_site', (select count(*) from av where cible = 'site'),
       'signalements_nouveaux', (select count(*) from signalements, debut where created_at >= debut.t),
       'signalements_ouverts', (select count(*) from signalements where statut = 'ouvert'))),
     'statuts', (select json_agg(json_build_object('statut', s, 'comptes', c) order by o) from (select s, count(*) c, min(case s when 'Compte créé seulement' then 1 when 'En train de réviser' then 2 else 3 end) o from st group by s) x),
     'inscriptions', (select json_agg(json_build_object('creneau', to_char(b at time zone 'Europe/Paris','YYYY-MM-DD"T"HH24:MI'),
         'cumul', (select count(*) from n where n.created_at < b + interval '30 minutes'),
         'nouveaux', (select count(*) from n where n.created_at >= b and n.created_at < b + interval '30 minutes')) order by b)
       from generate_series(timestamptz '2026-12-06 05:00:00+00', now(), interval '30 minutes') b),
     'codes', (select json_agg(r order by r.places desc) from (select case when note like '%@%' then 'Invitations par mail' when note ilike 'story%' then note else 'Invitations individuelles' end as canal, sum(max_utilisations)::int as places, sum(utilisations)::int as utilisees, (sum(max_utilisations) - sum(utilisations))::int as restantes, to_char(max(expire_le) at time zone 'Europe/Paris','DD/MM HH24:MI') as expire_le, bool_or(actif and (expire_le is null or expire_le > now())) as valide from codes_acces where note not ilike 'test%' group by 1) r),
     'items', coalesce((with m as (select d.user_id, d.doc_id item, (q.value->>1)::numeric pts from documents d join n on n.id=d.user_id, jsonb_each(d.data->'q') q where d.collection='memoire' and not coalesce(d.supprime,false)),
       p as (select distinct d.user_id, d.doc_id item from documents d join n on n.id=d.user_id where d.collection='parcours' and d.data ? 'j0' and not coalesce(d.supprime,false)),
       it as (select item from m union select item from p),
       r as (select it.item,
         (select count(distinct u) from (select user_id u from m where m.item=it.item union select user_id from p where p.item=it.item) x)::int as etudiants,
         (select count(*) from m where m.item=it.item)::int as questions,
         (select round(avg(pts)) from m where m.item=it.item)::int as score_moyen_pct,
         (select count(*) from m where m.item=it.item and pts=0)::int as questions_a_zero,
         (select count(*) from p where p.item=it.item)::int as via_synapse from it)
       select json_agg(row_to_json(r) order by r.etudiants desc, r.questions desc, r.item) from r), '[]'::json),
     'presence', (with p as (select * from public.presence),
       maint as (select distinct on (user_id) user_id, activite from p where minute >= date_trunc('minute', now()) - interval '1 minute' order by user_id, (activite<>'autre') desc),
       jour as (select * from p where minute >= (date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')),
       pm as (select minute, count(*) n from jour group by 1)
       select json_build_array(json_build_object(
         'en_ligne', (select count(*) from maint),
         'etudient', (select count(*) from maint where activite<>'autre'),
         'venus_aujourdhui', (select count(distinct user_id) from jour),
         'ont_etudie_aujourdhui', (select count(distinct user_id) from jour where activite<>'autre'),
         'heures_etude_aujourdhui', (select round(count(*) filter (where activite<>'autre')/60.0,1) from jour),
         'pic_aujourdhui', (select coalesce(max(n),0) from pm),
         'pic_heure', (select to_char(minute at time zone 'Europe/Paris','HH24:MI') from pm order by n desc, minute desc limit 1),
         'questions', (select count(*) from jour where activite='questions'),
         'epreuve', (select count(*) from jour where activite='epreuve'),
         'fiches', (select count(*) from jour where activite='fiches'),
         'cartes', (select count(*) from jour where activite='cartes')))),
     'presence_courbe', (with b as (select generate_series(date_trunc('hour', now() - interval '24 hours'), now(), interval '15 minutes') t),
       pm as (select minute, count(*) n, count(*) filter (where activite<>'autre') e from public.presence where minute >= now() - interval '25 hours' group by 1),
       c as (select b.t, coalesce(max(pm.n),0) n, coalesce(max(pm.e),0) e from b left join pm on pm.minute >= b.t and pm.minute < b.t + interval '15 minutes' group by b.t)
       select json_agg(json_build_object('creneau', to_char(t at time zone 'Europe/Paris','YYYY-MM-DD"T"HH24:MI'), 'en_ligne_max', n, 'etudient_max', e) order by t) from c),
     'profil', (with ord(annee, ordre) as (values ('PASS/LAS',1),('DFGSM2 (P2)',2),('DFGSM3 (D1)',3),('DFASM1 (D2)',4),('DFASM2 (D3)',5),('DFASM3 (D4)',6),('Autre',7)),
       u as (select u.id,
         coalesce(nullif(p.faculte,''), bp.faculte) as faculte,
         coalesce(case when p.annee_edn is null then null when p.annee_edn <= 2026 then 'DFASM3 (D4)' when p.annee_edn = 2027 then 'DFASM2 (D3)' when p.annee_edn = 2028 then 'DFASM1 (D2)' when p.annee_edn = 2029 then 'DFGSM3 (D1)' when p.annee_edn = 2030 then 'DFGSM2 (P2)' else 'PASS/LAS' end, bp.annee_etudes) as annee,
         exists(select 1 from documents d where d.user_id=u.id and d.collection in ('memoire','parcours') and not coalesce(d.supprime,false)) as revise,
         exists(select 1 from public.presence pr where pr.user_id=u.id and pr.minute >= now() - interval '7 days') as present_7j
         from auth.users u left join profils p on p.user_id=u.id left join brevo_profil bp on bp.user_id=u.id),
       fac as (select coalesce(f.nom, 'Non renseignée') nom, (u.faculte is null) nr, count(*) n, count(*) filter (where revise) r, count(*) filter (where present_7j) v
         from u left join facultes f on f.id=u.faculte group by 1,2),
       fac2 as (select case when nr then nom when n < 3 then 'Autres facultés' else nom end valeur, nr, sum(n)::int n, sum(r)::int r, sum(v)::int v, null::int ordre from fac group by 1,2),
       an as (select coalesce(u.annee, 'Non renseignée') valeur, (u.annee is null) nr, count(*)::int n, count(*) filter (where revise)::int r, count(*) filter (where present_7j)::int v, min(o.ordre) ordre from u left join ord o on o.annee=u.annee group by 1,2),
       t as (select 'Faculté' critere, * from fac2 union all select 'Année d''études', * from an)
       select json_agg(json_build_object('critere', critere, 'valeur', valeur, 'comptes', n, 'ont_revise', r, 'venus_7j', v, 'non_renseigne', nr, 'ordre', ordre)
         order by critere, nr, ordre, (valeur = 'Autres facultés'), n desc, valeur) from t)
    )
  )::jsonb;
  insert into private.tableau_instantane (id, donnees, calcule_le) values (1, d, now())
    on conflict (id) do update set donnees = excluded.donnees, calcule_le = excluded.calcule_le;
end $fn$;
revoke execute on function private.tableau_calculer() from public, anon, authenticated;

-- Lecture par le site : réservée aux administrateurs et à l'équipe du tableau.
create function public.tableau_equipe() returns jsonb
  language plpgsql stable security definer set search_path = ''
as $fn$
declare uid uuid := (select auth.uid()); r jsonb;
begin
  if uid is null or not (exists (select 1 from public.administrateurs a where a.user_id = uid)
                         or exists (select 1 from public.equipe_tableau e where e.user_id = uid)) then
    raise exception 'reserve_equipe' using errcode = '42501';
  end if;
  select t.donnees || jsonb_build_object('calcule_le', t.calcule_le) into r from private.tableau_instantane t where t.id = 1;
  return r;
end $fn$;
revoke execute on function public.tableau_equipe() from public, anon;
grant execute on function public.tableau_equipe() to authenticated;

-- Le site affiche le lien « Tableau de bord » à qui y a droit.
create function public.tableau_autorise() returns boolean
  language sql stable security definer set search_path = ''
as $fn$ select (select auth.uid()) is not null and (
  exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid()))
  or exists (select 1 from public.equipe_tableau e where e.user_id = (select auth.uid()))) $fn$;
revoke execute on function public.tableau_autorise() from public, anon;
grant execute on function public.tableau_autorise() to authenticated;

select private.tableau_calculer();
select cron.schedule('tableau-equipe', '*/5 * * * *', 'select private.tableau_calculer()');
