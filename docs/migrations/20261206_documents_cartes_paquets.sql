-- Flashcards dans le compte (06/12/2026).
-- Le site copie dans le compte le paquet « perso » (paquets/perso) et ses lots de cartes (cartes/perso__N),
-- mais la contrainte de la table documents n'autorisait pas ces deux collections : la synchronisation échouait
-- dès la première carte. Appliquée dans Supabase le 06/12/2026 (migration documents_cartes_paquets).

alter table public.documents drop constraint documents_collection_check;
alter table public.documents add constraint documents_collection_check
  check (collection = any (array['memoire','progression','reglages','annotations','carnet','relectures','parcours','cartes','paquets']));
