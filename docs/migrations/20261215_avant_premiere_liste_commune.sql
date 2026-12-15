-- Une seule liste d'accès anticipé (15/12/2026).
-- Deux listes avaient été créées le même jour : public.avant_premiere (blocs « Comprendre ») et
-- public.acces_anticipe (Semiological, migration 20261215_semiological.sql). Pour qu'un bêta-testeur
-- ne soit inscrit qu'une fois, tout contenu réservé avant la sortie lit désormais public.acces_anticipe.
-- La fonction public.avant_premiere() garde son nom (le site l'appelle) ; la table en double disparaît.
-- L'ouverture des blocs « Comprendre » à tous reste manuelle (voir la fin de 20261215_avant_premiere.sql).

create or replace function public.avant_premiere() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.acces_anticipe a where a.user_id = (select auth.uid())) $$;
drop table public.avant_premiere;
