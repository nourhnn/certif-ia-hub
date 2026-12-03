# Modèle métier — Sprint 2B
Les identifiants locaux existants restent stables. Les références externes sont distinctes et ne remplacent pas les IDs métier.

| Entité | Identifiant | Relations |
|---|---|---|
| Client | string | 1-N formations |
| Formation | string | clientId, 1-N sessions |
| Session | number | formationId |
| Formateur | number | propositions, affectations, disponibilités |
| Proposition | string | sessionId, trainerId |
| Affectation | string | sessionId, trainerId, proposalId optionnel |
| Livrable | string | formationId, sessionId, trainerId optionnel, versions |
| Évaluation | assignmentId | affectation |
| Retour | sessionId + trainerId + day | session, formateur |
| Disponibilité | string | trainerId |

Les sessions sont la référence des liens formation/session, la liste sessionIds historique reste compatible. Une affectation n'est pas une proposition. Les évaluations et les documents ne sont pas assimilés aux entités de staffing. Les contrôles d'intégrité sont diagnostiques, pas des migrations destructives.

Le fournisseur local et les repositories sont des interfaces de lecture asynchrones. Les écritures existantes restent dans le stockage V1 ; aucun fournisseur API réel n'est activé. Les restrictions d'accès réelles devront être appliquées côté serveur.
