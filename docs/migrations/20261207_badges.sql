-- Badges dans le compte (07/12/2026).
-- Le document badges/obtenus garde, pour chaque étudiant, le meilleur total de fiches lues et de questions faites,
-- et la date de chaque badge obtenu. Il suit les mêmes règles que les autres documents (RLS : ses propres lignes).

alter table public.documents drop constraint documents_collection_check;
alter table public.documents add constraint documents_collection_check check (collection = any (array[
  'memoire','progression','reglages','annotations','carnet','relectures','parcours','cartes','paquets','badges'
]::text[]));
