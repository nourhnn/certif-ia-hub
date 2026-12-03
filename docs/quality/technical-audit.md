# Audit de clôture — sprint 2

État constaté sur 1725b64 (3 décembre 2026). Main reste 59eae49. Preview uniquement.

## Dépendances

Dix dépendances directes de développement : Vite, TypeScript, @types/node, Vitest, ESLint, @eslint/js, typescript-eslint, Prettier, @playwright/test et playwright. Pas de dépendance npm de production déclarée. Node 22.x. Le double nom Playwright est intentionnel pour les scénarios historiques qui importent playwright directement. Le lockfile n'est pas encore versionné : risque de dérive transitive. Le job dependency-audit génère un lockfile et un rapport npm audit, bloque sur les vulnérabilités high/critical ou un résultat non interprétable. Le rapport doit être lu avant validation ; aucune affirmation d'absence de vulnérabilité à ce stade. Ne pas appliquer npm audit fix --force sans recette.

## Branches historiques

24 branches recensées : main (production), refactor/typescript-vite (migration), 16 feat/*, 5 fix/* et 1 release/* (22 historiques au total). Les anciennes branches sont conservées ; aucune suppression ni fusion sans validation. Vérifier la divergence et les PR ouvertes avant archivage. Les noms et têtes sont consultables dans GitHub.

## Recette et dette

- 59 tests unitaires et 8 smoke tests réussis sur bf0064b ; suite Operations réussie.
- QA AMO : sélection de carte rendue ambiguë par du texte secondaire ; ciblage par titre exact. Staffing et offline restent à valider.
- 9 avertissements ESLint connus ; formatage global et migration des scripts classiques non achevés.
- Revoir le service worker et la comparaison visuelle V74 ; installation native non validée.
- Les données de démonstration et les rôles côté navigateur ne garantissent pas la confidentialité réelle.
- L'historique public doit être examiné pour d'éventuelles données personnelles ; la correction d'une fixture dans la branche ne purge pas les versions précédentes.
- L'API de synthèse nécessite un audit d'authentification, d'autorisation, de limitation de débit et de gestion des secrets avant usage réel ; aucun secret ne doit être ajouté au dépôt.
- Contrats de sources de vérité proposés ; pas de connexion réelle ni de persistance du moteur de synchronisation.

## Résultats vérifiés

Run 46998160470 : 59 tests unitaires, 9 tests navigateur réussis (dont rechargement hors ligne Chromium), 1 scénario WebKit offline ignoré. Run 46998447860 : audit npm en échec, 2 vulnérabilités critiques et 1 modérée. Les détails des dépendances et corrections sont nécessaires ; le job imprime désormais les noms, plages affectées et correctifs proposés avant de bloquer. Aucune mise à jour aveugle ni validation de sécurité.

Audit 46998638860 : vitest et tinypool critiques, @vitest/mocker modérée ; npm propose vitest 5.1.2 (migration majeure). Mise à niveau ciblée vers cette version exacte, sans npm audit fix --force. Compatibilité Node/Vite et résultat de l'audit à vérifier dans la CI ; aucun changement métier.
