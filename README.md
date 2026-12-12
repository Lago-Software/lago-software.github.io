# Lago

**Site officiel : [lago-software.github.io/site](https://lago-software.github.io/site/)**

Lago est un logiciel de caisse, de planning et de réservation en ligne pour les lieux de loisirs (trampoline parks, laser games, bowlings, parcs indoor) et les commerces de proximité (coiffeurs, restaurants, boutiques) : caisse tactile conforme, planning clients et équipe, réservation en ligne, fidélité et contrôles de sécurité.

- [Demander une démonstration](https://lago-software.github.io/site/demo.html)
- [Fonctionnalités : la caisse](https://lago-software.github.io/site/fonctionnalites/caisse.html)
- [Logiciel de caisse pour trampoline park](https://lago-software.github.io/site/metiers/trampoline-park.html)

## L'application

Logiciel de gestion pour parcs de loisirs (planning clients, planning staff, échanges de shifts, contrôles, clients, caisse, chat d'équipe).

Application web installable (PWA), un seul fichier `index.html`, sans dépendance.
Les données sont partagées en direct entre les appareils via Firebase Realtime Database (configurée dans Paramètres › Studio › Équipe connectée).

Écran TV (`ecran.html`) : page à ouvrir sur une télé ou une tablette de l’accueil (bracelets en piste, comptes à rebours, départs, fins de session). Elle s’associe avec le code ou le lien de Paramètres › Écran TV et ne reçoit que des données anonymes signées par Lago.

Mise en ligne : GitHub Pages publie automatiquement ce dépôt à chaque modification de `main` (dossier racine, pas de build) sur https://lago-software.github.io/

## Réservation en ligne : bowling et site du client

**Mode « Pistes » (bowling)** : Paramètres › Établissement › Pistes (bowling). La durée d’occupation dépend du nombre de joueurs par piste (durées réglables, temps de chaussage inclus). Lago recalcule les créneaux libres piste par piste, place les groupes sur des pistes côte à côte quand c’est possible, et empêche la double réservation de la même piste même si deux clients réservent en même temps. Le planning des pistes (Réservations › Pistes) montre les réservations en ligne, manuelles et les blocages (ligues, maintenance). Le modèle « Bowling » active ce mode.

**Réservation et paiement sur le site du client** : une seule ligne à coller (Paramètres › Réservation en ligne › Installer sur votre site) :

```html
<script src="https://lago-software.github.io/embed.js" data-lago="…" async></script>
```

- par défaut, la réservation (et le paiement en ligne si activé) s’affiche dans la page, à l’endroit du code ;
- `data-mode="popup"` : un bouton « Réserver » flottant ouvre la réservation dans une fenêtre (`data-label`, `data-color` pour le texte et la couleur) ;
- tout lien `href="#reserver"` ou élément `data-lago-open` ouvre aussi la fenêtre ;
- à la fin d’une réservation, la page reçoit l’événement `lago:booked` (suivi des conversions).

## Bulletins de paie

Menu **Bulletins** (après le chat) : chaque employé ne voit que **ses** bulletins. L’administrateur ouvre un employé, choisit le mois et dépose le fichier (PDF, JPG ou PNG, 800 Ko max. ; les grosses photos sont réduites). Il voit « Nouveau », « Vu le … » ou « À renvoyer », mais **ne peut pas lire** le contenu.

**Dépôt en lot** (bouton « Déposer plusieurs bulletins », liste des employés) : on sélectionne d’un coup tous les fichiers du mois (par exemple les PDF téléchargés depuis mySilae). L’employé est reconnu grâce au nom du fichier (prénom et nom, dans n’importe quel ordre) et le mois grâce à `202611`, `2026-11`, `11-2026` ou « novembre 2026 » (sinon le mois par défaut). Un aperçu permet de corriger avant le dépôt ; un employé jamais connecté ou un mois déjà déposé n’est pas coché.

- Chiffrement dans l’appareil : chaque compte a une paire de clés RSA (créée à sa première connexion avec son mot de passe). La clé privée est protégée par le mot de passe (PBKDF2 + AES-GCM) ; chaque bulletin est chiffré en AES-GCM avec une clé aléatoire, elle-même chiffrée avec la clé publique de l’employé. Les autres appareils et comptes ne reçoivent que des données illisibles.
- Session « mémorisée » (sans mot de passe saisi) : le mot de passe est demandé une fois pour ouvrir les bulletins.
- Changement de mot de passe par l’employé : ses bulletins restent lisibles. Réinitialisation par l’administrateur ou par code e-mail : l’ancien secret est perdu, les anciens bulletins passent en « À renvoyer » et l’administrateur les dépose de nouveau (un nouveau dépôt du même mois remplace l’ancien).
- Les bulletins sont stockés dans les données partagées (`S.bulletins`, limite totale 20 Mo : supprimer les anciens si besoin).

## Interface (v172)

Refonte de l’interface, sans changer les données, les droits ni les règles fiscales :

- **Design** : feuille de style `ui.css` (palette Lago, police Inter, composants uniformes, mode sombre conservé).
- **Bienvenue** : trois parcours (se connecter, créer, rejoindre), démonstration isolée de vos données et assistant de configuration par secteur (`js/welcome.js`, `js/boot-demo.js`).
- **Navigation** (`js/nav.js`) : `Ctrl+K` / `⌘K` (recherche et actions rapides selon les droits), favoris par utilisateur, cloche de notifications alimentée par les données réelles, menu réductible.
- **Accueil** (`js/dashboard.js`) : blocs déplaçables, redimensionnables (S/M/L) et masquables, graphique comparé à la période précédente ; accueil simplifié pour les employés (aucun montant). La disposition est enregistrée par appareil.
- **Caisse** (`js/caisse.js`) : plein écran, mode Rush, panier à gauche ou à droite, raccourcis (`/` recherche, `F2` payer, `F4` mettre en attente), panier toujours visible sur tablette.
- Les modules se branchent sur `app.js` par `LAGO.register` (passerelle `LAGO.api`) ; `app.js` n’a reçu que des crochets.

## Deuxième passe (v173)

- **Caisse rapide** (`js/slots.js`) : le créneau est proposé automatiquement (prochain créneau disponible), 2 appuis pour une vente standard ; la sélection manuelle reste possible.
- **Démonstration commerciale** (`js/demo.js`, `js/boot-demo.js`) : horloge simulée uniquement en démo (samedi 14 h 15 par défaut), 12 métiers, visite guidée en 5 étapes, bouton « Créer mon établissement gratuitement ». Aucun horaire ni jour d'un vrai établissement n'est modifié.
- **Suggestions** (`js/upsell.js`, Gestion › Suggestions) : produits complémentaires configurables ; rien n'est jamais ajouté au ticket sans validation explicite.
- **Personnalisation de la caisse** (`js/caisse-perso.js`) : glisser-déposer (souris, doigt) ou flèches, taille et couleur des dalles, favoris par utilisateur, raccourcis de quantité, packs (Gestion › Packs), tickets en attente visibles.
- **Tableau de bord** : une seule fonction de référence pour les effectifs (« en poste maintenant » = présents, « planifiés » = prévus aujourd'hui) ; widgets facultatifs (objectifs, remplissage à venir, acomptes, ventes par activité, comparaisons) ; vue **Direction** pour téléphone (administrateur).
- **Architecture** : les données (`js/data-modeles.js`, `js/data-images.js`) et les règles de photos de dalles (`js/tiles.js`) sont sorties d'`app.js` (−265 Ko) ; l'outil de traduction lit aussi `js/*.js`.

### Tests

- `for f in tests/*.test.js; do node $f; done` : tests unitaires des modules purs et tests d'identité avant/après extraction (`tests/baseline/`).
- `NODE_PATH=$(npm root -g) bash tests/e2e/run.sh` : parcours dans un vrai navigateur (Playwright) sur ordinateur, tablette et téléphone, mode sombre, hors ligne, permissions. Un test par nom : `bash tests/e2e/run.sh perso_e2e`.

## Mises à jour

L'appli installée se met à jour toute seule : elle compare son numéro de version à celui de `sw.js` au démarrage, à chaque retour au premier plan et toutes les 10 minutes. Si rien n'est en cours (ticket vide, aucune fenêtre ouverte), elle se recharge sans rien perdre ; sinon une bannière propose « Mettre à jour ». « Mon compte » permet aussi de lancer la vérification à la main, et on peut tirer l'écran vers le bas pour actualiser.

Un simple rafraîchissement de la page (ou la réouverture de l'appli) charge toujours la dernière version : `sw.js` revalide les fichiers auprès du serveur à chaque chargement, sans attendre le cache du navigateur.

Pour publier une version : changer `LAGO_V` dans `app.js`, `V` dans `sw.js` et `app.js?v=` dans `index.html` (même numéro), puis pousser sur `main`.

## Propriété et licence

© 2026 Hugo Lehéricé — Tous droits réservés. Logiciel propriétaire : voir [LICENSE](LICENSE). Ce dépôt est public uniquement pour l'hébergement sur GitHub Pages ; sa visibilité ne donne aucun droit de réutilisation, de copie ni de modification.

Conformité de la caisse : le module « Conformité » (Paramètres › Conformité) met en œuvre les exigences de l'article 286 I 3° bis du CGI (inaltérabilité, sécurisation, conservation, archivage). Il ne remplace pas l'attestation individuelle de l'éditeur, que le titulaire doit signer lui-même après relecture avec son expert-comptable.
