# Recette Atelier V2

45 contrôles réussis sur 60. 15 contrôles restent à vérifier au niveau demandé. Les résultats partiels figurent dans les preuves.

| ID | Précondition et action | Attendu | Résultat | Preuve ou limite |
| --- | --- | --- | --- | --- |
| 01 | Dashboard AMO, ouvrir la route | Une entrée active | OK | E2E navigation |
| 02 | Accueil Formateur, ouvrir la route | Une entrée active | OK | E2E navigation |
| 03 | Fiche formateur, ouvrir la route | Formateurs ou Plus actif | OK | E2E navigation |
| 04 | Cadrage, entrer l’URL | Cadrage actif seul | OK | E2E navigation |
| 05 | Retour depuis une fiche | Cadrage de nouveau actif | OK | E2E navigation |
| 06 | Actualiser le cadrage | Une entrée active | OK | E2E navigation |
| 07 | Ouvrir Plus sur mobile | Seul Plus est sélectionné | OK | E2E WebKit |
| 08 | Placer le focus clavier dans le menu | Contour visible | OK | E2E Chromium et WebKit |
| 09 | Parcourir les en-têtes AMO | Grammaire visuelle commune | À vérifier | Captures disponibles |
| 10 | Parcourir les en-têtes Formateur | Grammaire visuelle commune | À vérifier | Captures disponibles |
| 11 | Changer les données affichées | Contexte calculé | À vérifier | Couverture des titres incomplète |
| 12 | Comparer les actions primaires | Même capsule | OK | Échantillon Chromium, actions visibles sur 15 routes à 320 et 1440 px |
| 13 | Comparer les actions secondaires | Même hiérarchie | OK | Échantillon Chromium, actions visibles sur 15 routes à 320 et 1440 px |
| 14 | Annuler une formation | Confirmation conservée | OK | E2E Sprint 3 |
| 15 | Essayer une action désactivée | Aucune action | À vérifier | Catalogue disponible |
| 16 | Répéter l’acceptation | Aucune double affectation | OK | QA Operations, staffing |
| 17 | Examiner les formulaires | Libellés visibles | À vérifier | Inventaire exhaustif en attente |
| 18 | Soumettre un formulaire invalide | Erreur explicite et associée | À vérifier | Exemple disponible dans le catalogue |
| 19 | Tabuler vers un champ | Contour visible | OK | E2E focus du champ Période, Chromium et WebKit |
| 20 | Sélectionner un filtre | État sélectionné identifiable | OK | E2E groupes Livrables, état aria-pressed |
| 21 | Activer les segments au clavier | Boutons utilisables | OK | E2E groupes Livrables, activation par Entrée |
| 22 | Parcourir un groupe long à 320 px | Défilement utilisable | À vérifier | Largeur de page mesurée |
| 23 | Comparer les cartes des modules | Surfaces plates | À vérifier | Contrôle visuel à terminer |
| 24 | Ouvrir Réglages et Plus | Couches visibles et cohérentes | À vérifier | Ouverture contrôlée, cohérence visuelle à valider |
| 25 | Comparer les glyphes | Taille et style cohérents | À vérifier | Bibliothèque partagée |
| 26 | Inspecter la police dans les deux thèmes | Police système | OK | E2E typographie |
| 27 | Rendre À fournir | Badge informatif avec glyphe | OK | Unitaire statut |
| 28 | Rendre Refusé | Badge rouge avec croix | OK | Unitaire statut |
| 29 | Rendre Validé | Badge vert avec coche | OK | Unitaire statut |
| 30 | Rendre En retard | Badge rouge avec glyphe de calendrier | OK | Unitaire statut |
| 31 | Comparer Refusé et En retard | Texte et glyphes distincts | OK | Unitaire statut |
| 32 | Afficher un livrable non validé hors délai | Deux badges visibles | OK | E2E livrable à corriger hors délai sur les deux moteurs |
| 33 | Comparer le même livrable entre espaces | Même statut | OK | E2E même livrable et mêmes familles sur les routes AMO et Formateur |
| 34 | Rendre un état inconnu | Fallback neutre et texte échappé | OK | Unitaire statut |
| 35 | Mesurer les six familles claire et sombre | Contraste supérieur ou égal à 4,5:1 | OK | E2E badges |
| 36 | Formater 9,2 | 9,2/10 | OK | Unitaire KPI |
| 37 | Formater 4,8 | 4,8/5 | OK | Unitaire KPI |
| 38 | Formater 8400 | 8 400 € | OK | Unitaire KPI |
| 39 | Formater un total de missions | Entier français | OK | Unitaire KPI, valeur 0 |
| 40 | Formater zéro | 0 | OK | Unitaire KPI |
| 41 | Formater une donnée absente | Tiret et nom accessible | OK | Unitaire KPI |
| 42 | Rendre l’état en cours de chargement | État occupé accessible | OK | Unitaire KPI, rendu partagé |
| 43 | Rendre une erreur de récupération | Message explicite | OK | Unitaire KPI, rendu partagé |
| 44 | Fournir un seul point | Aucun graphique | OK | Unitaire KPI |
| 45 | Fournir quatre points de fixture | Série traçable et description accessible | OK | Unitaire KPI |
| 46 | Comparer des périodes différentes | Pas de variation | OK | Unitaire KPI |
| 47 | Calculer une variation sur référence 0 | Pas de variation relative | OK | Unitaire KPI |
| 48 | Mesurer le contraste clair | WCAG AA sur la sélection contrôlée | À vérifier | Badges validés, couverture des autres composants incomplète |
| 49 | Mesurer le contraste sombre | WCAG AA sur la sélection contrôlée | À vérifier | Badges validés, couverture des autres composants incomplète |
| 50 | Afficher le focus sur chaque famille interactive | Contour visible | À vérifier | Réglages vérifié, couverture générale à compléter |
| 51 | Utiliser le dialogue au clavier | Entrée, Tab, Échap | OK | E2E focus |
| 52 | Ouvrir et fermer Réglages | Focus interne et retour à l’action d’origine | OK | E2E focus |
| 53 | Chercher les boutons iconographiques | Noms accessibles | À vérifier | Réglages, Plus et fermeture vérifiés |
| 54 | Activer reduced motion | Animation de dialogue neutralisée | OK | E2E typographie et mouvement |
| 55 | Mesurer les cibles au tactile | 44 × 44 px sur contrôles prioritaires | À vérifier | Objectif CSS, mesures exhaustives en attente |
| 56 | Mesurer la largeur à 320–1440 px, 2 thèmes | Aucun débordement de page sur les routes capturées | OK | 168 routes capturées, Monthly 768 inclus |
| 57 | Exécuter le parcours staffing existant | Autorisation et affectation préservées | OK | QA Operations et Staffing |
| 58 | Exécuter le cadrage existant | Créneaux et sélection client préservés | OK | QA Staffing |
| 59 | Exécuter dépôt, revue et réouverture | Cycle du document préservé | OK | E2E Sprint 3 |
| 60 | Recharger, changer de rôle et passer hors ligne | Persistance et filtrage préservés | OK | E2E Sprint 3, routes et offline Chromium |
