# Sprint 2 · Refactoring et architecture Data Ready

## Bilan

Le sprint démarrait à 13/20 sur `f78751d`, face à V74 `59eae49`. Le nouveau build est reproductible, le dépôt est réorganisé et le remplacement progressif du pont JavaScript se poursuit par fonctionnalité. La recette locale compare V74 et le build Vite. La validation distante et la décision sur la synthèse hébergée et les versions historiques conditionnent la clôture.

## Travaux et commits

| Commit | Périmètre |
|---|---|
| `56e4a2a` | Lockfile npm, installation CI reproductible et cache npm |
| `fbfdc62` | Réorganisation, TypeScript, CSS, PWA générée, tests et outils de recette |
| Documentation et recette finale | Contrats de données, audits, règles de contribution, preuves et état du sprint |

- Le dépôt passe de dossiers `assets`, `e2e`, `qa`, `lib` et scripts de build/serveur à la racine à des responsabilités identifiables dans `public`, `tests`, `server` et `scripts`. Voir [l’arborescence et les flux](../../ARCHITECTURE.md).
- `hub.js` passe de 551 lignes environ à 201. Le cadre des dialogues, la navigation de calendrier, la persistance du thème, les contrôles de recherche et les règles de cartons utilisent désormais des modules TypeScript. Les renderers classiques propres aux fonctionnalités ont rejoint leurs dossiers. Les gestionnaires et le dispatch encore nécessaires au pont restent identifiés.
- La cascade conserve l’ordre et le bundle de la V74 refactorisée. Le bloc CSS dupliqué est consolidé. La [recette V74](../quality/v74-recipe.md) détaille les comparaisons et les limites.
- L’[audit technique](../quality/technical-audit.md) couvre les 10 dépendances directes, le lockfile, les globales et la sécurité. L’[audit des branches](../quality/branch-audit.md) couvre 24 références et 20 PR. Les [contrats Data Ready](../integrations/integration-contracts.md) précisent la propriété des champs, les droits et les règles de synchronisation proposées.

## Contrôles locaux

| Contrôle | Résultat |
|---|---|
| `npm ci` et `npm audit` | Installation réussie. 0 vulnérabilité signalée. |
| TypeScript strict et ESLint | OK. 0 erreur, 0 avertissement ESLint. |
| Vitest et Vite | 97 tests réussis, build terminé. |
| Playwright | 9 réussis sur Chromium et WebKit mobile. Le scénario offline Chromium est exclu sur WebKit par sa définition existante. |
| Operations | 13 scénarios réussis. |
| AMO et Staffing | Interactions métier réussies. Six largeurs contrôlées dans les deux thèmes pour chaque suite. |
| V74 | 288 paires, 576 ouvertures de routes et 72 captures masquées. Débordement Monthly à 768 px préexistant. |
| PWA | Installation du worker Chromium, rotation V74 → Vite, état métier V1, thème, trois manifests et leurs icônes, démarrage puis rechargement hors ligne contrôlés. |

CI initiale de référence : [run 47004379662](https://github.com/nourhnn/certif-ia-hub/actions/runs/47004379662). Production : [V74](https://certif-ia-hub.vercel.app/). Le brouillon de PR reflète les résultats distants dès leur disponibilité.

## État des vingt étapes

| Étape | Validation ou preuve |
|---|---|
| 2A.01 | Validée en local. Lockfile, inventaire reproductible et audit technique. |
| 2A.02 | Recette structurelle comparée et captures remises. La couverture visuelle du contenu des cartes et les états d’accessibilité détaillés restent incomplets. |
| 2A.03 | Validée avant intervention. Branche `refactor/typescript-vite`. |
| 2A.04 | Validée avant intervention. Architecture actualisée. |
| 2A.05 | Validée avant intervention. Build local reconfirmé. |
| 2A.06 | Validée avant intervention. Couverture stricte élargie aux outils et tests. |
| 2A.07 | Découpage et migration substantiels. Les renderers classiques, le dispatch de modales et des gestionnaires de cycle de vie continuent d’utiliser le pont. |
| 2A.08 | Consolidation ciblée validée par bundle identique et captures. Les tokens historiques et les règles de surcharge résiduelles sont justifiés dans l’audit. |
| 2A.09 | Validée avant intervention. ESLint passe sans avertissement. |
| 2A.10 | Validée. Audit comparatif des branches et des déclarations historiques. |
| 2A.11 | Validée avant intervention. README, architecture et consignes de contribution actualisés. |
| 2A.12 | Recette locale verte. Prévisualisation du nouveau commit et installation physique à confirmer. |
| 2B.01 | Validée avant intervention. Modèle métier et intégrité des relations. |
| 2B.02 | Validée avant intervention. Fixtures isolées. |
| 2B.03 | Validée avant intervention. Huit repositories. |
| 2B.04 | Validée avant intervention. KPI métier reconfirmés par les tests. |
| 2B.05 | Validée pour le périmètre Data Ready. Matrice de propriété, autorisations, pagination, erreurs et arbitrages documentés. |
| 2B.06 | Validée avant intervention. Adaptateurs de données normalisées. |
| 2B.07 | Validée avant intervention. Moteur pur, conflits et reprises bornées. |
| 2B.08 | Validée avant intervention. Fournisseurs interchangeables testés. |

## Conditions avant promotion et suite

La synthèse hébergée nécessite une décision explicite sur l’accès et le quota, et l’ancienne fixture nécessite une décision sur les versions publiques qui la contiennent. Le test iPhone réel reste à réaliser selon [la procédure de recette](../quality/v74-recipe.md). Le report de ces points est visible dans le statut du sprint.

Pour la suite, conserver un périmètre de migration par fonctionnalité et remplacer progressivement les appels globaux par des dépendances chargées explicitement. Les premiers connecteurs réels devront confirmer la correspondance des champs et la politique de conservation avant mise en service. Les arbitrages métier sont listés dans les contrats Data Ready.
