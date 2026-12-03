# Consignes de contribution

Lire [ARCHITECTURE.md](ARCHITECTURE.md) et le rapport de sprint avant un changement transversal. Partir d’une branche de travail propre et respecter les fichiers locaux existants.

- Placer une fonctionnalité dans `src/features/<nom>`. L’interface de l’espace AMO ou Formateur et ses interactions restent dans cette fonctionnalité.
- Placer un composant partagé dans `src/components/`, une règle métier pure dans `src/domain/`, une intégration dans `src/data/integrations/`, un repository ou un provider dans le dossier dédié de `src/data/`.
- Garder le domaine indépendant du DOM, du serveur, de Vercel, des fixtures et des connecteurs. Le frontend ne doit importer aucun traitement confidentiel de `server/`. Les clients HTTP du futur backend prennent un transport injecté.
- Placer les ressources publiques dans `public/assets/`. Préserver les URL publiques, les manifests, les icônes de variants, la portée du worker et l’ordre de la cascade CSS. Éviter les sources CSS parallèles pour un même composant.
- Ajouter les contrôles unitaires, navigateur et QA à `tests/unit/`, `tests/e2e/` et `tests/qa/`. Utiliser des fixtures fictives et des dates déterministes.
- Préserver les deux rôles, le design Atelier, les cinq onglets mobiles, les thèmes, les parcours existants et les formats persistés. Le staffing exige une autorisation humaine. Le cadrage reste client-first et confirme un seul créneau. Une disponibilité inconnue reste inconnue. Les informations privées et évaluations non publiées restent hors du portail Formateur.
- Utiliser des noms explicites et le TypeScript strict pour le nouveau code. Importer la fonction à sa source et éviter les cycles ou fichiers fourre-tout. Les scripts classiques sont transitoires. Garder la liste de chargement partagée et migrer les appelants vérifiés avant de retirer une déclaration globale.
- Garder les données réelles, secrets, fichiers d’environnement, journaux de production et captures contenant des données privées hors du dépôt.
- Avant un commit de code, exécuter `npm ci` sur une installation propre, `npm run build` et les tests ciblés. Pour un changement d’interface, de stockage, de PWA ou de déploiement, exécuter `npm run test:e2e` et les trois suites QA sur `npm run preview:qa`. Exécuter `npm audit` lors des changements de dépendances.
