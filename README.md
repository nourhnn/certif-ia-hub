# Certif-IA Hub

PWA interne de démonstration pour les opérations Certif-IA et le portail Formateur. Le Hub couvre le staffing assisté, les formations, le cadrage client-first, les agendas, les livrables et le reporting. Les interactions de démonstration sont enregistrées dans le navigateur.

## Démarrage

Node.js 22 et npm.

```bash
npm ci
npm run dev
```

`npm run dev:api` démarre le serveur local sur le port 8787, ciblé par le proxy Vite. La synthèse locale utilise Ollama avec `qwen2.5:3b`. Ce serveur peut également servir `dist/` après un build. Les écrans de démonstration fonctionnent sans Ollama.

## Vérification

```bash
npm run build
npx playwright install chromium webkit
npm run test:e2e
npm audit
```

`build` exécute TypeScript strict, ESLint et Vitest avant Vite. Les commandes `typecheck`, `lint`, `test`, `format:check` et `format` sont aussi disponibles séparément. Démarrer `npm run preview:qa` avant `npm run qa:operations`, `npm run qa:amo` et `npm run qa:staffing`. Voir la [recette métier](docs/quality/business-qa.md).

## Organisation

- `src/` contient l’application Vite, les modules TypeScript, les interfaces classiques en migration et les styles.
- `public/` contient les ressources servies sous leurs URL historiques, dont les trois manifests.
- `api/` et `server/` contiennent la fonction Vercel et les traitements de synthèse côté serveur.
- `tests/` regroupe tests unitaires, Playwright et QA métier.
- `scripts/` contient les outils de développement, de build et de recette.

Voir [l’architecture](ARCHITECTURE.md), les [consignes de contribution](AGENTS.md), les [contrats Data Ready](docs/integrations/integration-contracts.md) et le [bilan Sprint 2](docs/sprints/sprint-2-closure.md).

## Déploiement et limites

Vercel construit `dist/` avec `npm run build` et garde la route `/api/retours-formateur/synthese`. Le worker est généré à la racine du build et enregistré uniquement dans le build de production. Les environnements Vercel et locaux ont chacun leur stockage navigateur.

Les profils et permissions de la démonstration sont simulés. Le stockage navigateur contient les fixtures et les interactions locales. Utiliser des données fictives. Les futurs connecteurs Data Ready sont des contrats et des adaptateurs testés sans appel aux services externes. Le [rapport d’audit](docs/quality/technical-audit.md) précise les conditions d’usage de l’API de synthèse.

## Sprint 3

Voir la [spécification métier](docs/sprints/sprint-3-specifications.md), la [recette](docs/quality/sprint-3-recipe.md) et le [bilan](docs/sprints/sprint-3-closure.md). La synthèse du retour formateur est disponible via Ollama en local. La version hébergée propose la rédaction et la relecture manuelles.
