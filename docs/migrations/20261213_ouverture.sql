-- Sortie officielle (13/12/2026) : inscriptions ouvertes à tous le 1er janvier 2027 à minuit, heure de Paris.
-- Avant cette date, rien ne change : il faut un code d'accès valable.
-- À partir de cette date, une adresse mail suffit ; un code valable donné à l'inscription est encore compté.
-- Pour avancer ou reculer l'ouverture : update public.lancement set ouverture_le = '…';

create table public.lancement (
  id boolean primary key default true check (id),
  ouverture_le timestamptz not null
);
insert into public.lancement (ouverture_le) values ('2027-01-01 00:00:00+01');
alter table public.lancement enable row level security;
revoke all on public.lancement from anon, authenticated;
grant select on public.lancement to anon, authenticated;
create policy "lancement : lecture publique" on public.lancement for select to anon, authenticated using (true);

-- La date d'ouverture et l'heure du serveur, pour que le site bascule à la bonne heure même si l'horloge de l'appareil est fausse.
create function public.ouverture()
  returns table (ouverture_le timestamptz, maintenant timestamptz)
  language sql stable security invoker set search_path = ''
as $$ select l.ouverture_le, now() from public.lancement l $$;
revoke execute on function public.ouverture() from public;
grant execute on function public.ouverture() to anon, authenticated;

create or replace function private.inscription_avec_code()
  returns trigger language plpgsql security definer set search_path = ''
as $function$
declare c text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'code_acces', '')));
begin
  if c <> '' then
    update public.codes_acces set utilisations = utilisations + 1
     where code = c and actif and utilisations < max_utilisations and (expire_le is null or expire_le > now());
    if found then
      insert into public.codes_utilisations (user_id, code) values (new.id, c);
      return null;
    end if;
  end if;
  if exists (select 1 from public.lancement l where now() >= l.ouverture_le) then return null; end if;
  if c = '' then raise exception 'code_acces_requis'; end if;
  raise exception 'code_acces_invalide';
end $function$;
