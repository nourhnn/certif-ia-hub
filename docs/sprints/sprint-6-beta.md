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

## Mode données réelles · 10 décembre

Le mode est fixé à la compilation : `VITE_HUB_MODE=real` produit la bêta, toute autre valeur la démo. Les deux ne partagent jamais un build. La bêta lit `VITE_HUB_SUPABASE_URL` et `VITE_HUB_SUPABASE_PUBLISHABLE_KEY` (valeurs publiques). Si elles manquent, un écran bloquant s’affiche, sans retour silencieux vers la démo.

- **Connexion.** Code à usage unique reçu par e-mail via Supabase Auth, avec `create_user: false` : seul un compte invité reçoit un code. Le message est identique pour une adresse inconnue. Le jeton est rafraîchi avant expiration. Une session révoquée renvoie à l’écran de connexion.
- **Identité.** Le rôle et l’identifiant formateur viennent de `GET /api/beta/membership`. Le navigateur ne peut pas changer de rôle : le sélecteur de profil et la réinitialisation démo disparaissent, et une URL de l’autre espace redirige vers l’accueil du rôle connecté.
- **Données.** `GET /api/beta/snapshot` lit avec le jeton de l’appelant, la RLS décide donc du périmètre : un AMO voit le référentiel, un formateur sa seule fiche. Les données réelles restent en mémoire. Elles ne sont écrites ni dans le stockage du navigateur ni dans le cache du service worker, qui ignore `/api/`.
- **Déconnexion.** Révocation globale côté Supabase, purge des clés `certifia-hub-auth` et `certifia-hub-real-*`, puis retour à l’écran de connexion.
- **Sources partielles.** Un bandeau liste les sources non synchronisées. Un montant inconnu s’affiche « Non renseigné », jamais « 0 € ».
- **Preuves locales.** `npm run build:real-test` puis `npm run test:e2e:real` : 8 scénarios × desktop Chromium et iPhone WebKit (anonyme, code refusé, compte sans habilitation, AMO, deux formateurs isolés, lien direct, déconnexion, rafraîchissement et révocation). Supabase et l’API sont simulés dans ces tests. Les politiques serveur ont été vérifiées séparément sur la base.

Reste à faire : les libellés « démo » du legacy, les projections HubSpot / Drive / Agenda, les commandes serveur d’écriture du parcours pilote, les liens de téléchargement temporaires, et l’essai sur la preview avec de vrais comptes.

## Cas pilote Exae · constat du 10 décembre

L’agenda partagé Certif-ia (`contact@certif-ia.fr`) porte les sessions réelles : EXAE le 08/12/2026 et le 05/01/2027, de 9h30 à 17h30 au 13 rue d’Helios, avec Stan invité. HubSpot affiche encore le 24/11 et le 11/12. Nour confirme les dates de l’agenda. La source de vérité des dates de session reste à arbitrer avant l’import.

## Projection opérationnelle et import pilote Exae · 10 décembre

Migrations `20261210030000` (projection) et `20261210034500` (vue AMO en lecture seule), appliquées au projet bêta et inscrites au registre. Le premier passage avait laissé les droits d’écriture que Supabase accorde par défaut sur la vue AMO. La faille a été repérée par la vérification qui suit l’application, puis corrigée. Le socle de test local reproduit désormais ces droits par défaut : `tests/db/run.sh` exécute 19 contrôles, et la suite échoue sans le correctif.

Import pilote lancé depuis la session AMO réelle de Nour via `POST /api/beta/sync`, journalisé dans `hub_sync_runs` :

| Élément | Source | Valeur projetée | Contrôle |
|---|---|---|---|
| Client | HubSpot, société associée 448053319879 | EXAE CONSEIL | conforme |
| Formation | Transaction 521686884598 | IA BOOSTER · 13 Rue d’Helios, 31240 L’Union · 9h - 17h · 12 participants · 1 session vendue | conforme à HubSpot. Les horaires de l’agenda (9h30–17h30) primeront pour les sessions |
| Formateur prévu | « Stan Benguigui » (HubSpot) | Stanislas Benguigui, profil n°2, alias validé par Nour | résolu |
| Documents | Drive 4. CLIENTS › Exae | 2 audits, 1 cadrage, 1 programme. Bilans et Support sont vides | conforme au dossier, 0 document visible par le formateur |
| Rejeu | HubSpot et Drive relancés | mêmes comptes, aucun doublon | idempotent |

Les échecs des premiers essais (runs 1, 2, 3, 5, 7) sont restés dans le journal : erreur de lecture d’une réponse vide, rattachement fait avant la création de la formation. Aucune date de session ni aucun montant n’est importé depuis HubSpot. Sessions et affectations viendront de l’agenda Certif-ia, une fois son partage obtenu.

## Affichage des données réelles et mise à jour PWA · 10 décembre

- `GET /api/beta/snapshot` lit la projection avec le jeton de l’appelant. Côté AMO, la vue AMO donne accès aux champs internes. Côté formateur, la RLS et les droits par colonne filtrent la lecture. Une source n’apparaît « à jour » qu’après un import réussi.
- Preview, session AMO réelle : fiche client **EXAE CONSEIL** → **IA BOOSTER**, statut « Sessions en attente (agenda) ». Le bandeau ne signale plus que l’Agenda et Typeform. Le staffing indique « Aucune session importée » au lieu de « équipe complète ».
- **Incident constaté puis corrigé** : après un déploiement, la page tournait encore sur l’ancien build, servi par le cache du service worker, avec les nouvelles données. Résultat : une page blanche sur la fiche client. En mode réel, un service worker en attente prend désormais la main et la page se recharge une seule fois (`1043cef`). Vérifié sur la preview : déploiement de `185232c`, rechargement automatique, nouveau texte affiché, plus aucun service worker en attente. La démo garde son comportement actuel.
- Contrôles locaux : unitaires 171/171, e2e démo 71/71, e2e mode réel 20/20 (fiche client, formation et principaux écrans AMO sans erreur ; aucun client ni formation pour un formateur non affecté), recettes métier 3/3.

## Interlocuteurs clients et synchronisation Notion · 10 décembre

- Migration `20261210043000` (`hub_client_contacts`, lecture réservée à l’AMO) appliquée et inscrite au registre. Contrôles en local : 21/21. L’import HubSpot d’Exae ramène 2 interlocuteurs : Christophe Jalby, contact de la transaction, avec e-mail et téléphone, et Julie Fraisse, avec son e-mail ; son téléphone est absent de HubSpot. Le rejeu ne crée pas de doublon. La fiche client les affiche avec des liens directs, et les raccourcis Appel / E-mail visent le contact de la transaction.
- Synchronisation Notion rejouable (`import-notion`) : réelle sur la preview, 16 profils lus, 16 mis à jour, 0 créé, ni conflit ni absence ; rejeu identique. Pas encore prouvé : la reprise d’une modification faite dans Notion, à faire avec Nour sur un champ non sensible.
- Décision ouverte : rendre visible au formateur affecté un interlocuteur client, par exemple le contact sur place.
- Téléchargement autorisé (`ec6dd91`), testé sur la preview avec la session AMO réelle : l’audit Exae en PDF (216 281 octets, même taille que dans Drive) et le support de cadrage Google Slides exporté en PDF répondent 200, en pièce jointe sans cache. Un identifiant inventé renvoie 404 sans appel à Drive. Une requête anonyme renvoie 401. Le refus pour un formateur sans partage est couvert par les tests unitaires. Il sera à reprouver avec un vrai compte formateur une fois l’affectation de Stan importée.
