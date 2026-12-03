# Architecture de Certif-IA Hub

```text
.github/workflows/          contrôles GitHub Actions
api/retours-formateur/      route HTTP Vercel
server/                     validation et préparation de la synthèse
public/
  assets/                   branding, variantes d’icônes et charte accessible dans l’UI
  *.webmanifest             variantes d’installation aux URL historiques
scripts/
  build/                    artefacts classiques et service worker
  development/              serveur local, proxy Vite et Ollama
  quality/                  inventaire du code et comparaison avec V74
src/
  app/                      démarrage, ordre des scripts et routage des dialogues
  components/               primitives, icônes, dialogues, navigation et shell
  core/                     état UI, routes hash, événements et pipelines
  data/
    demo/                   fixtures fictives et migrations du format V1
    integrations/           validation, mappings, rapprochement et erreurs
    providers/              Demo Provider et API Provider injecté
    repositories/           contrats de lecture et requêtes sur les projections
    storage/                accès versionné au stockage local
  domain/                   modèles, règles, intégrité, dates et KPI
  features/
    agenda/                 navigation, agenda et calendrier Formateur
    clients/                annuaire et fiche client
    dashboard/              accueil AMO
    deliverables/           livrables, dépôts et IndexedDB
    feedback/               retours de fin de journée
    formations/            dossiers et sessions
    planning/               planning global
    reporting/              Monthly, exports et KPI
    scoping/                cadrage AMO et Formateur
    search/                 recherche et filtres de listes
    settings/               thème, icône et charte
    staffing/               parcours de staffing assisté
    trainer-portal/         missions et profil du formateur
    trainers/               annuaire, profils et observations internes
  legacy/                   pont de rendu et extensions transversales
  styles/                   fondations, thème Atelier, features, cascade responsive
  utils/                    fonctions techniques partagées, dont l’échappement HTML
  main.ts                   point d’entrée Vite
tests/
  unit/                     Vitest
  e2e/                      Playwright sur le build
  qa/                       scénarios métier historiques
docs/
  architecture/             historique et modèle
  integrations/             propriété des champs et contrats API
  quality/                  audits et recettes
  sprints/                  bilan et préparation de la PR
```

À la racine, `index.html` porte le shell statique, les liens CSS et l’entrée Vite. Les configurations npm, TypeScript, Vite, ESLint, Prettier, Playwright, EditorConfig, Git et Vercel restent accessibles à leurs outils. README, ARCHITECTURE et AGENTS orientent les contributeurs.

## Flux

```mermaid
flowchart TD
    HTML[index.html] --> App[Entrée Vite]
    App --> Core[État, navigation et pipelines]
    App --> Compat[Scripts classiques]
    Core --> Compat
    Compat --> Features[Parcours AMO et Formateur]
    Features --> Components[Composants réutilisables]
    Features --> Provider[Repositories et fournisseurs]
    Features --> Storage[Stockage V1 et IndexedDB]
    Provider --> Domain[Règles et modèles métier]
    Provider --> Demo[Fixtures]
    Provider -. transport injecté .-> Backend[Futur backend authentifié]
    Features --> API[Route synthèse Vercel]
    API --> Server[Validation et sélection extractive]
```

## Frontières et conventions

Utiliser des noms de fichiers en kebab-case, des fonctions en camelCase et des types en PascalCase. Importer le module qui porte la responsabilité. Les modules TypeScript du domaine utilisent uniquement des utilitaires sans DOM et les autres règles du domaine. Les interfaces UI utilisent les composants, le domaine et les contrats de lecture. Les adaptateurs de fournisseurs dépendent des modèles et contrats, sans dépendance au rendu. Le serveur ne charge jamais le bootstrap navigateur.

L’état de navigation reste distinct des données enregistrées. Les liens `#/interne/…` et `#/formateur/…` sont restaurés au démarrage puis sur `hashchange`. Les pipelines préservent l’ordre d’enregistrement des extensions. Les actions HTML classiques passent encore par un assemblage de fonctions globales. La liste [classic-scripts.ts](src/app/classic-scripts.ts) est la référence commune du chargeur et du build.

Le pont `window.Hub*` publie des fonctions TypeScript aux scripts classiques. `hub.js` détient le cycle de vie, le stockage historique, le rendu des pages et les wrappers d’actions historiques. Le bootstrap, le routage des dialogues, la navigation de calendrier, le thème, la recherche et les règles de cartons ont des points d’entrée TypeScript. Les renderers de modale restent dans la fonctionnalité propriétaire et sont sélectionnés selon le rôle simulé. Les renderers HTML, gestionnaires inline et certains workflows restent à convertir. Pour retirer une globale, migrer ses appels classiques et HTML, exécuter les recettes des deux rôles, puis retirer l’export du pont.

Le Demo Provider lit le même état en mémoire que les parcours historiques. Le fournisseur API prend un transport injecté compatible avec les huit repositories. Une migration progressive des lectures évitera une double source de données. Le stockage historique conserve ses clés, sa version V1 et ses migrations. Les adaptateurs normalisent et valident les projections fictives, et le rapprochement pur prépare les décisions d’import. Le [contrat des intégrations](docs/integrations/integration-contracts.md) couvre les écritures et permissions du futur backend.

## PWA et CSS

Vite copie `public/` et assemble les 15 feuilles dans l’ordre HTML. Les ressources et manifests conservent leurs URL. Le plugin de build valide la syntaxe des scripts classiques, les copie, puis génère le worker et le précache depuis les fichiers réellement émis. Le nom du cache dépend du contenu et des chemins. Le worker ne met pas en cache les API. Son activation supprime les précédents caches du Hub.

Conserver l’ordre décrit dans [les styles](src/styles/README.md). Les règles partagées vont dans les fondations ou la couche de composants. Les règles propres à un parcours sont rangées dans `features/` CSS. Le thème Atelier reste l’autorité visuelle. Les anciennes règles mobiles et les sélecteurs de surcharge restent à réduire par comparaison de rendu.

## Vérification

Les tests unitaires couvrent modèles, calculs, stockage, adaptateurs et pipelines. Les tests navigateur couvrent le cycle de démarrage, les rôles, les routes et le hors ligne Chromium. Les suites métier continuent de contrôler les opérations, le staffing et les interfaces responsive. Le [rapport V74](docs/quality/v74-recipe.md) décrit les preuves et limites de la comparaison.

## Parcours métiers du Sprint 3

L’application conserve le même stockage de démonstration. La projection des propositions, les délais, la criticité et les règles de dépôt vivent dans `src/domain/`. L’interface utilise ces fonctions à travers le pont existant. Le moteur de notification enregistre les transitions dans l’état métier local et recalcule les échéances au démarrage. Voir [le modèle](docs/architecture/data-model.md) et [l’implémentation](docs/sprints/sprint-3-implementation.md).
