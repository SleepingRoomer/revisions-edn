# Dictionnaire de Thalamus

Dans les fiches et dans le cours du mode apprentissage, les sigles et les termes précis du dictionnaire sont soulignés en pointillé, à leur première apparition dans chaque section. Un clic (ou Entrée) ouvre une petite fenêtre : forme longue, définition, « À retenir », et les autres items où le terme apparaît. Sur téléphone, la fenêtre s'ouvre en bas de l'écran.

## Fichiers

- `glossaire/source.py` : le contenu, écrit à la main. `A` = sigles, `T` = termes.
- `glossaire/glossaire.json` : le fichier lu par le site, construit par le script. Ne pas le modifier à la main.
- `outils/glossaire.py` : construit le JSON et ajoute à chaque entrée les items où elle apparaît (`vu`, `n`).

```
python3 outils/glossaire.py              # reconstruit glossaire/glossaire.json
python3 outils/glossaire.py --manquants  # liste les sigles des fiches qui n'ont pas encore d'entrée
```

Relancer le script après chaque ajout de fiche ou d'entrée.

## Une entrée

- Sigle : `["ISRS", "forme longue", "définition", "à retenir", {options}]`
- Terme : `["anhédonie", "définition", "à retenir", {options}]`

Options :
- `v` : autres graphies reconnues (`["IRSNa"]`, `["obsessions", "obsessionnel"]`).
- `sp` : spécialités où le terme est reconnu. Les termes sont limités par défaut à la psychiatrie et à l'addictologie.
- `g: True` : terme reconnu dans toutes les fiches.
- `it` : items où ce sens s'applique. Sert aux sigles à plusieurs sens : `TP` = trouble panique dans l'item 66, taux de prothrombine dans l'item 71.

Les sigles de deux lettres sont ambigus d'une spécialité à l'autre (PA, TC, SA…) : toujours les limiter avec `sp` ou `it`.

## Le dictionnaire à côté (22/12/2026, nouvelle interface)

Bouton « Dictionnaire » sur une fiche, dans Mes erreurs et à la correction d'une question ; un mot souligné ouvre le même panneau. Pendant une épreuve, il n'apparaît pas tant que la question n'est pas corrigée. Dans l'ancienne interface, la petite fenêtre reste.

Les entrées de Semiological ne sont pas dans ce dépôt public : elles viennent de `semio_dictionnaire` (`docs/migrations/20261222_semio_dictionnaire.sql`), avec le même droit que ses fiches. Sans cette fonction, le panneau marche avec le seul glossaire du site.

## État au 29/11/2026

206 entrées : sigles et termes de psychiatrie et d'addictologie, et sigles médicaux courants. Rédigées par Claude, **pas encore relues**. La fenêtre l'indique. Les définitions ne citent ni les collèges ni LiSA.
