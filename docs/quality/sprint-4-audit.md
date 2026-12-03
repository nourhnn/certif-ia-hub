# Inventaire avant intervention

Référence `6924249`, PR 22 empilée sur le Sprint 2. Les données de démonstration et les routes hash servent de référence visuelle.

| Emplacement | Avant | Cible | Migration et risque |
| --- | --- | --- | --- |
| Shell, extension mobile, cadrage | Accueil et cadrage actifs sur desktop. Plus peut s’ajouter à l’onglet courant sur mobile. | Entrée courante calculée depuis la route | Déplacer le cadrage dans le menu partagé. Vérifier les liens directs et les retours. |
| Fondations, Atelier, surcharges mobiles | Polices et rayons répétés, traits d’onglets, surfaces distinctes | Tokens Atelier, boutons capsules et groupes segmentés | Consolider dans les feuilles existantes. Vérifier les petits écrans et les cibles. |
| Cartes opérationnelles et portail | Cartes de densité variable, relief hérité | Densités par espace, cartes plates | Garder les accents métier et les variantes compactes. |
| Livrables, staffing, cadrage | Couleurs heuristiques et badges locaux | Familles sémantiques et icônes | Conserver les états persistés. Vérifier les deux thèmes. |
| Dashboard, Monthly et profils | Formats locaux et unités posées dans les vues | Formateurs français et chiffres tabulaires | Garder les calculs, périmètres et protections des notes. |
| Modales, feuilles mobiles, champs | Focus initial spécifique à la recherche, transitions hétérogènes | Focus modal et retour à l’action, mouvements réduits | Tester les réaffichages pendant la saisie et les visibilités. |
| Monthly à 768 px | Débordement connu du Sprint 3 | Défilement dans les zones de données | Contrôler que les colonnes restent consultables. |

## Corrections de libellés et répétitions

| Écran | Avant | Après | Risque vérifié |
| --- | --- | --- | --- |
| Shell AMO | Démonstration répété dans la barre et les mentions de profil | Mention portée par le contexte de démonstration existant | Aucun changement de route ou de permission |
| Livrables Formateur | Retard visible dans le contexte en plus du badge | Retard affiché séparément du statut métier dans le groupe de badges | Test du même livrable depuis les deux espaces |
| Fiche session | Identifiants d’affectation et de proposition dans des lignes sans action sur cet identifiant | Libellés métier et état conservés | Tests Sprint 3 de consultation et modification des sessions |
| Cadrage et fiabilité | API à connecter et numéro de grille | Indisponibilité expliquée dans la démo, grille proposée | Actions et capacités existantes conservées |

L’inspection Chromium des états initiaux de 15 routes, à 320 et 1440 px, relève un titre principal par vue, aucun bouton sans nom détecté dans le contenu principal et aucun champ sans association accessible. La vérification inclut les premiers boutons primaires et secondaires visibles lorsqu’ils sont présents. Les états ouverts et les textes incorporés aux composants historiques nécessitent une revue complémentaire.
