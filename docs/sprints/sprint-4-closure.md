# Bilan du Sprint 4

Le candidat Atelier V2 s’appuie sur le commit stable Sprint 3 `6924249` de la PR 22. La PR 23 cible sa branche, conformément à la dépendance entre les deux sprints. L’organisation et les règles métier existantes sont conservées.

| Étape | État technique | Preuve | Reste à vérifier |
| --- | --- | --- | --- |
| 4.01 Navigation | Validée | Projection unique des routes et tests Chromium/WebKit | Revue exhaustive des cibles hors menu |
| 4.02 Composants | Partielle | Tokens, composants, icônes de titre et catalogue | Variantes historiques, données des en-têtes, formulaires et segments |
| 4.03 Statuts | Validée | Badge partagé, palettes testées, même livrable et deux badges dans les deux espaces | Variantes mineures encore propres à certains écrans |
| 4.04 KPI | Validée pour le prototype | Formats, états, graphes de fixture et garde-fous testés | Les KPI réels restent limités aux séries réellement disponibles |
| 4.05 Répétitions | Partielle | Retrait du doublon Démonstration du shell et du libellé de dialogue technique, des identifiants de session et références internes exposées | Vérification route par route des répétitions et libellés historiques |
| 4.06 Accessibilité | Partielle | Focus de Réglages, reduced motion, douze couples de couleurs | Vérification manuelle de toutes les cibles, libellés et contrastes |

Consulter [les 14 décisions et le catalogue](../architecture/design-system-v2.md), [l’inventaire initial](../quality/sprint-4-audit.md) et [la matrice de recette](../quality/sprint-4-recipe.md).

## Mesures

La référence passe 119 tests unitaires, 33 Playwright et les trois suites métier. Le candidat passe 130 unitaires, 47 Playwright et les trois suites métier locales. Un scénario hors ligne est réservé à Chromium. Les tests WebKit utilisent l’émulation iPhone.

Les captures locales avant/après couvrent 168 vues et 24 captures des réglages par version aux six largeurs, dans les deux tons, sur 14 routes. Six doubles sélections sont observées dans la référence et aucune sur le candidat. Le débordement Monthly à 768 px mesuré à 210 px dans la référence n’apparaît plus. Les captures restent dans `qa-results/sprint-4`, exclu de Git. Le script `scripts/quality/capture-design-system.mjs` permet de les régénérer.

Le bundle CSS compressé passe de 37,44 à 38,76 kB et le JavaScript de 19,12 à 20,28 kB. La médiane locale jusqu’au contenu visible passe de 21 à 23 ms. C’est une mesure exploratoire sur serveur local et navigation hash, sans conclusion de performance en production. Aucune dépendance ajoutée.

## Points ouverts

L’objectif WCAG AA couvre davantage de cas que les vérifications exécutées. Les variantes historiques continuent de cohabiter avec les primitives partagées. L’installation et les gestes sur iPhone physique restent hors de la recette réalisée. Le prototype hérite des limites de permissions, de la synthèse distante désactivée et des risques historiques du Sprint 3. La PR héberge les liens de CI et Preview pour le commit livré.
