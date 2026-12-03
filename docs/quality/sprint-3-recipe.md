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
| 6 | Expiration et renouvellement | Échéance passée | Recalculer et accepter tardivement, puis recréer une proposition | Expiration automatique, acceptation bloquée puis nouveau brouillon avec un nouvel ID | OK | QA Operations |
| 7 | Liste de remplacement | Lot et une place | Activer avant envoi et joindre la liste après acceptation | Candidature sans affectation et clôture de la proposition concurrente quand la liste est désactivée | OK | QA Operations |
| 8 | Remplacement après désistement | Affectation confirmée | Remplacer, libérer la place puis envoyer une nouvelle proposition | Place libérée, candidat recommandé et remplaçant affecté après nouvelle autorisation et acceptation | OK | QA Operations |
| 9 | Relances sans doublon | Proposition à 50 % et 75 % | Évaluer deux fois puis actualiser | Une relance PWA et une suggestion WhatsApp, résolution après expiration | OK | QA Operations et Vitest |
| 10 | WhatsApp après envoi | Brouillon puis envoi simulé | Ouvrir la suggestion et déclarer un envoi manuel | Absente avant envoi, déclaration locale persistée | OK | QA Operations |
| 11 | Calcul J-14 | Session datée | Calculer l’échéance | Date exactement à J-14 | OK | Vitest |
| 12 | Onboarding tardif | Passation après échéance | Évaluer le dossier | Onboarding tardif distinct de la date limite | OK | Vitest |
| 13 | Cadrage multisession | Formation à plusieurs sessions | Ouvrir le cadrage depuis plusieurs sessions | Un seul dossier de cadrage conservé pour deux sessions | OK | QA Staffing |
| 14 | Sélection des participants | Plusieurs affectations | Enregistrer les participants | Deux participants assignés choisis, créneaux compatibles et sélection persistée | OK | QA Staffing |
| 15 | Responsable du compte rendu | Plusieurs participants | Désigner puis réattribuer | Responsable déplacé puis réattribué, l’autre participant ne peut pas déposer | OK | QA Staffing |
| 16 | Créneau unique | Deux créneaux proposés | Confirmer le créneau du client | Un seul créneau confirmé et visible | OK | QA Staffing |
| 17 | Rendez-vous passé | Call confirmé sans réalisation | Comparer confirmé et réalisé après le début de formation | Impossibilité distinguée du call réalisé | OK | Vitest |
| 18 | Compte rendu le jour même | Call confirmé et fichier fictif | Déposer et télécharger après recharge | Dépôt jour même distingué de la correction déposée après l’échéance | OK | QA Staffing |
| 19 | Validation et correction | Version déposée | Demander correction puis valider une nouvelle version | Validation refusée avant réalisation, correction motivée puis validation finale | OK | QA Staffing |
| 20 | Dérogation programme | Compte rendu à valider | Renseigner la dérogation puis déposer le PDF | Dépôt possible avec dérogation justifiée et auteur AMO persisté | OK | QA Operations |
| 21 | Jours calendaires | Fin de semaine et jour férié | Calculer J-7 et J+7 | Dates calendaires exactes | OK | Vitest |
| 22 | Changement d’heure | Dates de mars et octobre | Convertir une heure locale | Heure inexistante rejetée et première occurrence choisie | OK | Vitest |
| 23 | Transitions de criticité | Échéance autour de minuit Paris | Évaluer les changements | Surveillance, priorité puis critique | OK | Vitest |
| 24 | Persistance des alertes génériques | Livrable en retard | Actualiser plusieurs fois | Une alerte active après plusieurs chargements | OK | E2E alerte |
| 25 | Destinataire des délais | Livrable formateur | Comparer deux profils | Le profil responsable a une alerte, le second profil en a zéro | OK | E2E alerte |
| 26 | Escalade AMO | Livrable formateur critique | Comparer AMO et Formateur | Une alerte de supervision AMO est créée | OK | E2E alerte |
| 27 | Résolution des alertes | Document clôturé | Recalculer notifications | Les alertes se résolvent après validation | OK | E2E alerte |
| 28 | Report intelligent | Session avec livrables et affectation | Reporter la date | Report groupé des sessions restantes, intervalles, audit validé et sessions réalisées conservés | OK | E2E report de formation en Chromium et WebKit |
| 29 | Checklist d’annulation | Session future | Annuler et cocher une action puis actualiser | Checklists de session, d’annulation partielle et de clôture complète persistées | OK | E2E annulations Chromium et WebKit |
| 30 | Historique d’échéances | Session reportée | Consulter le journal | Historique des échéances accessible dans le stockage après rechargement | OK | E2E report |
| 31 | Socle commun | Formation et affectations | Créer tous les livrables attendus | Socle du dossier avec photos à valider automatiquement, support, audit et retour existants | OK | E2E socle, support partagé, retour et QA Staffing |
| 32 | Livrable personnalisé | Session active AMO | Créer le complément | Complément avec texte et lien, validation automatique et persistence | OK | E2E livrable complémentaire |
| 33 | Rattachement | Échantillons formation, session et affectation | Créer un document par périmètre | Rattachements formation, session et affectation enregistrés aux bonnes entités | OK | E2E demandes complémentaires |
| 34 | Absence de doublons | Complément déjà créé | Relancer la création | La même demande est rejetée dans le même périmètre, un support partagé conserve un seul document | OK | E2E doublon et support partagé |
| 35 | Droits documentaires | Fichier de cadrage et profils différents | Accéder avec le bon profil puis un autre | Accès limité au périmètre simulé | OK | QA Staffing |
| 36 | Dépôt multimodal | Document avec note | Déposer un fichier, un lien, du texte et du vocal | Fichiers, liens et texte validés. Une note vocale WAV est déposée et relue dans les deux moteurs | OK | E2E multimodal et QA Staffing |
| 37 | Note obligatoire | Dépôt fictif | Tenter sans note puis renseigner | Le dépôt sans note est refusé. Le dépôt avec note réussit | OK | E2E livrable complémentaire |
| 38 | Validation automatique et obligatoire | Types Support et Photos | Calculer le statut initial | Photo validée automatiquement et retour configuré soumis à validation AMO | OK | Vitest et E2E photos/retour |
| 39 | Historique des versions | Deux fichiers de cadrage | Déposer puis relire | Les deux fichiers du cadrage sont téléchargeables après recharge. L’ancienne version texte est conservée | OK | QA Staffing et E2E |
| 40 | Verrouillage et réouverture | Version validée | Tenter de modifier puis rouvrir en AMO | Dépôt verrouillé après validation, réouverture puis nouvelle version | OK | E2E livrable complémentaire |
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

Les 48 contrôles locaux sont exécutés. Les deux contrôles distants sont consignés sur la [PR 22](https://github.com/nourhnn/certif-ia-hub/pull/22) contient les liens CI et Preview du commit publié.
