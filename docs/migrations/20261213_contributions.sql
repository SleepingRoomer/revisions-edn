-- Contributions des étudiants (13/12/2026).
-- Une contribution validée, c'est :
--   1. un signalement passé en « corrigé » par un relecteur (table signalements, rien à ajouter) ;
--   2. un avis (👎 ou commentaire sur une question ou une fiche) qui a mené à une correction ;
--   3. une idée (sondage ou « Donner mon avis ») livrée sur le site.
-- Les cas 2 et 3 sont validés à la main par un administrateur, dans la table contributions,
-- avec une réponse à l'étudiant. La vue mes_contributions réunit les trois.
-- L'étudiant ne voit que les siennes. La page publique des contributeurs ne montre que les pseudos
-- des étudiants qui l'ont accepté (profils.contributeur_public, faux par défaut) et leur nombre de contributions.

create table public.contributions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  avis_id bigint references public.avis(id) on delete set null,
  type text not null check (type in ('correction','idee')),
  objet text not null check (char_length(objet) between 1 and 200),
  ref text check (char_length(ref) <= 100),
  reponse text check (char_length(reponse) <= 2000),
  valide_le timestamptz not null default now(),
  valide_par uuid default auth.uid(),
  unique (avis_id, objet)
);
create index contributions_user on public.contributions (user_id);
alter table public.contributions enable row level security;
revoke all on public.contributions from anon, authenticated;
grant select, insert, update, delete on public.contributions to authenticated;

create policy "contributions : lire les siennes, ou toutes si admin" on public.contributions
  for select to authenticated using (user_id = (select auth.uid()) or (select private.est_admin()));
create policy "contributions : créer si admin" on public.contributions
  for insert to authenticated with check ((select private.est_admin()));
create policy "contributions : modifier si admin" on public.contributions
  for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy "contributions : retirer si admin" on public.contributions
  for delete to authenticated using ((select private.est_admin()));

-- Vue lue par l'étudiant (security_invoker : les règles des deux tables s'appliquent).
create view public.mes_contributions with (security_invoker = true) as
  select 'signalement'::text as source, s.id, s.user_id, 'correction'::text as type,
         ('Question ' || s.question_id)::text as objet, s.question_id as ref, s.reponse,
         coalesce(s.traite_le, s.created_at) as valide_le
    from public.signalements s where s.statut = 'corrige'
  union all
  select 'avis'::text, c.id, c.user_id, c.type, c.objet, c.ref, c.reponse, c.valide_le
    from public.contributions c;
revoke all on public.mes_contributions from anon;
grant select on public.mes_contributions to authenticated;

-- Accord pour la page publique.
alter table public.profils add column contributeur_public boolean not null default false;
grant insert (contributeur_public), update (contributeur_public) on public.profils to authenticated;

-- Page publique : pseudo, nombre de contributions validées, date de la première. Rien d'autre.
create function public.contributeurs_publics()
  returns table (pseudo text, contributions integer, depuis timestamptz)
  language sql stable security definer set search_path = ''
as $$
  with v as (
    select s.user_id, coalesce(s.traite_le, s.created_at) as d from public.signalements s where s.statut = 'corrige'
    union all
    select c.user_id, c.valide_le from public.contributions c
  )
  select p.pseudo, count(*)::integer, min(v.d)
    from v join public.profils p on p.user_id = v.user_id
   where p.contributeur_public and p.pseudo is not null and char_length(trim(p.pseudo)) > 0
   group by p.user_id, p.pseudo
   order by 2 desc, 3 asc;
$$;
revoke execute on function public.contributeurs_publics() from public;
grant execute on function public.contributeurs_publics() to anon, authenticated;
