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
