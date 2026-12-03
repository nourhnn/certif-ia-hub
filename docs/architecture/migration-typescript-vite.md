# Migration 2A — pont de compatibilité

Base V74 : 59eae49cd3ca801d09fccb4078833ff9394e2dc1. Ne pas fusionner avant recette.

`npm install` puis `npm run dev`, `npm run typecheck`, `npm run build`, `npm run preview`. Pour l’API locale, lancer `npm run dev:api` séparément. Vite proxy vers 8787 ; Vercel conserve le dossier api.

Les huit scripts classiques restent chargés dans l’ordre initial, les CSS et ressources originales sont copiés dans dist pour préserver les chemins et le cache. TypeScript strict couvre uniquement les nouveaux modules. Le service worker généré ajoute les bundles et change sa version selon le build. Les données localStorage et IndexedDB restent inchangées. Prévisualisation sur une autre origine = stockage séparé, jamais une migration automatique de données entre domaines.

Prochaines étapes : vérifier installation et build, recette de référence, tester le déploiement preview et le hors ligne, découpler les globales puis déplacer progressivement les modules. Ne pas supprimer les scripts historiques avant preuve de non-régression.

## Premier build et rangement initial

Commit c58bb48 : Vercel READY, TypeScript strict et Vite 6.4.6 compilés. Les scripts historiques sont déplacés à l’identique dans src/legacy, les CSS dans src/styles/legacy. Leur ordre est conservé. Le cache PWA et les chemins de build suivent ces déplacements. Les modules métier ne sont pas encore convertis. Recette navigateur requise avant fusion.

## Extraction des règles métier

Dates, durée, échéances et calculs de notes sont désormais des modules TypeScript utilisés par les scripts historiques via un pont temporaire HubDomain. Le point d’entrée charge les scripts classiques séquentiellement après avoir exposé ces règles. Le service worker est enregistré uniquement en build production. Les données fictives restent à isoler.

## Extraction des données et de la persistance

Les fixtures statiques, scénarios historiques et données d’exemple sont isolés dans src/data/demo/fixtures.ts. Les fonctions de chargement, sauvegarde, copie et réparation d’encodage sont dans src/data/storage/local.ts. Le format version 1 et la clé historique sont conservés. Les migrations dynamiques restent dans hub.js pour le moment. Le client C5 potentiellement réel a été remplacé par un exemple fictif avec le même identifiant : cette modification ne purge ni les anciens commits ni la production V74. La sécurité de l’historique public et de l’API reste à traiter.

## Accès aux entités et initialisation

Les recherches client, formation, session, affectation, retours et identifiants formateurs passent par src/data/repositories/queries.ts. Ce sont des requêtes typées sur les tableaux existants, pas encore des repositories API complets. L’état UI initial se trouve dans src/core/state.ts. Les migrations locales sont isolées dans src/data/demo/migrations.js avec dépendances injectées ; leur conversion TypeScript stricte reste à faire. Les flags de migration et le format local V1 sont conservés.

## Découpage fonctionnel transitoire

Les blocs UI et actions sont extraits à l’identique en scripts classiques dans components/legacy et features/trainers, clients, planning, reporting, feedback, settings. Le chargeur les installe avant hub.js pour rendre les déclarations accessibles à son initialisation. Les dépendances globales restent temporaires ; conversion ES modules/TypeScript et tests navigateur nécessaires. Le build et le précache incluent tous les nouveaux chemins.

## Deuxième découpage des interfaces

Dashboard, formations, staffing, livrables, portail formateur et recherche sont extraits en scripts classiques. Les déclarations sont chargées avant hub.js ; aucune conversion TypeScript de ces interfaces n’est encore revendiquée. Le précache et la copie des fichiers de transition sont adaptés. La recette navigateur reste obligatoire.

## Composants typés et utilitaires

Les fonctions HTML badge, intro, cardTitle, metric, eventButton, progress, mapsUrl, linkSafe, money et escapeHtml sont extraites dans des modules TypeScript avec imports explicites. Le formatage de dates et le début de semaine rejoignent domain/dates.ts. Les fonctions globales ne sont plus que des adaptateurs pour ces règles. Les événements inline restent à migrer. Build et recette à vérifier.

## Typage des migrations et tests automatisés

Les migrations V1 sont désormais typées dans migrations.ts ; les règles de staffing ont un module de domaine explicite. Vitest exécute 14 tests ciblés au build (dates, notes, sessions, échéances, staffing, stockage). Node est limité à la majeure 22. Ces tests ne remplacent pas la recette navigateur et ne démontrent pas à eux seuls la compatibilité des migrations historiques.

## Routage centralisé

router.ts centralise 22 routes, y compris cadrage et tâches mobiles ; navigation.ts gère transitions et restauration du hash. Suppression des deux surcharges de validPages. Une route non autorisée pour le rôle simulé renvoie désormais à son accueil. Ce filtrage est UX et non une autorisation serveur. Les actions HTML inline et les surcharges de render restent à traiter. 11 nouveaux tests Vitest ajoutés.

## Moteur de rendu et événements

core/render.ts fournit deux pipelines d’extensions, avec ordre de composition identique aux anciennes surcharges : présentation, KPI, cadrage ; extension de contenu mobile. Les fonctions render et pageContent ne sont plus réassignées. core/events.ts gère hashchange et Escape via callbacks. Les autres surcharges (mensuel, agenda, dock) et les actions HTML inline restent à migrer. Cinq tests de composition ajoutés. Recette navigateur requise.

## Extensions fonctionnelles

Huit réaffectations de fonctions supprimées (agenda, staffing, reporting et navigation mobile). Les implémentations historiques passent par core/extensions.ts, avec fallback et arguments explicites. Les quatre tests de registre complètent les tests du moteur de rendu. Les extensions restent partiellement JavaScript ; ce registre n’est pas une conversion intégrale des interfaces. Recette navigateur requise.

## Organisation CSS

Extraction sans changement de règles du CSS inline en six fichiers : fonts, tokens, base, shell, components, responsive/base. Les neuf feuilles existantes sont déplacées sans changement de contenu vers themes, features, overrides et responsive. Les liens HTML maintiennent l’ordre historique de cascade ; aucun tri de sélecteurs ni changement de palette. Le build et le précache couvrent tous les nouveaux chemins. Les surcharges et tokens dark mode restent répartis dans les feuilles existantes : consolidation à faire après recette visuelle.

## Qualité du code

ESLint 9 (configuration plate) et typescript-eslint sont configurés sur les modules TypeScript, les tests et vite.config.ts. Le lint devient une étape obligatoire du build. Les avertissements de transition ne bloquent pas le build. Prettier et EditorConfig définissent la convention de formatage ; npm run format et npm run format:check sont disponibles mais le contrôle de formatage ne bloque pas encore le build, car le formatage massif initial n'a pas été exécuté. JavaScript et CSS historiques sont exclus de ce premier lot pour éviter des changements massifs non testés. Les dépendances npm et leur résolution restent à verrouiller dans un package-lock généré par npm. Validation Vercel à confirmer.

## QA navigateur et CI

Playwright ajouté comme dépendance de développement, avec quatre scénarios smoke déclinés en Chromium desktop et WebKit mobile. Les trois scripts historiques ciblent la preview Vite. Le workflow GitHub Actions prévoit build, installation des navigateurs, tests E2E et rapport. Le README racine est actualisé. Aucun résultat de recette navigateur n'est revendiqué avant exécution du workflow ; le mode offline et l'installation PWA native ne sont pas couverts par ces smoke tests. Le lockfile reste à générer ; npm install est utilisé provisoirement en CI.

## Correction du premier run CI

Run 46995097649 : TypeScript et ESLint passent (9 avertissements), mais Vitest découvre e2e/hub.spec.ts. Le script Vitest cible maintenant tests/ uniquement. Les smoke tests attendent un marqueur data-hub-ready posé après chargement de tous les scripts classiques. La redirection est vérifiée sur l’interface et non via eval. Nouvelle CI à vérifier.

## Recette approfondie

Le run 46995303757 a validé 34 tests unitaires et 8 smoke tests Chromium/WebKit. Les trois suites métier historiques sont désormais lancées dans des jobs Chromium indépendants, avec captures et rapports. Attente du bootstrap dynamique ajoutée aux navigations QA. Un scénario Chromium vérifie l'installation/activation du service worker, le rechargement hors ligne, l'accès à l'agenda et la persistance d'un marqueur local. Les résultats de cette nouvelle CI ne sont pas encore connus ; ni recette visuelle comparative V74, ni installation native validées.

## Adaptation de deux scénarios historiques

Run 46995991915 : les premières assertions AMO et Staffing ne correspondent plus aux règles actuelles. AMO : la fixture de la deuxième formation ne contenait aucun document, alors que les échéances par type (audit J-28 et cadrage J-14) déclenchent légitimement une deuxième alerte à J+10. Le scénario isole maintenant une seule alerte de document manquant, avec support refusé pour maintenir le dossier incomplet. Staffing : le mode habituel masque les dates et les boutons de navigation hebdomadaire ; le test vérifie les cinq jours, active explicitement le mode semaine datée et conserve les assertions de persistance. Aucun changement de règle métier. Nouvelle exécution requise.

## Adaptation de la suite Operations

Run 46995991915 : 11 contrôles réussis, deux échecs. Le scénario de refus utilise désormais le menu mobile Plus > Missions, conforme à la navigation actuelle. Le scénario d'expiration prépare explicitement une proposition P1 dont l'échéance est passée, plutôt que de dépendre de la date des fixtures. Aucune modification du comportement métier. Nouvelle CI requise.

## Sprint 2B — Modèle et fournisseur local

Contrats Proposal, Availability, TrainerFeedback, ExternalReference et BusinessSnapshot ajoutés. Les relations sont vérifiables via inspectIntegrity (doublons, références orphelines, affectations/propositions et documents/sessions incohérents). DataProvider et huit repositories de lecture asynchrones sont définis ; le fournisseur démo lit une projection de l'état courant sans exposer de références mutables. Le Hub initialise ce fournisseur en parallèle des accès classiques, pas encore tous migrés. Six tests ajoutés. Aucun accès aux systèmes réels ni garantie d'autorisation serveur. Le build recense aussi les JS/CSS émis dans assets pour le précache, et le service worker exclut les API et limite le nettoyage à ses propres caches ; correctif offline à confirmer en CI.

## Sprint 2B — Contrats API et adaptateurs normalisés

Matrice proposée des sources de vérité dans docs/integrations/integration-contracts.md. Cinq mappers typés HubSpot, Notion, Drive, Agenda et Typeform, sans appels externes. Le fournisseur API injecté implémente le même contrat de lecture que le fournisseur démo ; aucun endpoint ni authentification réelle. Sept tests supplémentaires couvrent le mapping, les échelles, la confidentialité des créneaux, les erreurs et l'interchangeabilité. Champs réels et décisions métier restent à valider. Aucun changement de l'interface.

## Sprint 2B — Rapprochement et reprises

Moteur pur de rapprochement des enregistrements externes, clés idempotentes, ordre des versions, protection des modifications locales, erreurs temporaires avec backoff et budget, import paginé d'une page et checkpoint contractuel. Ajout de trois fonctions KPI explicites. Douze tests ajoutés. Pas d'écriture persistante, pas de synchronisation réelle, pas de migration des KPI affichés. Build et recette à confirmer.

## Stabilisation QA — notation et cache

Run 46997751985 : 59/59 tests unitaires, 8/8 smoke tests navigateur, Operations intégralement réussie ; hors ligne, AMO et Staffing en échec. Les scénarios de notation isolent désormais un profil sans évaluation et masquent toutes les évaluations du formateur concerné. Le service worker privilégie son cache versionné pour les ressources précachées, avec lookup indépendant des en-têtes Vary et fallback limité au shell ; les API restent exclues. Le test offline vérifie la présence de l’index, du bundle et du script historique. Le défaut de redémarrage n’est pas considéré résolu avant nouvelle CI.

## Audit de clôture

Inventaire des dépendances et des branches dans docs/quality/technical-audit.md. Job CI npm audit avec génération du lockfile en artefact ; résultat à confirmer, lockfile pas encore versionné. QA AMO : ciblage de la carte par titre exact plutôt que texte de toute la carte. Aucune suppression de branche, production intacte.

Run 46998160470 : recette Quality réussie, dont PWA hors ligne Chromium. 59 tests unitaires et 9 tests navigateur réussis, WebKit offline exclu. Audit npm 46998447860 en échec (2 critiques, 1 modérée), diagnostic détaillé ajouté au job. Étape sécurité/dépendances reste ouverte.

Mise à niveau ciblée de Vitest vers 5.1.2, version proposée par npm audit pour les trois vulnérabilités signalées. Build, tests et audit à rejouer avant validation.

## Recette des parcours V3

Run 46998764432 : 59 tests unitaires avec Vitest 5.1.2, audit npm zéro vulnérabilité, Operations réussie. QA AMO adapte la navigation Agenda au rendu mobile <=640px et attend le bootstrap après reload. QA Staffing prépare des disponibilités datées et teste le flux V3 client-first : sélection AMO, aucune proposition non confirmée visible côté formateur, confirmation client unique, dépôt et téléchargement du compte rendu. L'ancien scénario de négociation formateur correspondait à une version antérieure et ne représente plus le flux exposé par le produit. Aucun changement métier. Nouvelle CI requise.

## Validation dépôt cadrage

Run 46999223210 : Quality, audit, Operations et AMO réussis. Staffing atteint le dépôt mais bouton désactivé. Lecture explicite des deux champs du formulaire, validation déclenchée sur input et change, contrôle QA de la présence du fichier et de l'état du bouton. Le scénario attend désormais le fichier réellement enregistré (.scope-note-file) au lieu du simple nom affiché au choix du fichier. Hypothèse de correctif à confirmer, aucune modification des règles note facultative (100 caractères si renseignée), PDF/DOCX et 10 Mo.

## Parité fournisseurs

Extension des tests de parité aux huit repositories peuplés : snapshots, listes, identifiants présents/absents, lecture fraîche et isolation des mutations. Le fournisseur API clone désormais le snapshot reçu comme le fournisseur démo. Quatre nouveaux tests, total attendu 63. Contrat de lecture uniquement ; aucun backend réel connecté. CI requise.

## Centralisation des KPI de notation

Les fiches formateur, espace personnel, reporting mensuel et agrégats clients appellent désormais missionRatingMetrics, avec les mêmes filtres de missions terminées et visibilité publique qu'avant. Notes /10 et /5 indépendantes, repli formationNote5 préservé, zéro distinct de l'absence de mesure. Le libellé historique NPS /10 reste une moyenne de recommandation et non le NPS statistique. Quatre nouveaux tests, total attendu 67. Les KPI documentaires, gains et bonus ne sont pas migrés dans ce lot. CI requise.

## KPI opérationnels

Extraction dans domain/kpi.ts des gains estimés, points de bonus et plafond individuel, ponctualité premier/dernier/tout dépôt et préparation par catégorie. Les divergences historiques de dénominateur et date UTC/Paris sont maintenues explicitement en attendant décision métier. Cinq nouveaux tests (72 attendus). CI requise ; production inchangée.

Validation des cinq mappers normalisés : projection explicite, dates strictes, types et énumérations. Six tests supplémentaires (78 attendus). Aucun connecteur réel activé. CI requise.

## Extraction des métriques formateur

CI 47001858942 (b2b0f1b) : 5 jobs réussis. Extraction dans domain/trainer-metrics.ts de la compatibilité, fiabilité illustrative, progression documentaire et taux de réponse ; mêmes poids, arrondis, filtres et valeurs inconnues, accès aux données et rendu toujours dans le pont historique. Cinq nouveaux tests (83 attendus). Le score de fiabilité reste illustratif et non validé métier. Aucun changement de production.

## Composants de navigation

Extraction des 28 glyphes SVG effectifs dans components/icons.ts (le dernier glyphe close historique est conservé), des règles de retour et des onglets de base dans components/navigation.ts. Les extensions mobile V3 restent actives ; rendu et handlers classiques restent en place. Cinq nouveaux tests (88 attendus), CI requise. Protection ajoutée contre les clés héritées et dimensions SVG invalides.

## Extraction du rendu de navigation

Module components/shell.ts : dock mobile, header mobile, navigation desktop, titres de page et rendu du fil d'Ariane. Classes CSS, actions historiques et ordre des extensions conservés ; rendu de contenu, modales et menu Plus restent classiques. Quatre nouveaux tests (92 attendus). Échappement des libellés ; les routes/actions proviennent toujours des constantes internes, pas de données externes. CI requise.

## Structure principale et menu Plus

Extraction du shell, de la sidebar et du menu Plus de base dans components/shell.ts. Les extensions V3 continuent à remplacer le menu de base. Les fragments dynamiques de contenu, dock, menu et modale sont évalués dans l'ordre historique ; les effets DOM, données et actions restent dans hub.js. Deux tests supplémentaires (94 attendus). CI requise. Aucun changement de production.
