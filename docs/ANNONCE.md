# Bandeau d'annonce

Le fichier `annonce.json`, à la racine du site, affiche un bandeau sous la barre du haut, sur toutes les pages. Il se modifie sur github.com, sans toucher au code.

```json
{
  "texte": "Les codes de connexion arrivent avec du retard. On s'en occupe : réessaie dans 15 minutes.",
  "niveau": "alerte",
  "id": "2026-12-06-codes",
  "jusqu_au": "2026-12-07"
}
```

- `texte` : la phrase affichée, 400 caractères au plus, en texte seul (le HTML s'affiche tel quel, il n'est jamais interprété). Si `texte` est vide, il n'y a pas de bandeau.
- `niveau` : `alerte` affiche un bandeau rouge qui commence par « Incident : ». `info` affiche un bandeau bleu qui commence par « Info : ».
- `id` : un nom libre. L'étudiant peut masquer le bandeau. Il reste masqué pour lui tant que l'`id` ne change pas : **change l'`id` à chaque nouvelle annonce**.
- `jusqu_au` (facultatif) : une date `AAAA-MM-JJ`. Le bandeau disparaît le lendemain de cette date, même si tu oublies de vider le fichier.

## Publier une annonce depuis un téléphone ou un ordinateur

1. Sur github.com, ouvre `annonce.json` dans le dépôt `revisions-edn`, puis clique sur le crayon (« Edit this file »).
2. Remplis `texte`, `niveau` et `id`, puis clique sur « Commit changes… ».
3. `main` est protégée : GitHub propose de créer une branche et une pull request. Accepte, puis clique sur « Merge pull request ».
4. Le site est republié en une à deux minutes. Les onglets ouverts relisent l'annonce au retour sur l'onglet (au plus toutes les 5 minutes) et toutes les 10 minutes.

Pour retirer l'annonce, vide `texte` (`""`) de la même façon.

Le bandeau dépend seulement de GitHub Pages : il s'affiche même si Supabase ou les e-mails sont en panne.
