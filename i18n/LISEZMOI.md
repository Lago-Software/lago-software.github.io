# Langues de Lago

Lago peut être traduit dans n’importe quelle langue **sans toucher au code** : une langue = un fichier JSON.
Langues disponibles : français (langue d’origine), anglais, espagnol, allemand, italien, portugais (Portugal) et néerlandais — chacune complète (6 247 textes).

Pages publiques seulement (réservation, paiement, inscription — 366 textes, l’appli reste en français pour ces langues) : polonais, catalan, suédois, danois, norvégien, finnois, grec, roumain, tchèque, hongrois, turc, russe, ukrainien, arabe, hébreu, chinois (simplifié), japonais, coréen. Elles sont marquées `"pub":true` dans `langues.json` : le sélecteur de l’appli les masque, celui des pages publiques les affiche. Une langue devient disponible dans l’appli quand ses 6 247 textes sont traduits : on retire alors `"pub":true`.

## Ajouter une langue (ex. espagnol)

1. Copier `fr.json` en `es.json`, ou lancer `node i18n/outils/manquants.js es --json` (écrit `es.a-traduire.json`).
2. Traduire **les valeurs** (jamais les clés). Les clés sont les textes français exacts.
3. Ajouter la langue dans `langues.json` : `{"code":"es","nom":"Español"}`.
4. Si le code n’est pas dans `LOCALES` (haut de `app.js`, ~ligne 107), l’ajouter (dates, nombres, devises).
   L’arabe, l’hébreu, le persan et l’ourdou passent automatiquement en écriture droite→gauche.
5. Monter la version (3 endroits : `sw.js`, `app.js`, `index.html`) et publier.

Le sélecteur de langue (bouton de langue dans la barre du haut, à côté du thème, et lien sur l’écran de connexion) lit `langues.json` : rien d’autre à faire.
Le choix est mémorisé sur l’appareil (`localStorage['lago-lang']`).

## Format d’un fichier de langue

```json
{
  "Ajouter au panier": "Add to cart",
  "{0} jour{1} ouvré{2}": "{0} working day{1}",
  "Bonjour {0}": "Hello {0}"
}
```

- `{0}`, `{1}`… : valeurs variables (nombre, nom, date). Elles se recopient telles quelles ; l’ordre peut changer.
- `jour{1}`, `séance{2}`… : marque du pluriel (un « s » ou rien). Dans la traduction, ne la placer qu’après un **nom**
  (`day{1}` → day / days). Ne pas la mettre après un adjectif ou un participe : supprimer le marqueur.
- **Pluriel / accord** : `{N|singulier|pluriel}` choisit selon la valeur n° N (vide ou « 1 » → singulier, sinon pluriel ;
  une alternative peut être vide : `{1||s}`). Exemples : es `plaza{1||s}`, de `{0} {1|Platz|Plätze}`, it `post{1|o|i}`.
  Pour qu’une variable reste référencée dans un mot invariable : `{1||}`.
- Un texte non traduit s’affiche en français : on peut donc livrer une langue partielle.
- Une clé = une seule traduction (« Valider » a donc la même traduction partout).

## Outils (`i18n/outils/`)

| Commande | Rôle |
|---|---|
| `node i18n/outils/extraire.js` | Relit `app.js` et régénère `fr.json` (catalogue de tous les textes). À relancer après toute modification de texte dans l’appli. Nécessite le module `typescript` (`NODE_PATH=$(npm root -g)`). |
| `node i18n/outils/manquants.js <code> [--json]` | Liste les textes sans traduction dans `<code>.json`. |
| `outils/supplement.json` | Textes à ajouter au catalogue quand l’extraction ne peut pas les deviner (textes construits dynamiquement). |
| `outils/supplement-pub.json` | Idem pour les pages publiques. |
| `node i18n/outils/pub.js` | Génère `pub.js` (moteur autonome des pages publiques) et `pub/<code>.json` (dictionnaires réduits) à partir de `pub-fr.json` et des langues de `langues.json`. À relancer après tout changement de texte ou de traduction. |
| `outils/traduction/` | Outils de traduction par lots de 200 : `show.py N` (affiche le lot N), `merge.py <code>` (valide les variables `{n}` et fusionne dans `<code>.json`), `status.py` (avancement), `work.json` (liste ordonnée des 6 247 textes), `CONSIGNES.md` (glossaire et règles). Les lots à fusionner sont des fichiers `id|traduction` dans `/tmp/i18nwork/L/<code>/NNN.txt` (variable `LAGO_TXT` pour changer de dossier). |

## Comment ça marche

Le moteur traduit l’écran **au vol** (nœuds de texte + `placeholder`, `title`, `aria-label`, `alt`, `data-tip`, `label`)
et surveille les changements (MutationObserver). Il cherche d’abord le texte exact, puis les modèles à variables
(`{0}`), puis découpe les phrases composées. `alert`, `confirm` et `prompt` passent aussi par la traduction.
Revenir au français restaure les textes d’origine.

Pour ajouter un texte dans l’appli : l’écrire en français, relancer `extraire.js`, traduire.

## Ce qui reste en français (volontairement)

- Documents fiscaux et juridiques : tickets scellés, mentions légales des tickets, attestation, duplicata,
  journal fiscal, archives CSV/ZIP, exports comptables.
- Documents juridiques et RH : décharge de responsabilité, registre et information RGPD, convention et relevé CSE,
  feuilles d’heures et récapitulatif de paie (PDF construits avec l’option `{fr:1}` de `pdfBuild`).
- Consignes envoyées à l’IA et corps du brouillon d’e-mail de devis (`mailto:`).
- Les données saisies : noms de clients, de produits, de salles, notes (jamais modifiées).
- L’écran TV (`ecran.html`) suit la langue de l’appli ; il ne détecte pas la langue du navigateur.

## PDF et e-mails non fiscaux

Les PDF (contrôles quotidien et mensuel, incident, maintenance, devis, carte cadeau, plannings, déroulé d’événement) et les e-mails
(ticket / avoir, carte cadeau, billet de réservation, code de connexion, carte de fidélité, palier, bienvenue) suivent la langue choisie.
- `pdfBuild(titre, sous-titre, pied, fn, options)` traduit titre, libellés et pied de page avec `tr()` ; les valeurs saisies ne passent que par
  `trx()` (traduction « exacte » : texte entier connu du dictionnaire, jamais de motif ni de découpe). `{fr:1}` fige un document en français.
- Dans les e-mails, `trq('Libellé '+pd(donnée))` traduit le libellé autour d’une donnée saisie (nom, motif, adresse) qui reste intacte.
- Les textes assemblés à l’exécution se déclarent dans `outils/supplement.json`. Pour ajouter plusieurs textes avec leurs traductions :
  `python3 i18n/outils/traduction/ajouter.py nouveaux.json` (`{"texte français": {"en":"…","es":"…",…}}`), puis `extraire.js`.

## Pages publiques

`reserver.html`, `payer.html`, `inscription.html` et `ecran.html` chargent `i18n/pub.js` : la langue est détectée d’après le navigateur
(ou choisie avec le bouton 🌐), les dates, nombres et le paiement Stripe suivent la langue, le fichier agenda (.ics) aussi.

## Garde-fous du moteur (à connaître si une phrase se traduit mal)

- Un modèle très court (« {0} de {1} », « Table {0} ») ne s’applique que si la valeur ressemble à ce qu’il attend
  (chiffre, majuscule, guillemet) : cela évite les faux positifs (« Anniversaire de Léo » ne devient pas « … of Léo »).
- Un modèle qui commence et finit par une variable exige un nombre au début.
- Pour vérifier une langue : `node` + Playwright, ouvrir l’appli avec `localStorage['lago-lang']='<code>'`
  et parcourir les écrans ; le test d’aller-retour (chaque modèle rempli avec « 7 » ou « Zed ») détecte les modèles masqués.
