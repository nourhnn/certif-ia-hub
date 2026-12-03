# Sprint 3 · Spécifications

La [fiche Sprint 3](https://app.notion.com/p/42ac6d0eb96e81a29217dddf82a9ac1e) porte les décisions fonctionnelles des étapes 3.01 à 3.07.

| Étapes | Décisions |
|---|---|
| 3.01–3.04 | Brouillons AMO uniquement. Envoi individuel ou groupé autorisé par une personne. Affectation après acceptation valide, avec contrôle de capacité et de disponibilité. Candidature de remplacement facultative et sans réservation. Refus possible sans motif. WhatsApp disponible après envoi, copie et déclaration manuelle. |
| 3.05 | Un cadrage par formation à J-14 du premier jour. L’AMO choisit les participants et le responsable du compte rendu. Confirmation client d’un seul créneau. Compte rendu attendu le jour même, puis validation AMO. Dérogation programme justifiée et historisée. |
| 3.06 | Jours calendaires en Europe/Paris. Criticité progressive, persistance des alertes, destinataires ciblés, escalade AMO. Conservation des acquis et des événements lors des reports et annulations. |
| 3.07 | Socle et demandes complémentaires. Rattachement formation, session ou affectation. Note de dépôt obligatoire. Validation selon le type. Versions persistées, verrouillage après validation et réouverture réservée à l’AMO. |

## Paramètres de recette

Les paliers d’expiration (120, 72, 48, 24, 12 et 4 h), fractions de relance (50 % et 75 %), seuil J-3 et rappel de cadrage à 18 h sont proposés. Ils sont centralisés dans `src/domain/workflow-policy.ts`. Un envoi J0 requiert un délai saisi par l’AMO et strictement inférieur à l’heure de début. Aux changements d’heure, une heure de Paris inexistante est rejetée et une heure répétée est interprétée selon sa première occurrence.

Voir les [changements effectivement intégrés](sprint-3-implementation.md) et la [matrice de recette](../quality/sprint-3-recipe.md).
