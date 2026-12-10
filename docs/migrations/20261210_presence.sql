-- Présence sur le site (10/12/2026).
-- Tant que l'onglet est visible et que l'étudiant connecté s'en est servi dans les 5 dernières minutes,
-- le site envoie un signal par minute avec le type d'écran ouvert (questions, épreuve, fiches, cartes, autre).
-- Une ligne par étudiant et par minute au plus (plusieurs onglets ne comptent qu'une fois).
-- Ces lignes servent seulement aux chiffres agrégés de fréquentation ; elles sont effacées au bout de 30 jours.
-- Aucun étudiant ne lit ni n'écrit la table directement : il passe par presence_signal().

create table public.presence (
  user_id uuid not null references auth.users(id) on delete cascade,
  minute timestamptz not null,
  activite text not null check (activite in ('questions','epreuve','fiches','cartes','autre')),
  primary key (user_id, minute)
);
create index presence_minute on public.presence (minute);
alter table public.presence enable row level security;
revoke all on public.presence from anon, authenticated;

create function public.presence_signal(p_activite text) returns void
  language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'connexion_requise' using errcode = '42501'; end if;
  if p_activite not in ('questions','epreuve','fiches','cartes','autre') then p_activite := 'autre'; end if;
  insert into public.presence (user_id, minute, activite)
    values (uid, date_trunc('minute', now()), p_activite)
    on conflict (user_id, minute) do update
      set activite = case when public.presence.activite = 'autre' then excluded.activite else public.presence.activite end;
  -- Purge des signaux de plus de 30 jours, environ une fois sur deux cents appels.
  if random() < 0.005 then
    delete from public.presence where minute < now() - interval '30 days';
  end if;
end $$;
revoke execute on function public.presence_signal(text) from public, anon;
grant execute on function public.presence_signal(text) to authenticated;
