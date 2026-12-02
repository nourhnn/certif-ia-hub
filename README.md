# Certif-IA Hub — migration V2 (branche de refactoring)

Prototype PWA AMO / Formateur. La production V74 reste la référence jusqu'à validation de la recette et fusion explicite.

## Installation

Node.js 22 et npm.

```bash
npm install
npm run dev
```

Le serveur Vite affiche l'URL de développement. Pour les API locales simulées, lancer séparément `npm run dev:api`. Le proxy Vite cible le port 8787. Les connecteurs réels ne font pas partie de cette recette.

## Qualité et recette

```bash
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Le build exécute TypeScript, ESLint et Vitest. Playwright démarre le serveur de prévisualisation du build sur le port 4173, puis contrôle Chromium desktop et WebKit mobile. Les scénarios historiques QA restent disponibles : voir qa/README.md. Les tests de navigateur ne sont pas inclus dans le build Vercel ; ils sont prévus dans le workflow GitHub Actions.

## Architecture

- src/core : état, routage, navigation, rendu, événements et extensions
- src/domain : types et règles métier
- src/data : fixtures, migrations, stockage, requêtes
- src/components : primitives réutilisables
- src/features : modules fonctionnels en transition
- src/styles : fondations, thème, layouts et styles fonctionnels
- src/legacy : scripts classiques de compatibilité

Voir docs/migration-typescript-vite.md et src/styles/README.md.

## Limites et sécurité

Le rôle AMO/Formateur est une simulation locale, pas une authentification. Les workflows de relance et de staffing sont simulés. Les anciens commits et anciens déploiements ne sont pas purgés par cette migration. Ne pas injecter de données personnelles, clients réels, secrets ou documents privés dans les fixtures publiques. Les API et autorisations serveur restent à auditer avant mise en production réelle.

Les fichiers HTML autonomes historiques ne constituent plus le point d'entrée de cette branche. La validation visuelle et PWA native reste nécessaire.
