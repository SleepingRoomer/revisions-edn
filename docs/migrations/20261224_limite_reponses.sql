-- Limite quotidienne des réponses comptées dans questions_stats (24/12/2026).
-- Un compte peut envoyer 1 500 réponses par jour (heure de Paris) ; au-delà, l'appel rend 0 et rien n'est compté.
-- L'étudiant ne voit rien et ne perd rien : sa progression est enregistrée ailleurs (statsSend, index.html, ne sert qu'aux compteurs anonymes).
-- Le total du jour est rangé sous une empreinte, sans identifiant de compte, et effacé à partir du lendemain, comme private.stats_vus.
-- Le corps de la fonction est celui du 23/12/2026, avec le seul bloc « limite » en plus.

create table private.stats_quota (
  empreinte bytea primary key,
  jour date not null,
  envoyees integer not null
);
alter table private.stats_quota enable row level security;
revoke all on private.stats_quota from public, anon, authenticated;
create index stats_quota_jour on private.stats_quota (jour);
-- La purge des anciennes empreintes, faite à chaque appel, relisait toute la table.
create index if not exists stats_vus_jour on private.stats_vus (jour);

create or replace function public.enregistrer_reponses(p jsonb)
  returns integer language plpgsql security definer set search_path to ''
as $function$
declare
  moi uuid := (select auth.uid());
  v_jour date := (now() at time zone 'Europe/Paris')::date;
  n integer;
  v_total integer;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '28000'; end if;
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'Format invalide' using errcode = '22023'; end if;
  if jsonb_array_length(p) > 100 then raise exception 'Au plus 100 réponses par envoi' using errcode = '22023'; end if;

  -- limite : 1 500 réponses envoyées par compte et par jour
  delete from private.stats_quota where jour < v_jour;
  insert into private.stats_quota as sq (empreinte, jour, envoyees)
    values (sha256(convert_to(moi::text || '|quota|' || v_jour, 'UTF8')), v_jour, jsonb_array_length(p))
    on conflict (empreinte) do update set envoyees = least(sq.envoyees + excluded.envoyees, 1000000)
    returning envoyees into v_total;
  if v_total > 1500 then return 0; end if;

  delete from private.stats_vus where jour < v_jour;

  with brut as (
    select e ->> 'q' as qid, e ->> 'v' as vt, e ->> 'i' as item, e -> 's' as s, e -> 'c' as c, o
    from jsonb_array_elements(p) with ordinality as t(e, o)
    where jsonb_typeof(e) = 'object'
  ), valides as (
    select distinct on (qid, vt::integer)
      qid, vt::integer as v, item,
      round((s #>> '{}')::numeric, 2) as score,
      case when jsonb_typeof(c) = 'string' then c #>> '{}' else '' end as lettres
    from brut
    where qid ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$'
      and vt ~ '^[1-9][0-9]{0,3}$'
      and item ~ '^[A-Za-z0-9_-]{1,24}$'
      and (case when jsonb_typeof(s) = 'number' then (s #>> '{}')::numeric end) between 0 and 1
      and (case when c is null or jsonb_typeof(c) = 'null' then true
                when jsonb_typeof(c) = 'string' then (c #>> '{}') ~ '^[A-Z]{0,26}$' else false end)
    order by qid, vt::integer, o
  ), nouvelles as (
    insert into private.stats_vus (empreinte, jour)
    select sha256(convert_to(moi::text || '|' || qid || '|' || v || '|' || v_jour, 'UTF8')), v_jour from valides
    on conflict (empreinte) do nothing
    returning empreinte
  ), a_compter as (
    select x.* from valides x
    join nouvelles y on y.empreinte = sha256(convert_to(moi::text || '|' || x.qid || '|' || x.v || '|' || v_jour, 'UTF8'))
  ), ecrites as (
    insert into public.questions_stats as qs (question_id, version, item, reponses, reussites, score_total, choix, maj)
    select qid, v, item, 1, (score >= 1)::integer, score,
           coalesce((select jsonb_object_agg(l, 1) from (select distinct regexp_split_to_table(lettres, '') as l) z where l <> ''), '{}'::jsonb),
           now()
    from a_compter
    on conflict (question_id, version) do update set
      reponses = qs.reponses + 1,
      reussites = qs.reussites + excluded.reussites,
      score_total = qs.score_total + excluded.score_total,
      choix = coalesce((select jsonb_object_agg(k, coalesce((qs.choix ->> k)::integer, 0) + coalesce((excluded.choix ->> k)::integer, 0))
                        from (select jsonb_object_keys(qs.choix) union select jsonb_object_keys(excluded.choix)) as t(k)), '{}'::jsonb),
      maj = now()
    returning 1
  )
  select count(*) into n from ecrites;
  return n;
end $function$;
