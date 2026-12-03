# Sprint 3 · Bilan de livraison

Base `8cf2af3`. La branche `feat/sprint-3-business-workflows` est proposée dans la [PR brouillon #22](https://github.com/nourhnn/certif-ia-hub/pull/22), empilée sur le Sprint 2. Les sept étapes disposent de preuves locales pour le prototype. Le passage à À valider dépend des contrôles distants sur le commit livré. La clôture officielle reste soumise à la validation de Nour.

| Étape | État | Périmètre restant |
|---|---|---|
| 3.01 | Validée | Projection par destinataire, historique repliable et accès direct testés. |
| 3.02 | Validée | Paliers, J0, expiration, relances et renouvellement vérifiés. Seuils proposés centralisés. |
| 3.03 | Validée localement | Envoi individuel et groupé, dernière place, répétition, candidature et remplacement jusqu’à l’affectation vérifiés. La concurrence distribuée dépend du backend. |
| 3.04 | Validée | Suggestion après envoi et déclaration manuelle testées. |
| 3.05 | Validée | Cadrage multisession, sélection, note, correction et validation AMO vérifiés. La disponibilité client reste confirmée manuellement. |
| 3.06 | Validée localement | Calendrier Paris, escalade dédupliquée, reports et clôtures complète et partielle vérifiés. Les alertes hors application dépendent d’un backend. |
| 3.07 | Validée localement | Socle, liste et dossiers, rattachements, déduplication, texte, fichier, lien, audio, validation, historique et réouverture vérifiés. |

TypeScript, ESLint et build réussissent. La recette locale exécute 119 tests unitaires, 33 Playwright et les suites Operations, AMO et Staffing. Un scénario Playwright hors ligne reste réservé à Chromium. Les comparaisons locales et limites figurent dans la [matrice des 50 contrôles](../quality/sprint-3-recipe.md). La recette iPhone physique reste à exécuter.

La production V74 reste la référence publiée. La branche neutralise les appels externes de la synthèse de démonstration. La mise en service d’une synthèse distante nécessitera identité serveur, autorisation et quotas. L’exposition historique de l’ancienne fixture reste à arbitrer séparément. La branche conserve les URLs et clés de stockage. La concurrence multi-utilisateur et les notifications hors application dépendront du backend.
