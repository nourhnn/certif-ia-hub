# Sprint 3 · Bilan de livraison

Base `8cf2af3`. La branche `feat/sprint-3-business-workflows` est proposée dans la [PR brouillon #22](https://github.com/nourhnn/certif-ia-hub/pull/22), empilée sur le Sprint 2. Les étapes 3.01 à 3.05 disposent de preuves pour le prototype. Les étapes 3.06 et 3.07 restent ouvertes pour les validations ou fonctions indiquées ci-dessous.

| Étape | État | Périmètre restant |
|---|---|---|
| 3.01 | Validée | Projection par destinataire, historique repliable et accès direct testés. |
| 3.02 | Validée | Paliers, J0, expiration, relances et renouvellement vérifiés. Seuils proposés centralisés. |
| 3.03 | Validée localement | Envoi individuel et groupé, dernière place, répétition, candidature et remplacement jusqu’à l’affectation vérifiés. La concurrence distribuée dépend du backend. |
| 3.04 | Validée | Suggestion après envoi et déclaration manuelle testées. |
| 3.05 | Validée | Cadrage multisession, sélection, note, correction et validation AMO vérifiés. La disponibilité client reste confirmée manuellement. |
| 3.06 | Partielle | Calendrier, report de session, escalade et annulation partielle vérifiés. Recetter la clôture totale et l’ensemble des règles de reconfirmation au niveau formation. |
| 3.07 | Partielle | Fichier, lien, texte, historique et réouverture vérifiés. Achever les cas du socle commun, la déduplication du support partagé et la recette vocale. |

TypeScript, ESLint et build réussissent. La recette locale exécute 119 tests unitaires, 21 Playwright et les suites Operations, AMO et Staffing. Un scénario Playwright hors ligne reste réservé à Chromium. Les comparaisons locales et limites figurent dans la [matrice des 50 contrôles](../quality/sprint-3-recipe.md). La recette iPhone physique reste à exécuter.

La production V74 reste la référence publiée. La branche neutralise les appels externes de la synthèse de démonstration. La mise en service d’une synthèse distante nécessitera identité serveur, autorisation et quotas. L’exposition historique de l’ancienne fixture reste à arbitrer séparément. La branche conserve les URLs et clés de stockage. La concurrence multi-utilisateur et les notifications hors application dépendront du backend.
