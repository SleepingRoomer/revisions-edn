-- Rôle administrateur, distinct des relecteurs (05/12/2026).
-- Les relecteurs gardent les signalements (onglets « À examiner » et « Traités »).
-- Les administrateurs ont en plus : les codes d'accès, les avis (onglet « Retours ») et la liste des relecteurs.
-- La liste des administrateurs ne se modifie que dans Supabase (aucune écriture possible depuis le site).

create table public.administrateurs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ajoute_le timestamptz not null default now()
);
alter table public.administrateurs enable row level security;
revoke all on public.administrateurs from anon, authenticated;
grant select on public.administrateurs to authenticated;
create policy "administrateurs : lire sa propre ligne" on public.administrateurs
  for select to authenticated using (user_id = (select auth.uid()));

create function private.est_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.administrateurs a where a.user_id = (select auth.uid())) $$;
revoke execute on function private.est_admin() from public, anon;
grant execute on function private.est_admin() to authenticated;

-- Les trois relecteurs actuels deviennent administrateurs.
insert into public.administrateurs (user_id) select user_id from public.relecteurs;

-- Avis : chacun lit les siens ; tous, seulement l'administrateur.
drop policy "avis : lire les siens, ou tous si relecteur" on public.avis;
create policy "avis : lire les siens, ou tous si admin" on public.avis
  for select to authenticated using (user_id = (select auth.uid()) or (select private.est_admin()));

drop policy "avis_suivi : relecteurs" on public.avis_suivi;
create policy "avis_suivi : administrateurs" on public.avis_suivi
  for all to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));

-- Codes d'accès : réservés à l'administrateur.
drop policy "relecteurs créent des codes" on public.codes_acces;
drop policy "relecteurs lisent les codes" on public.codes_acces;
drop policy "relecteurs modifient les codes" on public.codes_acces;
create policy "admin crée des codes" on public.codes_acces
  for insert to authenticated with check ((select private.est_admin()) and cree_par = (select auth.uid()));
create policy "admin lit les codes" on public.codes_acces
  for select to authenticated using ((select private.est_admin()));
create policy "admin modifie les codes" on public.codes_acces
  for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));

drop policy "relecteurs lisent les utilisations" on public.codes_utilisations;
create policy "admin lit les utilisations" on public.codes_utilisations
  for select to authenticated using ((select private.est_admin()));

-- Relecteurs : l'administrateur les liste, les nomme (par adresse mail d'un compte existant) et les retire,
-- par trois fonctions qui vérifient le rôle. Les adresses ne sortent que vers l'administrateur.
create function public.admin_relecteurs()
  returns table (user_id uuid, email text, pseudo text, ajoute_le timestamptz, admin boolean)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.est_admin() then raise exception 'reserve_admin' using errcode = '42501'; end if;
  return query
    select r.user_id, u.email::text, p.pseudo, r.ajoute_le,
           exists (select 1 from public.administrateurs a where a.user_id = r.user_id)
    from public.relecteurs r
    join auth.users u on u.id = r.user_id
    left join public.profils p on p.user_id = r.user_id
    order by r.ajoute_le;
end $$;

create function public.admin_nommer_relecteur(p_email text) returns uuid
  language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  if not private.est_admin() then raise exception 'reserve_admin' using errcode = '42501'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if uid is null then raise exception 'compte_introuvable' using errcode = 'P0002'; end if;
  insert into public.relecteurs (user_id) values (uid) on conflict (user_id) do nothing;
  return uid;
end $$;

create function public.admin_retirer_relecteur(p_user uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if not private.est_admin() then raise exception 'reserve_admin' using errcode = '42501'; end if;
  delete from public.relecteurs where user_id = p_user;
end $$;

revoke execute on function public.admin_relecteurs() from public, anon;
revoke execute on function public.admin_nommer_relecteur(text) from public, anon;
revoke execute on function public.admin_retirer_relecteur(uuid) from public, anon;
grant execute on function public.admin_relecteurs() to authenticated;
grant execute on function public.admin_nommer_relecteur(text) to authenticated;
grant execute on function public.admin_retirer_relecteur(uuid) to authenticated;
