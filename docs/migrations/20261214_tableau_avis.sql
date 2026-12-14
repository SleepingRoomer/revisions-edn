-- Tableau de l'équipe (#tableau), 14/12 : section « Avis et notes ».
-- Ajoute la clé « avis » à l'instantané calculé toutes les 5 minutes par private.tableau_calculer().
-- Contenu : notes du sondage de fin de séance (répartition 0-10, score de recommandation, moyenne par jour),
-- pouces et motifs des questions et des fiches, et le texte des commentaires depuis le début de la bêta.
-- Choix de l'utilisateur (14/12) : chaque commentaire est affiché avec la date, le type (sondage, question,
-- fiche, site), la note, les motifs, la référence de la question ou de la fiche et le pseudo choisi sur le site.
-- Jamais d'adresse ni d'identifiant ; les adresses e-mail et numéros de téléphone écrits dans le texte sont masqués.
-- La page reste réservée aux administrateurs et aux membres de equipe_tableau.

create or replace function private.tableau_avis() returns jsonb
  language sql stable security definer set search_path = public, pg_temp
as $fn$
  with debut as (select timestamptz '2026-12-06 05:12:00+00' t),
  av as (select a.* from avis a, debut where a.created_at >= debut.t),
  so as (select * from av where cible = 'sondage' and note is not null)
  select jsonb_build_object(
    'sondage', (select jsonb_build_object(
        'reponses', count(*),
        'moyenne', round(avg(note), 1),
        'promoteurs', count(*) filter (where note >= 9),
        'passifs', count(*) filter (where note between 7 and 8),
        'detracteurs', count(*) filter (where note <= 6),
        'nps', case when count(*) > 0 then round(100.0 * (count(*) filter (where note >= 9) - count(*) filter (where note <= 6)) / count(*)) end,
        'app_oui', count(*) filter (where 'app_oui' = any(motifs)),
        'app_peutetre', count(*) filter (where 'app_peutetre' = any(motifs)),
        'repartition', (select jsonb_agg(jsonb_build_object('note', g, 'n', (select count(*) from so where note = g)) order by g) from generate_series(0, 10) g),
        'par_jour', (select coalesce(jsonb_agg(jsonb_build_object('t', to_char(j, 'YYYY-MM-DD"T"00:00'), 'n', n, 'moyenne', m) order by j), '[]')
                     from (select (created_at at time zone 'Europe/Paris')::date j, count(*) n, round(avg(note), 1) m from so group by 1) x)
      ) from so),
    'pouces', (select coalesce(jsonb_agg(jsonb_build_object('cible', cible, 'pour', pour, 'contre', contre, 'commentaires', comm) order by cible), '[]')
               from (select cible, count(*) filter (where note > 0) pour, count(*) filter (where note < 0) contre,
                            count(*) filter (where coalesce(commentaire, '') <> '') comm
                     from av where cible in ('question', 'fiche') group by cible) x),
    'motifs', (select coalesce(jsonb_agg(jsonb_build_object('cible', cible, 'motif', m, 'n', n) order by cible, n desc), '[]')
               from (select cible, unnest(motifs) m, count(*) n from av where cible in ('question', 'fiche', 'site') group by 1, 2) x),
    'commentaires', (select coalesce(jsonb_agg(c order by le desc), '[]') from (
        select to_char(created_at at time zone 'Europe/Paris', 'YYYY-MM-DD"T"HH24:MI') le, created_at,
               jsonb_build_object(
                 'le', to_char(created_at at time zone 'Europe/Paris', 'YYYY-MM-DD"T"HH24:MI'),
                 'cible', cible,
                 'pseudo', (select p.pseudo from profils p where p.user_id = av.user_id),
                 'note', note,
                 'motifs', coalesce(to_jsonb(motifs), '[]'),
                 'ref', case when cible in ('question', 'fiche') then ref end,
                 'texte', left(regexp_replace(regexp_replace(commentaire,
                            '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '[adresse masquée]', 'g'),
                            '(\+33|0033|\m0)\s*[1-9]([\s.-]*[0-9]{2}){4}', '[numéro masqué]', 'g'), 1500)
               ) c
        from av where coalesce(btrim(commentaire), '') <> ''
        order by created_at desc limit 300) y)
  )
$fn$;
revoke execute on function private.tableau_avis() from public, anon, authenticated;

-- Branche la section dans le recalcul existant, sans réécrire la grande requête : on reprend la définition
-- en place et on ajoute la clé « avis » juste avant l'enregistrement de l'instantané.
do $do$
declare def text := pg_get_functiondef('private.tableau_calculer()'::regprocedure);
begin
  if position('tableau_avis' in def) = 0 then
    def := replace(def, '  insert into private.tableau_instantane',
                   '  d := d || jsonb_build_object(''avis'', private.tableau_avis());' || chr(10) || '  insert into private.tableau_instantane');
    if position('tableau_avis' in def) = 0 then raise exception 'point d''insertion introuvable dans tableau_calculer'; end if;
    execute def;
  end if;
end $do$;

select private.tableau_calculer();
