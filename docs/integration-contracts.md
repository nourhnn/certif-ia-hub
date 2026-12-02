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
