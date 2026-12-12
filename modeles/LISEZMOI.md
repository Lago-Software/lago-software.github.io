# Modèles métier de Lago

Un fichier par métier : parc-trampoline, laser-game, coiffeur, restaurant, bowling, karting, accrobranche, salle-d-escalade, escape-game, parc-indoor, institut-de-beaute, boutique (extension `.json`).
Chaque fichier est lisible et modifiable à la main. Les prix sont en euros ; Lago les convertit en centimes.

## Ce que contient un modèle

- `id`, `label`, `resume` : identifiant, nom affiché, phrase de présentation.
- `version` : à augmenter à chaque changement. Les nouveaux clients partent toujours de la dernière version ; les clients existants ne sont jamais modifiés d'office (ils peuvent appliquer la nouvelle version dans Paramètres › Mon métier, en choisissant « Ajouter » pour garder leurs données).
- `products` : les produits de la caisse. Champs : `name`, `cat` (park, bar, event, gestion), `scat` (sous-catégorie, doit exister dans `settings.subs`), `price` (€), `tva` (0, 2.1, 5.5, 10 ou 20), `dur` (minutes), `jumper` (compte comme personne dans l'affluence), `art` (illustration, facultative : sans elle, Lago choisit l'illustration d'après le nom du produit — pizza, tondeuse, vernis, chrono… — puis d'après sa sous-catégorie), `event`, `guests`, `alg` (restaurant : allergènes présents, parmi gluten, crustaces, oeufs, poisson, arachides, soja, lait, coque, celeri, moutarde, sesame, sulfites, lupin, mollusques), `poste`.
- `settings` : noms des catégories (`catNames`), sous-catégories (`subs`), capacité, équipe minimum, horaires, fond de caisse, fidélité, réservation en ligne, messages, menus masqués (`onglets_masques`, `modules_masques`), échéances désactivées, vocabulaire (`vocabulaire`, `textes`) et illustrations (`illustrations`).
- `settings.pistes` (bowling) : réservation par piste. `actif`, `nombre` de pistes, `en_ligne` (pistes réservables en ligne, ex. « 1-6 », vide = toutes), `minutes_par_joueur` (par partie), `joueurs_max_par_piste`, `parties_max`, `intervalle_minutes` (5, 10, 15, 20 ou 30), `arrivee_avant_minutes`, `fin_avant_fermeture_minutes`, `cote_a_cote`, `produit_partie` et `produit_soiree` (noms de produits du modèle, prix par joueur et par partie), `soiree_a_partir_de` (« 18:00 »).
- `settings.salle_et_cuisine` (restaurant) : `tables` du plan de salle (`id`, `name`, `seats`, `x`/`y` en % du plan, `sh` : c ronde, s carrée, r rectangle). Sa présence active le plan de salle et l’envoi en cuisine. Un produit peut porter `poste` : `cuisine`, `bar` ou `none` (par défaut les boissons partent au bar, le reste en cuisine).

Les couleurs ne font pas partie des modèles : Lago garde sa charte.

## Demander une modification à Claude

Exemples : « ajoute une coupe homme à 25 euros au modèle coiffeur », « passe le menu du restaurant à 12 € ».
Claude modifie le fichier, augmente `version`, lance `python3 mktpl.py` (validation), reconstruit Lago, rejoue les tests, puis publie.

## Contrôles automatiques (`mktpl.py`)

Identifiants uniques, catégories connues, TVA autorisées, sous-catégories déclarées, illustrations existantes, vocabulaire reconnu, horaires bien formés. Un modèle invalide empêche la construction de Lago.

Les taux de TVA des modèles sont indicatifs : à faire valider par le comptable du client.
