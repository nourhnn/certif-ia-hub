# Audit technique du sprint 2

Références initiales du 3 décembre 2026 : production `59eae49`, branche de refactoring `f78751d`. Les contrôles sont exécutés dans un worktree indépendant de la copie de travail précédente.

## Dépendances et build

| Dépendance directe | Fonction |
|---|---|
| vite | serveur de développement et compilation |
| typescript, @types/node | typage de l’application, des outils et des tests |
| vitest | suite unitaire |
| eslint, @eslint/js, typescript-eslint | règles de maintenance et analyse statique |
| prettier | formatage à la demande |
| @playwright/test, playwright | runner navigateur et API importée directement par les suites QA |

Le lockfile npm v3 est versionné. `npm ci` et les trois jobs qui installent les dépendances utilisent cette résolution. L’audit du lockfile compte 194 dépendances de développement résolues, dont 53 optionnelles, et zéro vulnérabilité signalée à la date du contrôle. Le compteur npm « prod 1 » comprend le projet racine, sans dépendance d’exécution déclarée. `npm ls --all` détaille les liens, le lockfile couvre aussi les plateformes hors machine de recette.

L’entrée HTML charge 15 feuilles dans l’ordre documenté, puis `src/main.ts` initialise les ponts TypeScript. `classic-scripts.ts` fixe l’ordre des scripts classiques, des primitives et fonctions de fonctionnalités jusqu’au premier rendu de `hub.js`, puis aux extensions Proposition, Agenda, KPI, Cadrage et Mobile. Vite écrit `dist/`, copie `public/` et les scripts classiques après validation syntaxique, et génère `sw.js` à partir de la sortie réelle. Vercel exécute la route de synthèse séparément de `dist/`. L’ancien double inventaire des scripts et le précache manuel sont supprimés.

## Cartographie des modules et globales

Exécuter `node scripts/quality/module-inventory.mjs > qa-results/modules.json` depuis la racine après avoir créé `qa-results/`. Le rapport JSON comprend chaque import TypeScript local, les cycles trouvés et les noms classiques avec leurs déclarants et références candidates. Il couvre 40 modules TypeScript, zéro cycle statique identifié et 413 déclarations classiques distinctes. Les références classiques sont lexicales et peuvent inclure des homonymes, commentaires ou chaînes. Les appels dynamiques, les attributs inline et les extensions restent à contrôler lors de chaque retrait.

| Pont | Responsabilité | Consommateurs à migrer |
|---|---|---|
| HubDomain | Dates, documents, staffing, KPI, métriques, cartons | Hub classique, fonctionnalités et extensions |
| HubCore | État, routeur, navigation, événements, calendrier, routage des dialogues, thème et interaction de recherche | Hub classique et paramètres |
| HubData | Fournisseur démo et diagnostics d’intégrité | Initialisation du Hub |
| HubDemoData | Fixtures, données de scénario et identifiants historiques | Hub et parcours démo |
| HubStorage | Persistance V1 et encodage | Initialisation, sauvegarde et réinitialisation |
| HubQueries | Requêtes typées sur les listes | Hub et fonctionnalités |
| HubMigrations | Amorçage et mise à niveau des données locales | Initialisation et réinitialisation |
| HubComponents | HTML commun, icônes, menus, dialogues et shell | Hub et primitives classiques |
| HubRender | Pipelines page et rendu | Hub et extensions qui les enveloppent |
| HubExtensions | Pipelines agenda, navigation mobile et règles contextuelles | Hub, agenda et extensions mobile |

`trainerHome` change de fournisseur après l’initialisation de Proposition. `trainerSatisfaction` possède une implémentation antérieure dans AMO Phase 1 et une résolution active dans le Hub. Les deux doublons de déclaration sont conservés avec leur ordre documenté jusqu’à migration des consommateurs. Les relations classiques sont implicitement cycliques à l’exécution, car les renderers appellent des fonctions de l’application qui appellent ensuite les renderers. Les chargements restent déterministes et le graphe d’imports moderne est acyclique.

## CSS, fichiers et assets

La copie identique placée au début de `overrides/extra.css` est retirée et la source reste dans `responsive/base.css`. Le bundle Vite CSS garde la même empreinte, `index-DMceVGQX.css`. L’inventaire initial compte 78 déclarations `!important`, dont 43 dans `extra.css`, 12 dans Cadrage et 12 dans Atelier. La règle dupliquée de réduction du mouvement est consolidée. Les surcharges et tokens historiques restants sont chargés dans l’ordre historique. Modifier les surfaces, la navigation et les règles à spécificité élevée exige des preuves visuelles couvrant leurs états et leurs breakpoints.

La racine ne porte plus de serveur local, worker source, dossiers de tests parallèles ou assets publics. Les PNG d’icônes contrôlés ont des contenus distincts. Les deux variantes d’icônes et leurs manifests sont référencés dynamiquement par les réglages. L’icône historique `certifia-icon.png` demeure publique pour les anciens consommateurs de l’URL. Le PDF de charte est référencé côté réglages et explicitement servi en téléchargement par Vercel. Il doit être traité comme un fichier distribué publiquement. Les autres suppressions de code restent limitées aux duplications démontrées. Voir [l’inventaire des branches](branch-audit.md).

## Sécurité et conditions de publication

- Une fixture client potentiellement réelle, repérée par son identifiant interne, a été anonymisée sur la branche de refactoring. La valeur précédente reste dans `main` V74 et dans l’historique accessible. Aucune valeur n’est reproduite dans ce rapport. Il faut vérifier l’exposition avec le responsable et décider du retrait des déploiements historiques après validation.
- La recherche ciblée de clés Groq, jetons GitHub, clés d’accès AWS et blocs de clés privées dans les changements historiques n’a trouvé aucune correspondance. Aucun fichier `.env` suivi n’a été relevé. Cette vérification par signatures ne couvre pas toute forme de secret ou donnée personnelle.
- Le serveur Vercel n’exporte pas la clé Groq au navigateur. La fonction refuse les méthodes autres que POST, vérifie le type JSON et l’origine si fournie, valide le jour et le texte, limite la taille et la durée de l’appel et renvoie des erreurs bornées. Les réponses utilisent `Cache-Control: no-store`. Le worker exclut `/api/`. Le code ne journalise pas le texte de la requête.
- La vérification d’origine protège une partie des appels navigateur. L’endpoint ne dispose pas d’une identité serveur, d’une autorisation mission ni d’un quota Hub par acteur. Si une clé est configurée et que l’URL est accessible, l’endpoint peut engager des appels coûteux et faire traiter du texte par un prestataire externe. Les rôles simulés ne sont pas un contrôle d’accès. La protection de prévisualisation doit être inspectée séparément.
- Avant promotion, décider entre une synthèse locale pour les démos publiques et un endpoint distant protégé par une identité, une autorisation métier et un quota résilient. Vérifier également l’accès aux anciens déploiements et les conditions de rétention fournisseur. La démonstration actuelle doit rester alimentée par du contenu fictif.

## Corrélation avec la CI

Le [run historique 47004379662](https://github.com/nourhnn/certif-ia-hub/actions/runs/47004379662) correspond à `f78751d`. Les cinq jobs qualité, Operations, AMO, Staffing et audit étaient verts. Voir le [bilan Sprint 2](../sprints/sprint-2-closure.md) et les [contrôles de la PR 21](https://github.com/nourhnn/certif-ia-hub/pull/21/checks) pour les résultats sur le code actuel.
