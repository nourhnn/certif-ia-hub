# Contrats d’intégration — Sprint 2B

Statut : proposition d’architecture, à valider métier. Aucun appel externe, jeton, OAuth ou endpoint réel ajouté.

## Sources de vérité proposées

| Objet | Source externe de référence | Hub |
|---|---|---|
| Client, transaction de formation, informations de session | HubSpot | Identifiants internes, liens et projection opérationnelle |
| Formateur et profil professionnel | Notion | Staffing, décisions et suivi opérationnel |
| Audit, cadrage, programme, support, bilan | Google Drive | Références, échéances et validation |
| Disponibilité externe | Google Agenda | Créneaux déclarés et vérification libre/occupé |
| Réponse questionnaire, score brut | Typeform | Agrégation, NPS et satisfaction séparés |
| Proposition, affectation, relance, compte rendu de cadrage | Hub (futur backend) | Source de vérité opérationnelle ; export ciblé si validé |

Un score individuel de recommandation de 0 à 10 n’est pas le NPS statistique (-100 à +100). Le nom historique de l'indicateur Hub reste inchangé pour cette migration ; sa définition métier doit être validée avant agrégation réelle.

## API interne proposée

- GET /api/v1/snapshot : projection filtrée par identité côté serveur (périmètre de démo actuel seulement simulé).
- GET /api/v1/{entity}/{id} : lecture autorisée d’une entité.
- Les futures écritures utilisent des commandes métier explicites, pas un remplacement arbitraire du snapshot.
- Les connexions utilisent des identifiants externes distincts, un curseur de pagination et updatedAt. Les références aux parents sont résolues avant import. Un record incomplet reste en erreur, sans création implicite.
- Erreurs typées : unauthorized, forbidden, rate-limited, unavailable, invalid-record, conflict. Les messages ne doivent contenir ni secrets ni données privées.
- L'adaptateur API prend un transport injecté ; aucun endpoint HTTP réel n'est implémenté.
- Les cinq mappers acceptent des entrées normalisées fictives ; noms de propriétés HubSpot, propriétés Notion, dossiers Drive, calendriers et champs Typeform réels restent à relever et valider.
- Les événements Agenda n'exposent jamais le titre ou la description aux AMO : seulement le créneau libre/occupé. Les permissions devront être appliquées côté serveur, pas seulement dans l'interface.

## Synchronisation

Prévoir des clés d'idempotence source + type + ID externe, une version de record et une journalisation sans contenu sensible. Aucun écrasement automatique des décisions internes. La gestion opérationnelle des conflits, suppressions et reprises reste à implémenter au lot 2B.07.

## Moteur de rapprochement (prototype pur, non connecté)

Le module sync.ts propose un rapprochement sans effet réseau ni écriture persistante. Il distingue insertion, mise à jour, répétition identique, version obsolète, conflit et rejet. Une modification locale ou un contenu différent à version égale déclenche une décision de conflit, sans écrasement. Les identifiants externes et la propriété de la source sont vérifiés. Les erreurs temporaires seules peuvent être retentées, avec budget borné et respect de Retry-After dans la limite de la politique ; les erreurs d'autorisation restent bloquantes. Une page importée retourne le curseur suivant, les décisions et le nombre de données invalides.

Avant un usage réel, stocker atomiquement les données, conflits, rejets détaillés et curseurs ; résoudre les références métier ; sécuriser les accès ; définir suppressions et réconciliations manuelles ; ajouter un journal persistant, les limites de pagination globales et les tests avec les véritables fournisseurs. Pas de synchronisation automatique active.

Les fonctions de KPI distinguent moyenne recommandation /10, satisfaction /5 et NPS statistique. Le libellé et les calculs historiques de l'interface ne sont pas modifiés tant que la définition métier n'est pas validée.

## Validation des entrées normalisées

Les cinq mappers projettent explicitement les champs autorisés ; les champs supplémentaires ne sont pas propagés. Contrôles de types, valeurs d'énumération, dates calendaires et horodatages avec fuseau explicite. Les entrées invalides produisent une erreur typée sans reprendre le contenu source. Cette validation ne remplace ni la vérification des schémas réels ni les permissions serveur.

## Registre de propriété des données

Le registre affine les propriétaires **par champ**. `sourceOfTruth` dans le code indique quelle source peut importer une donnée externe d’un type donné. Le backend devra fusionner ces projections avec ses champs opérationnels, conserver les identifiants internes et contrôler les droits avant toute lecture ou écriture.

| Entité | Identifiants et référence | Propriété de la source | Propriété Hub et direction | Accès envisagé |
|---|---|---|---|---|
| Client | ID métier chaîne, référence société HubSpot | Nom, secteur, coordonnées commerciales approuvées | Import HubSpot → Hub. Liens internes, accès mission et notes opérationnelles restent dans le Hub. | AMO autorisé. Le formateur affecté reçoit les seules consignes et coordonnées nécessaires. |
| Formation | ID métier chaîne, référence transaction HubSpot | Intitulé, client, données commerciales, statut commercial | Import vers Hub. Jalons, readiness et décision opérationnelle sont gérés dans le Hub. | AMO et formateur affecté sur la projection mission. |
| Session | ID métier numérique, référence de session HubSpot à confirmer | Dates, lieu, horaires, participants et données de planification de référence | Import vers Hub. Affectations, préparation et arbitrages restent dans le Hub. Signaler toute modification affectant un engagement. | AMO autorisé, formateur affecté pour son périmètre. |
| Formateur | ID métier numérique, référence page Notion | Profil professionnel, compétences, références validées | Import vers Hub. Les observations, cartons, bonus privés et préférences de travail ont leur historisation propre. | AMO autorisé, formateur sur son propre profil. Les objets internes restent réservés aux AMO habilités. |
| Livrable | ID métier chaîne, référence fichier Drive et version du fichier | Métadonnées et contenu d’audits, cadrages, programmes, supports et bilans | Import des métadonnées. Échéance, statut de validation, propriétaire opérationnel et historique de soumission sont gérés par le Hub. | Contrôle d’accès sur formation, session et affectation. Autoriser les téléchargements au moment de la demande. |
| Disponibilité externe | ID métier chaîne, référence opaque du calendrier et du créneau | Fenêtre libre/occupée et heure de vérification | Import vers Hub dans une projection minimale. Une donnée absente, expirée ou sans autorisation est inconnue. | Le formateur gère son autorisation. L’AMO peut voir le statut et les horaires du créneau. |
| Disponibilité déclarée | ID métier chaîne, identité du formateur interne | Aucun champ externe | Le Hub possède le statut, la plage et l’auteur de la déclaration. Conserver la provenance en cas de conflit avec un calendrier. | Formateur propriétaire en écriture et AMO autorisé en lecture. |
| Réponse et évaluation | ID de réponse Typeform, rattachement mission par `assignmentId` | Notes brutes, date et données de questionnaire approuvées | Import vers Hub. Visibilité, rattachement et agrégations sont contrôlés par le Hub. Une note de zéro est une valeur, une note absente est nulle. | AMO selon politique. Formateur sur ses notes publiées. |
| Proposition et affectation | IDs métier chaîne, relations session/formateur, lien proposition facultatif | Aucun champ externe | Le Hub possède les statuts, autorisations, envois et confirmations. Un envoi exige la validation humaine. | Commandes sur l’identité et le rôle du demandeur. Le formateur répond à ses propres propositions. |
| Cadrage et compte rendu | Futurs IDs internes opaques, liens vers session et fichier éventuel | Le fichier Drive peut porter le contenu documentaire | Le Hub gère les créneaux proposés, le créneau confirmé et le suivi du compte rendu. L’AMO contacte le client et confirme un seul créneau. | AMO pour décision et suivi. Formateur affecté pour consulter le call confirmé et déposer le compte rendu. |
| Relance, notification, état et audit | Futurs IDs internes opaques, cible et acteur explicites | Aucun champ externe | Le Hub possède le cycle de vie, les lectures, la remise et l’audit. Les exports éventuels sont soumis à approbation. | Lecture et actions limitées à l’acteur ou au rôle habilité. |

## Règles communes proposées pour la synchronisation

- **Identité et idempotence.** Contrainte unique sur source, type et identifiant externe. Pour une commande interne, lier la clé d’idempotence à l’identité, à l’action et au contenu canonique. Réutiliser la réponse d’une répétition identique et refuser le même identifiant de commande avec un contenu divergent.
- **Pagination.** Curseurs opaques propres à la source, à la requête et à son périmètre. Enregistrer transactionnellement données, décisions et curseur traité. Une reprise doit rejouer la dernière page non confirmée sans doublons. Borner la taille, le nombre de pages et le temps de l’exécution.
- **Conflits.** Comparer version et source par champ. Garder la version connue lors d’une réponse plus ancienne. En cas de même version et contenu divergent, présenter la décision à un opérateur habilité. Un changement de session affectant le staffing ou le cadrage crée une anomalie à traiter.
- **Suppressions.** Une page partielle ou un défaut d’autorisation ne prouve aucune suppression. Un retrait confirmé crée une marque d’archivage, révoque les projections concernées et préserve les relations opérationnelles. La durée de conservation et l’effacement effectif des données nominatives restent à arbitrer.
- **Reprises.** Retenter le réseau, les réponses 429 et les erreurs fournisseur temporaires selon un budget borné et Retry-After. Une erreur de droit ou de schéma garde le curseur et remonte une erreur exploitable sans contenu source.
- **Fraîcheur.** Stocker l’horodatage source et `lastSuccessfulSyncAt`. Afficher la date de vérification. Pour le calendrier, vérifier à nouveau avant une décision engageante et considérer une donnée trop ancienne comme inconnue. Les objectifs de fraîcheur par fournisseur dépendent des quotas et des exigences métier.
- **Historisation.** Journaliser le type d’action, l’acteur, la source, la version et le résultat. Écarter les textes privés et secrets des traces générales. Réserver les motifs d’arbitrage à un journal soumis à contrôle d’accès.

## Contrats HTTP à implémenter après la démo

`GET /api/v1/snapshot` fournit la projection d’un `BusinessSnapshot` pour l’identité serveur, avec une version et une date de production. Les huit repositories lisent via `SnapshotTransport`. Le serveur applique les droits au filtrage et au téléchargement. Un flux paginé d’entités exposerait `items` et `nextCursor`. Les projections personnelles utilisent `Cache-Control: no-store`.

Les futures écritures s’expriment par commandes métier. Exemples proposés : `POST /api/v1/proposals/{id}/authorize` et `POST /api/v1/scoping-calls/{id}/confirm-slot`. Le serveur contrôle les permissions, la transition et la version attendue. Un conflit rend 409, une absence de droit rend 403, une entrée métier invalide rend 422 et un quota rend 429 avec Retry-After. Le navigateur n’accède à aucun credential de fournisseur.

## Arbitrages à consigner avant activation

- Confirmer la relation transaction → formation → session dans HubSpot et relever les identifiants de propriétés validés.
- Confirmer la base Notion, les propriétés publiques et le propriétaire des mises à jour du profil professionnel.
- Confirmer les dossiers Drive, les formats acceptés, les droits et le cycle de rétention.
- Déterminer le périmètre Agenda, la durée de fraîcheur et le comportement de révocation.
- Relever les identifiants Typeform, les règles de rattachement mission et les conditions de publication des évaluations.
- Valider les opérateurs habilités aux arbitrages de synchronisation et la politique de conservation et effacement.
- Confirmer les libellés de KPI. La moyenne de recommandation est sur 10. Le NPS statistique correspond au pourcentage de notes 9–10 moins le pourcentage de notes 0–6, entre −100 et +100. La satisfaction formation reste sur 5.

## Constats HubSpot · 10 décembre 2026

Lecture effectuée avec l’accès personnel de Nour. Elle ne prouve pas que le Hub sait lire HubSpot.

- Le portail ne contient aucun objet personnalisé « formation » ou « session ». La transaction porte la formation : `nom_de_la_formation_2`, `nom_du_formateur_2`, `lieu_de_la_formation`, `heure_de_formation`, `nombre_de_personne__session`, `nombre_de_sessions_vendues`.
- Les dates de session sont des champs plats `date_de_formation`, puis `date_de_formation_2` à `date_de_formation_6`. Il n’existe qu’un champ formateur par transaction.
- Clé de session retenue : `hubspot:deal:<dealId>:slot:<n>`, n de 1 à 6 dans l’ordre des champs. Une date vide ne crée pas de session.
- Cas pilote Exae (transaction 521686884598) : `date_de_formation` = 2026-11-24, `date_de_formation_2` = 2026-12-11, `nombre_de_sessions_vendues` = 1. Le support de cadrage Drive cite les deux dates, et le call de cadrage a eu lieu le 01/12. Le nombre réel de sessions reste à trancher par Nour avant d’importer.

## Contrat d’import Typeform

Implémentation : `src/data/integrations/typeform.ts`, agrégation `src/domain/evaluations.ts`, tests `tests/unit/typeform.test.ts` (réponses fictives).

- **Lecture.** `GET /forms/{formId}/responses`, `completed=true`, `page_size` ≤ 1000, curseur `before` égal au jeton de la dernière réponse, `since` égal au dernier succès moins une marge de recouvrement. Une page courte termine l’import. Le rejeu d’une page ne crée aucun doublon : la clé est l’identifiant de réponse.
- **Rattachement.** Champs cachés du lien d’évaluation : clé de session HubSpot (obligatoire), identifiant formateur (facultatif). Une réponse sans session reconnue reste non rattachée. Elle est remontée à l’AMO et jamais attribuée par déduction.
- **Valeurs.** La recommandation est sur 0–10 et la note de formation sur 5. Une valeur hors échelle invalide la réponse, sans faire échouer la page. Une réponse absente reste absente, un zéro reste zéro.
- **Agrégats.** Par session : moyenne de recommandation /10 (l’actuel « NPS /10 »), NPS statistique sur −100..100 (calculé à part), moyenne de satisfaction /5, nombre de réponses valides.
- **Publication.** L’état reste « source en attente » tant qu’aucun import réel n’a été vérifié. Il faut ensuite un minimum de réponses (provisoirement 1) et l’approbation d’un AMO.
- **Erreurs.** 401 → `unauthorized`, 403/404 → `forbidden`, 429 → `rate-limited` avec Retry-After, autres → `unavailable`.

À relever sur le vrai formulaire quand l’accès sera ouvert : l’identifiant du formulaire d’évaluation (distinct du formulaire d’audit trouvé dans Drive), les `ref` des questions de recommandation et de note /5, leur type et leur échelle exacte, les champs cachés existants, la présence ou non de la session dans le lien envoyé aux stagiaires, et les questions à ne jamais importer.
