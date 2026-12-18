-- Réponses de l'équipe aux avis des étudiants (18/12/2026).
-- Jusqu'ici, seuls les signalements (signalements.reponse) et les avis retenus (contributions.reponse) recevaient une réponse.
-- Un avis non retenu, une idée pas encore livrée ou un commentaire de sondage restaient sans retour.
--   1. avis_reponses : une réponse par avis, écrite par un administrateur (fonction repondre_avis), lue par son auteur.
--   2. mes_reponses : tout ce que l'équipe a répondu à l'étudiant (signalements, contributions, avis), avec son message.
--   3. profils.reponses_vues_le : date de la dernière lecture, pour annoncer les nouvelles réponses sur l'accueil.

create table public.avis_reponses (
  avis_id bigint primary key references public.avis(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reponse text not null check (char_length(reponse) between 1 and 2000),
  repondu_le timestamptz not null default now(),
  repondu_par uuid default auth.uid()
);
create index avis_reponses_user on public.avis_reponses (user_id);
alter table public.avis_reponses enable row level security;
revoke all on public.avis_reponses from anon, authenticated;
grant select on public.avis_reponses to authenticated;

create policy "avis_reponses : lire les siennes, ou toutes si admin" on public.avis_reponses
  for select to authenticated using (user_id = (select auth.uid()) or (select private.est_admin()));

-- Écriture par la fonction seulement : elle vérifie le rôle et reprend le destinataire dans l'avis lui-même.
-- Une réponse vide retire la réponse.
create function public.repondre_avis(p_avis bigint, p_reponse text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  v_txt text := nullif(trim(coalesce(p_reponse, '')), '');
begin
  if not (select private.est_admin()) then
    raise exception 'reserve_aux_administrateurs' using errcode = '42501';
  end if;
  select a.user_id into v_user from public.avis a where a.id = p_avis;
  if v_user is null then
    raise exception 'avis_introuvable';
  end if;
  if v_txt is null then
    delete from public.avis_reponses where avis_id = p_avis;
    return;
  end if;
  insert into public.avis_reponses (avis_id, user_id, reponse, repondu_le, repondu_par)
  values (p_avis, v_user, left(v_txt, 2000), now(), auth.uid())
  on conflict (avis_id) do update
    set reponse = excluded.reponse, repondu_le = now(), repondu_par = auth.uid();
end;
$$;
revoke execute on function public.repondre_avis(bigint, text) from public, anon;
grant execute on function public.repondre_avis(bigint, text) to authenticated;

-- Vue lue par l'étudiant (security_invoker : il ne voit que ses lignes, par les règles des tables).
create view public.mes_reponses with (security_invoker = true) as
  select 'signalement'::text as source, s.id, s.user_id,
         ('Question ' || s.question_id)::text as objet, s.question_id as ref,
         s.commentaire as message, s.reponse, coalesce(s.traite_le, s.created_at) as repondu_le
    from public.signalements s where s.reponse is not null
  union all
  select 'contribution'::text, c.id, c.user_id, c.objet, c.ref, a.commentaire, c.reponse, c.valide_le
    from public.contributions c left join public.avis a on a.id = c.avis_id
   where c.reponse is not null
  union all
  select 'avis'::text, r.avis_id, r.user_id,
         (case a.cible when 'question' then 'Question ' || a.ref when 'fiche' then 'Fiche ' || a.ref
                       when 'sondage' then 'Sondage' else 'Message sur le site' end)::text,
         case when a.cible in ('question', 'fiche') then a.ref end, a.commentaire, r.reponse, r.repondu_le
    from public.avis_reponses r join public.avis a on a.id = r.avis_id;
revoke all on public.mes_reponses from anon;
grant select on public.mes_reponses to authenticated;

-- Dernière lecture des réponses par l'étudiant.
alter table public.profils add column reponses_vues_le timestamptz;
grant insert (reponses_vues_le), update (reponses_vues_le) on public.profils to authenticated;
