# Sprint 3 · Matrice de recette

Base `8cf2af3` vérifiée avant modification avec 100 tests Vitest, 9 tests Playwright, les suites métier et un audit npm sans vulnérabilité. Le candidat et la référence ont chacun leur origine locale. Les captures des accueils masquent le contenu métier.

## Résultats locaux

Le comparateur a enregistré 576 ouvertures de routes (288 paires) et 24 contrôles interactifs sans erreur. Les mesures de titre, thème, largeur et navigation mobile concordent. Les 72 captures, `matrix.json` et `interactions.json` se trouvent dans `qa-results/sprint-3/`. L’ancien débordement Monthly à 768 px reste documenté. WebKit émule un appareil et le scénario hors ligne cible Chromium.

Relancer la comparaison avec `BASELINE_URL=http://127.0.0.1:4173/ BASELINE_LABEL=sprint2 HUB_URL=http://127.0.0.1:4175/ QA_OUTPUT=qa-results/sprint-3 node scripts/quality/compare-v74.mjs`.

| ID | Contrôle | Précondition | Action | Résultat et écart | Statut | Preuve |
|---|---|---|---|---|---|---|
| 1 | Brouillon masqué | Brouillon et autorisation locale | Ouvrir les missions après rechargement | Aucun brouillon ni autorisation visible | OK | E2E offres |
| 2 | Envoi individuel et multiple | Candidats disponibles | Créer, autoriser et simuler l’envoi | Aucun envoi avant autorisation, lot envoyé ensemble | OK | QA Operations |
| 3 | Affectation automatique | Offre valide et une place | Accepter dans le portail | Une affectation confirmée sans deuxième validation | OK | QA Operations |
| 4 | Deux réponses pour une place | Deux destinataires sur une place | Répéter la 1ʳᵉ acceptation et tenter la 2ᵉ | Une seule affectation enregistrée | OK | QA Operations, simulation dans un seul état |
| 5 | Refus sans motif | Proposition envoyée | Refuser sans compléter le motif | Refus archivé | OK | QA Operations |
| 6 | Expiration et renouvellement | Échéance passée | Recalculer et accepter tardivement, puis recréer une proposition | Blocage et expiration vérifiés, renouvellement navigateur à tracer | Partiel | QA Operations et Vitest |
| 7 | Liste de remplacement | Lot et une place | Activer avant envoi et joindre la liste après acceptation | Candidature sans affectation, désactivation à couvrir explicitement | Partiel | QA Operations |
| 8 | Remplacement après désistement | Affectation confirmée | Remplacer, libérer la place puis envoyer une nouvelle proposition | Libération vérifiée, cycle complet du remplacement à recetter | Partiel | QA Operations |
| 9 | Relances sans doublon | Proposition à 50 % et 75 % | Évaluer deux fois puis actualiser | Une relance PWA et une suggestion WhatsApp, résolution après expiration | OK | QA Operations et Vitest |
| 10 | WhatsApp après envoi | Brouillon puis envoi simulé | Ouvrir la suggestion et déclarer un envoi manuel | Absente avant envoi, déclaration locale persistée | OK | QA Operations |
| 11 | Calcul J-14 | Session datée | Calculer l’échéance | Date exactement à J-14 | OK | Vitest |
| 12 | Onboarding tardif | Passation après échéance | Évaluer le dossier | Onboarding tardif distinct de la date limite | OK | Vitest |
| 13 | Cadrage multisession | Formation à plusieurs sessions | Ouvrir le cadrage depuis plusieurs sessions | Une seule fiche de cadrage | Non exécuté | Parcours multisession à recetter |
| 14 | Sélection des participants | Plusieurs affectations | Enregistrer les participants | Sélection persistée et disponibilités jointes | Non exécuté | Recette navigateur spécifique à faire |
| 15 | Responsable du compte rendu | Plusieurs participants | Désigner puis réattribuer | Écriture limitée au responsable | Non exécuté | Cas multi-acteur à recetter |
| 16 | Créneau unique | Deux créneaux proposés | Confirmer le créneau du client | Un seul créneau confirmé et visible | OK | QA Staffing |
| 17 | Rendez-vous passé | Call confirmé sans réalisation | Comparer confirmé et réalisé après le début de formation | Impossibilité distinguée du call réalisé | OK | Vitest |
| 18 | Compte rendu le jour même | Call confirmé et fichier fictif | Déposer et télécharger après recharge | Dépôt vérifié, frontière jour même à tracer | Partiel | QA Staffing |
| 19 | Validation et correction | Version déposée | Demander correction puis valider une nouvelle version | Historique de décision et version verrouillée | Non exécuté | Cycle de correction à recetter |
| 20 | Dérogation programme | Compte rendu à valider | Renseigner la dérogation puis déposer le PDF | Dépôt réussi, persistance de la dérogation à contrôler | Partiel | QA Operations |
| 21 | Jours calendaires | Fin de semaine et jour férié | Calculer J-7 et J+7 | Dates calendaires exactes | OK | Vitest |
| 22 | Changement d’heure | Dates de mars et octobre | Convertir une heure locale | Heure inexistante rejetée et première occurrence choisie | OK | Vitest |
| 23 | Transitions de criticité | Échéance autour de minuit Paris | Évaluer les changements | Surveillance, priorité puis critique | OK | Vitest |
| 24 | Persistance des alertes génériques | Livrable en retard | Actualiser plusieurs fois | Une alerte active avec historique | Non exécuté | Le test de déduplication exécuté vise le staffing |
| 25 | Destinataire des délais | Livrable formateur | Comparer deux profils | Seul le responsable voit l’alerte formateur | Non exécuté | Recette générique à tracer |
| 26 | Escalade AMO | Livrable formateur critique | Comparer AMO et Formateur | Notification de supervision dédiée | Non exécuté | Recette générique à tracer |
| 27 | Résolution des alertes | Document clôturé | Recalculer notifications | Disparition de l’alerte active | Partiel | QA Operations couvre le moteur historique après dépôt |
| 28 | Report intelligent | Session avec livrables et affectation | Reporter la date | Conserver acquis et enregistrer les vérifications | Non exécuté | Parcours complet à recetter |
| 29 | Checklist d’annulation | Session future | Annuler et cocher une action puis actualiser | Checklist persistée, propositions clôturées | OK | E2E annulation |
| 30 | Historique d’échéances | Session reportée | Consulter le journal | Anciennes dates visibles | Non exécuté | Contrôle après report à tracer |
| 31 | Socle commun | Formation et affectations | Créer tous les livrables attendus | Socle exhaustif et règles validées | Partiel | Types historiques conservés, harmonisation complète à finir |
| 32 | Livrable personnalisé | Session active AMO | Créer le complément | Enregistrement unique dans le dossier | Non exécuté | Formulaire intégré, recette dédiée à faire |
| 33 | Rattachement | Échantillons formation, session et affectation | Créer un document par périmètre | Objet accessible selon le rattachement | Non exécuté | Recette du classement à faire |
| 34 | Absence de doublons | Complément déjà créé | Relancer la création | Refus sans nouveau document | Non exécuté | Contrôle en place, scénario navigateur à faire |
| 35 | Droits documentaires | Fichier de cadrage et profils différents | Accéder avec le bon profil puis un autre | Accès limité au périmètre simulé | OK | QA Staffing |
| 36 | Dépôt multimodal | Document avec note | Déposer un fichier, un lien, du texte et du vocal | Fichier vérifié, modalités restantes à recetter | Partiel | QA Staffing et Operations, validation URL en Vitest |
| 37 | Note obligatoire | Dépôt fictif | Tenter sans note puis renseigner | Blocage sans note et dépôt possible avec note | Partiel | QA avec note, refus explicite à contrôler |
| 38 | Validation automatique et obligatoire | Types Support et Photos | Calculer le statut initial | Support à valider, Photos valide automatiquement | OK | Vitest, contrôle de règle |
| 39 | Historique des versions | Deux fichiers de cadrage | Déposer puis relire | Dernier fichier persistant, lecture ancienne à recetter | Partiel | QA Staffing |
| 40 | Verrouillage et réouverture | Version validée | Tenter de modifier puis rouvrir en AMO | Refus formateur, réouverture AMO historisée | Non exécuté | Scénario navigateur à faire |
| 41 | Navigation AMO desktop | Chromium | Parcourir les routes | Pages accessibles | OK | Playwright et comparaison |
| 42 | Navigation AMO mobile | WebKit | Parcourir les routes | Cinq onglets et pages accessibles | OK | Playwright et comparaison |
| 43 | Navigation Formateur desktop | Chromium | Ouvrir agenda et missions | Pages et données accessibles | OK | Playwright et comparaison |
| 44 | Navigation Formateur mobile | WebKit | Ouvrir agenda et missions | Pages et données accessibles | OK | Playwright et comparaison |
| 45 | Thèmes | Deux espaces et six largeurs | Rendre clair et sombre | Contrôles structurels passants | OK | QA AMO, Staffing et comparaison |
| 46 | Persistance générale | Propositions et PDF fictifs | Actualiser puis relire | Propositions, checklist et PDF conservés | OK | Playwright et QA Staffing |
| 47 | PWA hors connexion | Build et worker installés | Couper le réseau et relancer | Navigateur Chromium opérationnel | OK | Playwright offline et check-pwa-upgrade |
| 48 | Compilation TypeScript | Dépendances verrouillées | Exécuter typecheck | Compilation stricte réussie | OK | npm run build |
| 49 | Tests et CI | Commit du Sprint 3 | Exécuter le workflow qualité | Résultats liés sur la PR | Voir CI | PR #22 |
| 50 | Preview | Build distant du Sprint 3 | Vérifier navigateur et hors ligne | Vérification rattachée à la PR | Voir Preview | PR #22 |

Les contrôles indiqués comme partiels ou non exécutés restent ouverts. La [PR 22](https://github.com/nourhnn/certif-ia-hub/pull/22) contient les liens CI et Preview du commit publié.
