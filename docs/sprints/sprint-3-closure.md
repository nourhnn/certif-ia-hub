# Sprint 3 · Bilan de livraison

Base `8cf2af3`. La branche `feat/sprint-3-business-workflows` est proposée dans la [PR brouillon #22](https://github.com/nourhnn/certif-ia-hub/pull/22), empilée sur le Sprint 2. Les étapes 3.01 et 3.04 disposent de preuves complètes pour le prototype. Les autres restent ouvertes pour les validations ou fonctions indiquées ci-dessous.

| Étape | État | Périmètre restant |
|---|---|---|
| 3.01 | Validée | Projection par destinataire, historique repliable et accès direct testés. |
| 3.02 | Partielle | Paliers, J0, expiration et relances vérifiés. Recetter la création d’une nouvelle proposition depuis le parcours de renouvellement. |
| 3.03 | Partielle | Envoi individuel et groupé, affectation, répétition et candidature vérifiés. Recetter le cycle du remplacement jusqu’à la nouvelle affectation et la fermeture explicite sans liste. |
| 3.04 | Validée | Suggestion après envoi et déclaration manuelle testées. |
| 3.05 | Partielle | J-14 et temporalité vérifiés. Couvrir entièrement le cadrage multi-acteur, la correction, les anciens fichiers et la validation AMO. |
| 3.06 | Partielle | Calendrier et annulation de session vérifiés. Recetter report, escalade, cycle complet des alertes et clôture à l’échelle de la formation. |
| 3.07 | Partielle | Dépôt fichier et stockage vérifiés. Achever le socle commun et recetter les autres modalités, la déduplication et la réouverture. |

TypeScript, ESLint et build réussissent. La recette locale exécute 118 tests unitaires, 13 Playwright et les suites Operations, AMO et Staffing. Un scénario Playwright hors ligne reste réservé à Chromium. Les comparaisons locales et limites figurent dans la [matrice des 50 contrôles](../quality/sprint-3-recipe.md). La recette iPhone physique reste à exécuter.

La production V74 reste la référence publiée. La branche neutralise les appels externes de la synthèse de démonstration. La mise en service d’une synthèse distante nécessitera identité serveur, autorisation et quotas. L’exposition historique de l’ancienne fixture reste à arbitrer séparément. La branche conserve les URLs et clés de stockage. La concurrence multi-utilisateur et les notifications hors application dépendront du backend.
