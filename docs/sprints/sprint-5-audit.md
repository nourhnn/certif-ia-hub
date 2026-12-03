# Sprint 5 · Audit et première livraison UX/UI

Référence technique `0b9777709d2f25a396bc4adbeda9553b0597825b`. La PR #23 porte le Sprint 4. La branche du Sprint 5 part de ce commit. Références de conception [Notion](https://app.notion.com/p/42ac6d0eb96e8102b6dde3f174378479) et `maquette-hub-certifia.html`.

| Décisions | Écart constaté et résultat de la première livraison | Suite |
| --- | --- | --- |
| 1–3 | Les composants Atelier restent en place. La sidebar s'adapte au thème. Le démarrage suit le système lorsque le réglage est automatique. Le dock AMO suit l'ordre de la maquette avec Staffing en accès direct et Livrables dans Plus. Le dock Formateur donne accès à Missions et Livrables. À faire et Profil restent accessibles. | Comparer les en-têtes et dispositions de chaque écran. |
| 4–8 | Le Monthly garde ses indicateurs et signale une période vide. Les actions principales restent en capsule et les outils de gestion utilisent un rayon modéré. Les cartes de prochaine session et prochaine mission sont déjà présentes. | Revue des onglets, des cartes et des KPI mobiles. Inter reste à intégrer sur laptop. |
| 9–11 | Le planning AMO propose des filtres repliables avec cinq agendas formateur au maximum. Semaine et Jour affichent des rangées horaires sur laptop et une liste chronologique sur mobile. Les sessions restent ouvrables. Une déclaration partielle indique les intervalles non couverts. Le détail de compatibilité et le contrôle humain de l'envoi existaient déjà. | Représenter les chevauchements et durées par couloir. Vérifier les pauses et la couverture issue du calendrier connecté. Le dernier critère du barème existant utilise l'historique de missions. Le remplacer par la satisfaction requiert une règle pour les données absentes. |
| 12–14 | La matrice AMO et les dossiers mobiles utilisent les mêmes livrables. Le cadrage Formateur simplifie le passage de la liste à la fiche et au dépôt. L'AMO dispose déjà des quatre étapes consultables. Le Formateur peut regrouper ses livrables par client et filtrer les dépôts à traiter. | Consolider les exceptions de dépôt. |
| 15–16 | Les fiches restent distinctes et les observations internes sont réservées au rôle AMO. Le stockage des observations ne prend pas en charge les mentions ni les tâches liées. | Harmoniser les fiches et définir le stockage et les permissions du composeur. |
| 17–18 | Le centre distingue les notifications à suivre des informations. Les mécanismes de suppression et d'annulation sont réutilisés. La recherche regroupe les résultats et s'affiche en plein écran sur mobile. Les requêtes repartent du catalogue propre au rôle et les derniers résultats sont revalidés. | Étendre la recette des permissions et de la navigation clavier. |

Les rôles du Hub sont simulés. Les tests navigateur couvrent Chromium laptop et WebKit mobile émulé. Une recette sur iPhone physique reste nécessaire.

## Recette du lot

- Installation propre avec le lockfile sous Node 22. TypeScript, ESLint, 130 tests Vitest et build Vite réussis.
- 51 scénarios Playwright réussis. Le scénario PWA hors connexion est réservé à Chromium et ignoré dans WebKit. Les tests ajoutés couvrent les filtres du planning dans les deux tons, le thème automatique et la recherche selon le rôle.
- QA Operations, QA AMO et QA Staffing réussies sur le build local. Les parcours Formateur ont été contrôlés dans les deux tons de 320 à 1440 px. La QA Operations inclut les notifications, le staffing, les livrables et la confidentialité du profil.

## Deuxième livraison

- En Semaine et Jour, les événements sont placés sur une échelle commune. Les chevauchements occupent des couloirs distincts. Les créneaux très courts bénéficient d'une hauteur minimale de lecture. La liste chronologique reste disponible sur mobile.
- Inter 4.1 est servie localement à partir de 901 px et précachée avec les autres ressources PWA. La licence SIL OFL est livrée avec la police. Sur mobile, le Hub conserve la police système.
- Les onglets de la fiche Formateur défilent horizontalement et la sélection est soulignée. La recherche permet de parcourir les résultats avec les flèches et de revenir au champ.
- Le dépôt présente dès l'ouverture les champs et les formats correspondant au premier mode autorisé. La note obligatoire par défaut et les validations du Sprint 3 restent en vigueur. Les exceptions par type restent à arbitrer.
- Recette locale réussie. 131 tests Vitest, 51 scénarios Playwright et les suites Operations, AMO et Staffing passent. Le scénario hors connexion est réservé à Chromium.

## Troisième livraison

- Les fiches Formateur et Client donnent accès aux coordonnées et liens renseignés. Les actions affichent des cibles circulaires sur mobile.
- L’AMO dispose d’un composeur dédié aux observations, en dialogue sur laptop et plein écran sur mobile. Une observation peut être liée à une formation du formateur et porter un suivi interne avec échéance, qui se termine depuis l’historique de la fiche. Les cartons et bonus conservent leur parcours. Les mentions, pièces jointes et intégrations à un gestionnaire de tâches restent à traiter.
- Recette locale réussie. 131 tests Vitest, 53 scénarios Playwright et les suites Operations, AMO et Staffing passent. Le nouveau scénario contrôle la persistance, la clôture du suivi et l’absence de l’observation sur le portail Formateur. Le contrôle se fait sur des rôles simulés.

## Quatrième livraison

L’AMO peut rendre la note facultative lors de la création d’un livrable complémentaire. La note reste obligatoire par défaut, y compris pour les livrables existants. La configuration des formats et la validation AMO continuent de s’appliquer. La recette vérifie la persistance de cette exception et le dépôt d’un lien sans note sur les deux navigateurs. 131 tests Vitest, 55 scénarios Playwright et les trois suites métier passent localement.

Les règles standard par type restent à confirmer. La reprise couvre aussi les pièces jointes et mentions du composeur, le barème de staffing, la comparaison finale à la maquette et l’iPhone physique.

## Cinquième livraison

Le composeur AMO accepte une pièce jointe par observation, avec les formats bureautiques et image du Hub et une limite de 12 Mo. Le fichier est conservé dans le navigateur et téléchargeable depuis l’historique de la fiche. Le téléchargement est contrôlé à l’ouverture et après la lecture du fichier. La recette vérifie le téléchargement après rechargement et l’absence de la pièce jointe côté Formateur sur les deux navigateurs. 131 tests Vitest, 55 scénarios Playwright et trois suites métier passent localement.

## Sixième livraison et comparaison

- Le barème de compatibilité suit l'arbitrage 40/30/15/15. La satisfaction est la note de formation moyenne des missions terminées. Une donnée absente laisse le total indisponible. Le contrôle humain de l'envoi reste en vigueur.
- Le cadrage et le retour acceptent une note seule. Le support demande une note et un document, par fichier ou lien autorisé. Les photos demandent un fichier et la note est facultative. Les livrables complémentaires conservent leurs options. Les versions existantes et la validation AMO sont conservées.
- Le raccourci de mention insère `@` au curseur, comme dans la maquette. La démonstration n'a pas d'annuaire interne pour résoudre une mention vers un compte et déclencher une notification.
- Les accueils mobiles affichent la semaine et l'aperçu session ou mission avant les actions prioritaires, à partir des données existantes.
- Comparaison de 19 écrans à 390 et 1440 px, en clair et sombre sous Chromium. Sur les 76 paires, les deux titres sont présents et aucun débordement horizontal de la page Hub n'a été mesuré. Les captures ciblées montrent des écarts de composition, dont la fiche Client à deux colonnes au lieu des onglets de la maquette. Les jeux de données diffèrent et le cadrage Formateur suit la règle de visibilité des rendez-vous confirmés du Hub.
- Recette locale réussie. 133 tests Vitest, 56 scénarios Playwright et trois suites métier passent. Les deux scénarios ignorés correspondent aux contrôles propres à Chromium ou WebKit mobile. L'installation PWA et les gestes sur iPhone physique, ainsi que l'agenda connecté réel, restent à valider.

## Candidat de publication

La fiche Client reprend l’organisation en onglets de la maquette. Formations conserve ses filtres et l’équipe mobilisée. Interlocuteurs, Documents, Notes et Entreprise s’appuient sur les données du Hub. L’onglet Notes présente les observations AMO déjà rattachées aux formations du client.

La recette finale locale passe avec 133 tests unitaires, 58 scénarios Playwright et les trois suites métier. La mise à niveau PWA depuis la version de production V74 a été vérifiée sur une même origine, y compris le stockage V1, le thème, la rotation du cache, les trois manifests et le rechargement hors ligne. Les rôles restent simulés. Les connecteurs et mentions nominatives sont reportés. La vérification sur iPhone physique reste à effectuer.

## Correctif de fidélité après retour sur iPhone

- L’en-tête et le dock mobile reprennent les proportions, les pictogrammes et la palette de la maquette. La palette Atelier est rapprochée de la référence dans les deux tons.
- Le planning mobile place le sélecteur d’agendas, les commandes de période et les vues au-dessus des sept journées en mode Semaine. Une date ouvre le détail du jour. La gestion des conflits reste accessible après le calendrier.
- Le cadrage AMO affiche quatre informations et les actions de fiche. Le retour est dans l’en-tête. Les panneaux Participants et Passation sont repliables. Un scénario WebKit vérifie que la date de passation reste dans la largeur de l’écran.
- 133 tests unitaires, 59 scénarios Playwright et trois suites métier passent localement. Le contrôle automatisé de 76 paires sur 19 écrans n’a relevé aucun débordement horizontal du Hub. Les compositions restent adaptées aux données et aux parcours du Hub. Une validation visuelle complète sur iPhone physique reste ouverte.

## Refonte des fiches Formateur et Client

Les deux fiches partagent une carte d’identité suivie des onglets et de leur contenu. Les actions utilisent des cibles circulaires. Sur mobile, l’identité est centrée et le nom figure dans l’en-tête du Hub. La fiche Formateur présente le NPS, la note de formation, les missions réalisées, la présentation et les coordonnées. Côté Client, les sessions datées sont réparties en deux groupes. Les dossiers et l’équipe mobilisée restent accessibles. Le lien direct d’une fiche Client conserve l’identifiant au rechargement.

Les deux fiches ont été comparées à la maquette à 390 et 1440 px, en clair et sombre. Le contrôle automatisé couvre 76 paires sur 19 écrans et ne relève aucun débordement horizontal de la page. 133 tests unitaires, 61 scénarios Playwright et trois suites métier passent localement.

## Alignement des annuaires et du profil Formateur

- Les annuaires mobiles reprennent les listes par initiale, les lignes compactes et l’ouverture de la fiche en une action. Les filtres et les vues desktop restent accessibles.
- La fiche Formateur sépare les notes AMO dans un onglet. Le profil du portail Formateur reprend la structure de la maquette avec l’identité, les coordonnées, la présentation et les expertises à gauche, puis les indicateurs et les évaluations communicables à droite. Les droits d’affichage et les actions d’édition restent ceux du Hub.
- Le cadre général adopte la largeur de sidebar, le fond du bandeau desktop, les marges et les titres colorés du prototype.
- 133 tests unitaires, 62 scénarios Playwright et les trois suites métier passent localement. Le contrôle automatisé couvre 76 paires sur 19 écrans, sans débordement horizontal constaté. Le contrôle de géométrie ne vaut pas validation visuelle exhaustive. Les compositions propres au Staffing et au Monthly, les variantes de modales et les états secondaires restent à valider contre le prototype.

## Monthly AMO

Le Monthly reprend les quatre indicateurs du prototype et les barres hebdomadaires. Les valeurs sont calculées sur la période choisie, à partir des sessions réalisées, des évaluations et des dépôts datés. Une période sans session affiche un état vide. Les exports et tableaux métier restent disponibles. La recette vérifie une période avec et sans sessions. 133 tests unitaires, 64 scénarios Playwright et trois suites métier passent localement.

## Staffing assisté

Les sessions à staffer apparaissent en lignes datées. La session sélectionnée présente le titre, le client, le jour, les horaires et le lieu en tête du panneau de comparaison. Le lien vers la session est visible au même niveau. Les candidats et les filtres apparaissent en dessous. Les tests de navigation, de préparation des propositions, de remplacement et de confidentialité passent avec la nouvelle composition. 133 tests unitaires, 66 scénarios Playwright et les trois suites métier passent localement.

## Comportement des modales

Les panneaux ordinaires sont centrés sur laptop et s’ouvrent depuis le bas sur mobile. La poignée mobile suit le geste et la fermeture ramène le focus au contrôle d’ouverture. Le composeur AMO reprend le bandeau Annuler, titre et Enregistrer ainsi que le plein écran mobile. Les pièces jointes, le suivi et les règles de visibilité de l’observation sont conservés. 133 tests unitaires, 67 scénarios Playwright et les trois suites métier passent localement. La fermeture par geste est vérifiée dans WebKit mobile émulé.
