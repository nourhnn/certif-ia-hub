# Sprint 6 — Bêta privée

Base approuvée par Nour, PR #24 en brouillon, commit `640c10cff26fed124a4fcbda5c50e80ff73597ca`. La CI de base échoue sur les recettes Operations et AMO. L’audit de recette du sprint 5 décrit les essais de démonstration et la page Notion consigne les derniers essais ciblés.

## Migration préparée

La migration crée les habilitations individuelles liées à `auth.users`. L’association entre un formateur et son identifiant métier est unique. Une habilitation est inactive à sa création. La Data API ne permet de lire que sa propre habilitation active et refuse les mutations depuis les rôles client. Le bucket est privé et interdit aux rôles client, même en présence d’une politique permissive plus large. L’accès aux fichiers reste fermé jusqu’à la mise en place des autorisations serveur et des liens temporaires.

La route `GET /api/beta/membership` vérifie le jeton auprès de Supabase Auth, puis lit l’habilitation avec les droits du compte appelant. Elle renvoie uniquement le rôle et, pour le formateur, son identifiant métier. Configurer `HUB_SUPABASE_URL` et `HUB_SUPABASE_PUBLISHABLE_KEY` dans l’environnement serveur bêta. Les erreurs sont génériques et les réponses sont exclues du cache. L’interface de démonstration n’utilise pas cette route.

La migration a été vérifiée sous PostgreSQL 14 local avec les interfaces Auth/Storage simulées. Le test couvre un AMO, deux formateurs, une habilitation inactive et l’accès anonyme. La lecture croisée, les écritures client et l’accès au bucket sont refusés.

La migration a été appliquée au projet bêta approuvé. La version `20261208095825` correspond au registre Supabase. L’opération est additive et conserve la table préexistante. Les contrôles distants confirment la RLS des habilitations, le compartiment privé et sa politique restrictive. Un test transactionnel vérifie la lecture limitée à sa propre habilitation active pour un AMO et deux formateurs, l’exclusion d’une habilitation inactive, le refus anonyme et l’interdiction d’écriture client. Le test Storage vérifie le refus de lecture et de dépôt avec les rôles client. Les données de ces deux tests ont été annulées. Aucun compte Auth ni habilitation n’a été conservé.

Ces preuves couvrent les politiques exécutées dans la base. L’ouverture bêta exige encore le modèle métier, les projections par affectation, l’interface de connexion, les commandes serveur ainsi que des essais avec de vraies sessions et des liens temporaires.

## Sources à autoriser pour le Hub

| Source | Périmètre de la première synchronisation | Point de contrôle |
| --- | --- | --- |
| HubSpot | Client et une formation avec session | Propriétés et associations de référence, statut commercial distinct des décisions Hub |
| Google Agenda | Libre/occupé sur un calendrier et une période approuvés | Absence de titre et de description, fraîcheur mesurable |
| Drive | Métadonnées de documents d’un dossier client approuvé | Rattachement à la session et contrôle de téléchargement |
| Notion | Profils professionnels publiables d’une base approuvée | Correspondance stable formateur, liste explicite des propriétés |
| Typeform | Réponses d’un formulaire approuvé rattachées à une affectation | Données manquantes conservées, NPS statistique distinct de la note /5 |

Les accès des plugins ne constituent pas des autorisations pour l’application. Utiliser des identités applicatives dédiées et stocker leurs secrets dans l’environnement serveur bêta. Les contrats et les règles de synchronisation existent dans [le registre des intégrations](../integrations/integration-contracts.md). Le raccordement réel nécessite les identifiants de sources approuvées et les droits correspondants. Aucun import réel n’a été exécuté.


## Référentiel professionnel Notion

Le test de la preview privée a lu les 16 profils du référentiel dédié avec le jeton de la branche bêta. Les identifiants source sont valides et distincts.

La projection Supabase garde l’identifiant du profil, le nom professionnel, le prénom usuel, l’activité, la ville, les expertises et les outils IA. Les coordonnées, tarifs, notes internes et indicateurs historiques restent hors de cette projection. Les tests PostgreSQL locaux confirment qu’un AMO actif peut lire le référentiel, qu’un formateur actif ne voit que sa propre fiche et qu’un compte sans habilitation active n’a aucun accès. La migration `20261208173258` est appliquée au projet bêta. Le premier import ponctuel a écrit 16 profils. Une deuxième exécution sur le même lot a écrit zéro ligne. La recette transactionnelle distante a confirmé la lecture AMO et l’isolation de deux profils Formateur. L’interface de connexion, l’affichage et la synchronisation automatique restent à intégrer.
