# Atelier V2

Le logo, la palette Certif-IA et les points d’entrée de navigation restent ceux d’Atelier. Les variants clair et sombre utilisent la préférence du Hub. Les surfaces de travail favorisent le contenu tandis que les couches flottantes conservent une ombre.

| Décision | Mise en œuvre | Emplacement | Couverture |
| --- | --- | --- | --- |
| Évolution maîtrisée | Styles dans la cascade existante, sans framework additionnel | `themes/atelier.css` | Captures avant/après |
| Navigation violette | Sélection unique et fond violet discret | `components/navigation.ts`, Atelier | E2E Chromium et WebKit |
| Cartes hybrides | Carte standard plate, ombre de superposition | Atelier | Captures et styles |
| Arrondis iOS | 12 px champ, 20 px carte, 28 px dialogue | `foundation/tokens.css` | 20 px retenus pour la densité des cartes |
| Boutons capsules | Actions communes et focus visible | Atelier | Les variantes métier locales conservent une partie de leur cascade |
| Police système | `system-ui` puis fallbacks natifs | Tokens, Atelier | E2E |
| Densité adaptative | 16 px AMO, 24 px Formateur sur cartes standard | Atelier | Captures, exceptions compactes conservées |
| Champs hybrides | Surface douce, bordure visible, invalidité explicite | Atelier | Champs partagés, audits de libellés historiques à poursuivre |
| Segmented control | Panneau partagé, sélection, scroll horizontal | Atelier, `.tabs` | Groupes de filtres natifs. Variantes métier locales à inventorier en détail |
| En-têtes contextuels | Icône de module, titre et contexte existant | `components/shell.ts` | Les sous-titres ne sont pas tous dynamiques |
| Badges hybrides | Texte, glyphe et couleur sémantique | `components/status-badge.ts` | Familles confirmées par tests, variantes locales encore présentes |
| KPI analytiques B | Formats et états partagés, historique fourni et contextualisé | `components/analytical-kpi.ts`, `kpi-format.ts` | Pas de série inventée dans les vues |
| Iconographie hybride | Glyphes SVG existants, statut, module et navigation | `components/icons.ts` | Noms accessibles sur les contrôles vérifiés |
| Animation B | 210 ms, courbe de décélération, translation de 6 px | Atelier, tokens | Modal et reduced motion vérifiés dans les deux moteurs |

## Référence visuelle et utilisation

- Primitives de dimensions dans `foundation/tokens.css`. Le pas suit 4, 8, 12, 16, 24, 32 et 48 px. Les cibles tactiles principales visent 44 px.
- La marque conserve les couleurs Atelier. Les accents sur fond doux, les textes et les bordures des champs sont exprimés en tokens sémantiques. Les six palettes de badge définissent chacune un premier plan et un fond pour les deux thèmes.
- Texte courant 14 px, titres de page 24 à 28 px et 650, titres de cartes 16 px et 600. Les indicateurs utilisent des chiffres tabulaires.
- Pour afficher un statut, appeler `badge(label)` avec le libellé métier. Afficher `badge('En retard')` à côté du statut métier lorsque les deux sont pertinents. Les libellés inconnus sont échappés et utilisent la famille neutre.
- Pour les notes, employer `formatKpi(value, 10)` ou `formatKpi(value, 5)`. Une évolution suppose des périodes comparables et une base non nulle. Un graphique exige une série d’au moins deux mesures finies et une description textuelle.
- Pour un groupe de filtres, conserver des boutons et un état `aria-pressed`. Les libellés de champ restent visibles. Associer l’erreur au champ concerné. Dans un dialogue, placer l’en-tête ou l’action initiale avant la saisie et vérifier le retour de focus.
- Utiliser des capsules pour les actions textuelles et réserver l’ombre aux couches transitoires. Conserver les confirmations métier. Nommer les actions iconographiques.

## Catalogue local

Lancer `npm run dev` puis ouvrir `/scripts/development/design-system.html`. Le catalogue utilise les styles et composants de l’application avec des exemples fictifs. L’entrée de production Vite compile uniquement `index.html`.

## Migration

Réduire les anciennes variantes lors de la migration de leurs appelants. Les classes, transitions et formats encore utilisés par le legacy restent en place. Ne pas remplacer un état du domaine pour obtenir une couleur. Les mesures de contraste ciblées ne valent pas audit WCAG intégral.
