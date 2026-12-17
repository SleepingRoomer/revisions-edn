-- Tableau de l'équipe (#tableau), 17/12 : section « Fidélité ».
-- Ajoute la clé « fidelite » à l'instantané calculé toutes les 5 minutes par private.tableau_calculer().
-- Un « jour de visite » = l'étudiant a envoyé un signal de présence (depuis le 10/12), répondu à une question
-- (confirmations) ou donné un avis ce jour-là, à l'heure de Paris. Avant le 10/12, seuls les deux derniers comptent.
-- Contenu, en agrégats seulement (aucun pseudo, aucun identifiant) :
--  - par jour depuis le 6/12 : venus, ont étudié, heures d'étude et minutes par activité ;
--  - moyennes des 7 derniers jours complets, venus sur 7 jours, nombre de jours de visite (1 à 7), réguliers ;
--  - retours à J+1 et entre J+7 et J+13 après l'inscription, comptes jamais venus réviser, décrocheurs ;
--  - grille des 7 derniers jours complets par heure (étudiants présents dans l'heure) ;
--  - fidélité par année d'études et par faculté (facultés de moins de 3 comptes regroupées) ;
--  - questions répondues par jour, d'après l'historique du total de questions_stats, tenu à partir du 17/12.

create table if not exists private.tableau_historique (
  jour date primary key,
  reponses_total bigint not null,
  maj timestamptz not null default now()
);
revoke all on private.tableau_historique from public, anon, authenticated;

create or replace function private.tableau_fidelite() returns jsonb
  language plpgsql volatile security definer set search_path = public, pg_temp
as $fn$
declare
  auj date := (now() at time zone 'Europe/Paris')::date;
  res jsonb;
begin
  -- Total de réponses du jour (la différence entre deux jours donne les questions répondues ce jour-là).
  insert into private.tableau_historique (jour, reponses_total, maj)
    values (auj, (select coalesce(sum(reponses), 0) from questions_stats), now())
    on conflict (jour) do update set reponses_total = excluded.reponses_total, maj = excluded.maj;

  with
  ev as (
    select user_id, (minute at time zone 'Europe/Paris')::date j, (activite <> 'autre') etude from presence
    union all select user_id, (created_at at time zone 'Europe/Paris')::date, true from confirmations
    union all select user_id, (created_at at time zone 'Europe/Paris')::date, true from avis),
  jours as (select user_id, j, bool_or(etude) etude from ev where user_id is not null and j >= date '2026-12-06' group by 1, 2),
  sem as (select user_id, count(*) nj from jours where j between auj - 7 and auj - 1 group by 1),
  pres_j as (select (minute at time zone 'Europe/Paris')::date j,
               round(count(*) filter (where activite <> 'autre') / 60.0, 1) heures,
               count(*) filter (where activite = 'questions') m_questions, count(*) filter (where activite = 'epreuve') m_epreuve,
               count(*) filter (where activite = 'fiches') m_fiches, count(*) filter (where activite = 'cartes') m_cartes,
               count(*) filter (where activite = 'autre') m_autre
             from presence group by 1),
  par_jour as (select d::date j, coalesce(x.venus, 0) venus, coalesce(x.etudie, 0) etudie, p.heures,
                 p.m_questions, p.m_epreuve, p.m_fiches, p.m_cartes, p.m_autre
               from generate_series(date '2026-12-06', auj, interval '1 day') d
               left join (select j, count(*) venus, count(*) filter (where etude) etudie from jours group by j) x on x.j = d::date
               left join pres_j p on p.j = d::date),
  beta as (select u.id, (u.created_at at time zone 'Europe/Paris')::date j0,
             exists(select 1 from documents d where d.user_id = u.id and d.collection in ('memoire', 'parcours') and not coalesce(d.supprime, false)) seance
           from auth.users u where u.created_at >= '2026-12-06 05:12:00+00'),
  bj as (select b.*, (select count(*) from jours x where x.user_id = b.id) nj, (select max(j) from jours x where x.user_id = b.id) dernier,
           exists(select 1 from jours x where x.user_id = b.id and x.j = b.j0 + 1) r1,
           exists(select 1 from jours x where x.user_id = b.id and x.j between b.j0 + 7 and b.j0 + 13) r7
         from beta b),
  grille as (select (minute at time zone 'Europe/Paris')::date j, extract(hour from minute at time zone 'Europe/Paris')::int h, count(distinct user_id) n
             from presence where (minute at time zone 'Europe/Paris')::date between auj - 7 and auj - 1 group by 1, 2),
  ord(annee, ordre) as (values ('PASS/LAS',1),('DFGSM2 (P2)',2),('DFGSM3 (D1)',3),('DFASM1 (D2)',4),('DFASM2 (D3)',5),('DFASM3 (D4)',6),('Autre',7)),
  u as (select u.id,
          coalesce(nullif(p.faculte, ''), bp.faculte) faculte,
          coalesce(case when p.annee_edn is null then null when p.annee_edn <= 2026 then 'DFASM3 (D4)' when p.annee_edn = 2027 then 'DFASM2 (D3)'
                        when p.annee_edn = 2028 then 'DFASM1 (D2)' when p.annee_edn = 2029 then 'DFGSM3 (D1)' when p.annee_edn = 2030 then 'DFGSM2 (P2)'
                        else 'PASS/LAS' end, bp.annee_etudes) annee,
          coalesce(s.nj, 0) nj
        from auth.users u left join profils p on p.user_id = u.id left join brevo_profil bp on bp.user_id = u.id left join sem s on s.user_id = u.id),
  fac as (select coalesce(f.nom, 'Non renseignée') nom, (u.faculte is null) nr, count(*) n, count(*) filter (where nj >= 1) v, count(*) filter (where nj >= 3) r
          from u left join facultes f on f.id = u.faculte group by 1, 2),
  groupes as (
    select 'Faculté' critere, case when nr then nom when n < 3 then 'Autres facultés' else nom end valeur, nr, sum(n)::int comptes, sum(v)::int venus_7j, sum(r)::int reguliers, null::int ordre
      from fac group by 2, 3
    union all
    select 'Année d''études', coalesce(u.annee, 'Non renseignée'), (u.annee is null), count(*)::int, count(*) filter (where nj >= 1)::int, count(*) filter (where nj >= 3)::int, min(o.ordre)
      from u left join ord o on o.annee = u.annee group by 2, 3),
  hist as (select jour, reponses_total - lag(reponses_total) over (order by jour) n from private.tableau_historique)
  select jsonb_build_object(
    'jour', to_char(auj, 'YYYY-MM-DD'),
    'presence_depuis', (select to_char(min(minute) at time zone 'Europe/Paris', 'YYYY-MM-DD') from presence),
    'par_jour', (select jsonb_agg(jsonb_build_object('t', to_char(j, 'YYYY-MM-DD"T"00:00'), 'venus', venus, 'etudie', etudie, 'heures', heures,
                   'questions', m_questions, 'epreuve', m_epreuve, 'fiches', m_fiches, 'cartes', m_cartes, 'autre', m_autre) order by j) from par_jour),
    'moyenne_7j', (select jsonb_build_object('venus', round(avg(venus), 1), 'etudie', round(avg(etudie), 1), 'heures', round(avg(heures), 1),
                     'minutes_par_etudiant', round(60 * sum(heures) / nullif(sum(etudie), 0)))
                   from par_jour where j between auj - 7 and auj - 1),
    'semaine', (select jsonb_build_object('venus', count(*), 'reguliers_3j', count(*) filter (where nj >= 3), 'reguliers_5j', count(*) filter (where nj >= 5),
                  'tous_les_jours', count(*) filter (where nj = 7),
                  'repartition', (select jsonb_agg(jsonb_build_object('jours', g, 'n', (select count(*) from sem where nj = g)) order by g) from generate_series(1, 7) g))
                from sem),
    'comptes', (select jsonb_build_object('beta', count(*),
                  'jamais_venus', count(*) filter (where nj = 0 and not seance),
                  'un_seul_jour', count(*) filter (where nj = 1),
                  'decrocheurs', count(*) filter (where nj >= 2 and dernier <= auj - 5),
                  'retour_j1', count(*) filter (where r1 and j0 <= auj - 1), 'base_j1', count(*) filter (where j0 <= auj - 1),
                  'retour_j7', count(*) filter (where r7 and j0 <= auj - 7), 'base_j7', count(*) filter (where j0 <= auj - 7),
                  'actifs_j1', count(*) filter (where r1 and j0 <= auj - 1 and nj >= 1), 'base_actifs_j1', count(*) filter (where nj >= 1 and j0 <= auj - 1),
                  'actifs_j7', count(*) filter (where r7 and j0 <= auj - 7 and nj >= 1), 'base_actifs_j7', count(*) filter (where nj >= 1 and j0 <= auj - 7))
                from bj),
    'activites_7j', (select jsonb_build_object('questions', round(sum(m_questions) / 60.0, 1), 'epreuve', round(sum(m_epreuve) / 60.0, 1),
                       'fiches', round(sum(m_fiches) / 60.0, 1), 'cartes', round(sum(m_cartes) / 60.0, 1), 'autre', round(sum(m_autre) / 60.0, 1))
                     from par_jour where j between auj - 7 and auj - 1),
    'grille', (select coalesce(jsonb_agg(jsonb_build_object('j', to_char(j, 'YYYY-MM-DD'), 'h', h, 'n', n) order by j, h), '[]') from grille),
    'groupes', (select jsonb_agg(jsonb_build_object('critere', critere, 'valeur', valeur, 'non_renseigne', nr, 'comptes', comptes,
                  'venus_7j', venus_7j, 'reguliers', reguliers, 'ordre', ordre)
                  order by critere, nr, ordre, (valeur = 'Autres facultés'), comptes desc, valeur) from groupes),
    'questions_jour', (select coalesce(jsonb_agg(jsonb_build_object('t', to_char(jour, 'YYYY-MM-DD"T"00:00'), 'n', n) order by jour), '[]') from hist where n is not null),
    'questions_depuis', (select to_char(min(jour), 'YYYY-MM-DD') from private.tableau_historique)
  ) into res;
  return res;
end $fn$;
revoke execute on function private.tableau_fidelite() from public, anon, authenticated;

-- Branche la section dans le recalcul existant, juste avant l'enregistrement de l'instantané.
do $do$
declare def text := pg_get_functiondef('private.tableau_calculer()'::regprocedure);
begin
  if position('tableau_fidelite' in def) = 0 then
    def := replace(def, '  insert into private.tableau_instantane',
                   '  d := d || jsonb_build_object(''fidelite'', private.tableau_fidelite());' || chr(10) || '  insert into private.tableau_instantane');
    if position('tableau_fidelite' in def) = 0 then raise exception 'point d''insertion introuvable dans tableau_calculer'; end if;
    execute def;
  end if;
end $do$;

select private.tableau_calculer();
