# Images des dalles de vente

Les images affichées sur les dalles de la caisse sont dans ce dossier (`*.webp`). Depuis la v143 ce sont de vraies photos (banque d'images Unsplash, licence libre y compris pour un usage commercial, sans obligation de citer l'auteur), au style sobre et soigné : produits, lieux et gestes réels, sans dessin ni visage reconnaissable. Une même photo peut servir à plusieurs produits proches (par exemple toutes les boissons). Les photos sont recadrées en 390 × 285 px et enregistrées en `.webp`.
Chaque fichier est déclaré dans `TILES` (app.js), et les règles `TILE_RULES` (app.js) choisissent la photo
d'après le **nom du produit** et le **métier** du modèle (voir `modeles/`).

## Le site et le logiciel montrent les mêmes images

La mini-caisse du site vitrine (dossier `img/pos` du dépôt `site`) affiche 87 produits avec une photo chacun.
Ces photos sont les mêmes que celles de ce dossier : le nom du fichier est identique (`trampoline-park-gaufre.webp`).
Un produit montré sur le site reçoit donc la même image dans le logiciel.

Pour vérifier qu'aucun écart ne s'est glissé :

    python3 tiles/verif-site.py ../site

Le script échoue (code 1) si un produit du site n'a pas la même image dans le logiciel, si les quatre langues du site
ne montrent pas les mêmes images, si un fichier de `tiles/` n'est pas déclaré dans `TILES`, ou si une image du site
n'est jamais affichée. À lancer après toute modification de `TILES`, de `TILE_RULES`, des modèles ou de la mini-caisse du site.

## Règles de repli (v146)

Après les règles précises, un second jeu de règles (`TILE_RULES.push(...)` dans app.js, juste avant `tileKey`) donne une photo proche aux produits
qui n'en avaient pas : cartes cadeaux, gâteaux d'anniversaire, boissons, cafés, glaces, desserts, parcours, courses, soins, coupes, vêtements, etc.
Ces règles passent **après** les autres : elles ne changent jamais l'image d'un produit montré sur le site. Les produits sans photo proche
(pizzas, burgers, bières, acomptes…) gardent le repli sobre. Pour leur donner une photo, suivre « Ajouter une photo » ci-dessous.

## Règles de repli (v150)

Un troisième jeu de règles (second `TILE_RULES.push(...)`) ajoute des photos proches pour : les en-cas salés (chips, nuggets, nachos → frites), les sandwichs, paninis, croque-monsieur et menus enfant (→ hot-dog),
les en-cas sucrés (cookie, muffin, barres, bonbons → gaufre), les milkshakes (→ glace), les salades et planches (→ plat), les soins capillaires (cire, gel, sérum… → pot de crème),
les robes et manteaux (→ vêtement), les bijoux, montres, lunettes et casquettes (→ accessoire). Après ces règles il reste sans photo : pizzas, burgers, bières, vins, billard, fléchettes,
baby-foot, karaoké, casiers, acomptes et quelques articles de boutique (bougies, plaids, mugs, livres…). Une vraie photo de chacun les ferait passer en photo exacte.

## Ajouter une photo

1. Mettre le fichier `.webp` dans `tiles/` **et** dans `img/pos/` du site, avec le même nom.
2. Le déclarer dans `TILES` (app.js) : `'nom-du-fichier':'tiles/nom-du-fichier.webp'`.
3. Ajouter une règle dans `TILE_RULES_V120` (ou `TILE_RULES`) : `['nom-du-fichier',/^nomnormalise/,'metier']`.
   Le nom du produit est mis en minuscules, sans accents, espaces ni points (« Hot-dog » → `hot-dog`).
4. Lancer `verif-site.py`.

Une image personnelle ajoutée dans la fiche produit (ou retirée à la main) n'est jamais remplacée.

## Photos des en-têtes de contrôle (v151)

Les quatre en-têtes de l'onglet Contrôle (quotidien, mensuel, maintenance, incidents) affichent de vraies photos Unsplash (licence libre) rangées dans `heros/`
(`visuel`, `mensuel`, `maint`, `incident`, `.webp`, environ 1000 px de large). Elles sont déclarées dans `HERO_PHOTO` (app.js) et ne s'appliquent qu'au modèle
« parc de trampolines ». Une image choisie par l'équipe (bouton « Mon image ») passe toujours devant ; « Image d'origine » la retire.
