# Recette comparative V74

Référence `59eae49` dans un worktree détaché. Candidat construit avec Vite dans le worktree `refactor/typescript-vite`. Le script de comparaison utilise un Chromium de bureau à 320, 375, 390, 768, 1024 et 1440 px, et WebKit mobile à 320, 375 et 390 px, en clair et sombre.

| Périmètre | Contrôles de référence |
|---|---|
| AMO | Accueil, formations, annuaires clients et formateurs, staffing, planning, cadrage, livrables et Monthly |
| Formateur | Accueil, missions, agenda, cadrage, livrables, tâches et profil |
| Partagé | Titre, thème, largeur de document, onglets mobiles, présence du rendu et erreurs JavaScript |
| Interactions | Suites AMO, Operations et Staffing pour staffing semi-automatisé, notifications, stockage, confidentialité, dépôt et cadrage |
| PWA | Le test Playwright Chromium vérifie le précache, la persistance et le rechargement hors ligne. Le script de mise à jour compare V74 et Vite sur une même origine. |

## Résultats

576 observations, soit 288 paires V74/candidat. Les paires concordent pour le titre, le thème, la largeur et les onglets mobiles. Zéro erreur JavaScript ou erreur de rendu détectée sur cette matrice. Les 36 captures d’accueil comparables du candidat sont identiques à leur référence V74 et à la version avant consolidation CSS. Le bundle CSS est identique après consolidation.

Une anomalie préexistante reste visible sur Monthly à 768 px dans Chromium. La largeur de document dépasse la fenêtre de 210 px dans les deux thèmes et les deux versions. 24 contrôles des interactions partagées ont réussi entre V74 et le candidat sur les deux rôles, en clair et sombre, à 390 et 1440 px selon le navigateur. Ils couvrent la recherche, l’ouverture et la fermeture du centre de notifications, le dialogue Réglages, le changement de thème et sa persistance. La recette structurelle n’évalue pas l’ensemble des états de focus, contraste ou superpositions dans chaque écran.

Les dates sont figées au 3 décembre 2026 à 11 h, fuseau Europe/Paris. Les polices distantes sont bloquées pour comparer le même fallback. La comparaison porte sur la structure et les mesures de rendu. Le contenu métier des accueils est masqué dans les captures pour écarter les dates et identifiants dynamiques et les anciennes fixtures potentiellement réelles. Les captures n’attestent donc pas l’identité visuelle pixel par pixel du contenu des cartes. Les tests fonctionnels du candidat couvrent séparément les parcours et les libellés attendus.

## Reproduction et preuves

Depuis le worktree V74, exécuter `HUB_PORT=4181 node server-local.mjs`. Depuis le worktree du sprint, exécuter `npm ci`, `npm run build` et `npm run preview:qa`. Exécuter ensuite `node scripts/quality/compare-v74.mjs`. Le rapport `qa-results/v74/matrix.json` et les 72 captures sont générés localement. Les reproductions de cette intervention se trouvent dans `qa-results/v74-validated/`. Relancer les scénarios métier décrits dans [la recette QA](business-qa.md).

Pour l’essai sur une même origine, garder les deux serveurs ouverts et exécuter `node scripts/quality/check-pwa-upgrade.mjs`. L’essai utilise un proxy local de recette et des données fictives. Pour un contrôle natif, ouvrir la prévisualisation protégée dans Safari sur iPhone, ajouter le Hub à l’écran d’accueil, ouvrir l’icône, désactiver le réseau, puis relancer l’application et contrôler la navigation Formateur et la conservation du thème. Reconnecter le réseau, fermer les onglets et la PWA, puis rouvrir pour contrôler la mise à jour. WebKit automatisé émule un appareil et ne vérifie pas cette installation native.

La suite Staffing dépose deux PDF fictifs de contenus distincts, recharge la page, vérifie le dernier dépôt, puis compare les octets téléchargés par l’AMO. Ce contrôle exerce la persistance du document au-delà du DOM courant.

Sur la prévisualisation Vercel, `check-vercel-preview.mjs` vérifie démarrage, routes AMO et Formateur, réglages et persistance en Chromium et WebKit mobile. Chromium vérifie aussi la prise de contrôle du service worker et le rechargement hors ligne. Le script réutilise la session courte de développement Vercel et borne les en-têtes au domaine de prévisualisation.
