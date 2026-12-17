-- Historique des séances et échéances dans le compte (17/12/2026).
-- Sur iPhone, l'app installée sur l'écran d'accueil n'a pas accès aux données gardées par Safari :
-- seules celles copiées dans le compte la suivent. On ajoute resultats (une ligne par série faite,
-- réponses en forme compacte) et planning (le document planning/perso, « Mes échéances »).
-- Les limites par étudiant ne changent pas (4 Mo, 3000 documents, 256 Ko par document).

alter table public.documents drop constraint documents_collection_check;
alter table public.documents add constraint documents_collection_check check (collection = any (array[
  'memoire','progression','reglages','annotations','carnet','relectures','parcours','cartes','paquets','badges',
  'resultats','planning'
]::text[]));
