# Sprint 3 · Implémentation

La branche `feat/sprint-3-business-workflows` part de `8cf2af3`. La PR est empilée sur `refactor/typescript-vite` car la PR 21 reste ouverte.

- **Staffing.** `src/domain/proposals.ts` porte la visibilité, les délais et les seuils de relance. Les deux espaces manipulent les mêmes enregistrements `db.proposals` et `db.assignments`. Le parcours AMO autorise puis déclenche l’envoi individuel ou groupé. La réponse et l’affectation sont enregistrées séparément. Un ancien dossier accepté avant le Sprint 3 peut encore être résolu par l’AMO.
- **Cadrage.** `src/domain/scoping.ts` calcule le J-14, l’onboarding tardif et le risque temporel. Un cadrage conserve son identifiant par formation, ses participants et le responsable du compte rendu. Les versions et décisions sont historisées dans le dossier. Les fichiers continuent de résider dans IndexedDB.
- **Échéances.** `src/domain/deadlines.ts` calcule les jalons et transitions de criticité en date de Paris. Les alertes documentaires progressives vivent dans les notifications persistées et sont recalculées depuis l’application. Le report de session ou de formation enregistre les dates et échéances précédentes. L’annulation d’une session génère une checklist et conserve les autres sessions, documents et événements.
- **Livrables.** Les demandes complémentaires ont un rattachement explicite et un protocole de dépôt configuré. L’interface de dépôt contrôle la note, les fichiers jusqu’à 12 Mo et les liens HTTPS. Elle conserve auteur, date, contenu et décisions. Les versions validées restent verrouillées jusqu’à une réouverture AMO. La dérogation programme est enregistrée dans le dossier.
- **Sécurité.** Le point d’entrée hébergé de synthèse renvoie une indisponibilité explicite pour les POST. La synthèse Ollama reste disponible via le serveur local. Les opérations éditoriales et les notifications utilisent des données fictives. WhatsApp reste une suggestion locale. La déclaration d’envoi est une déclaration humaine, sans événement réseau côté Hub.

## Compatibilité et limites

Le stockage conserve l’enveloppe V1, la clé historique et les identifiants. Les champs ajoutés sont facultatifs pour les dossiers sauvegardés avant le sprint. Les anciens délais datés restent lisibles. Un fichier historique de cadrage sans inventaire de versions conserve son pointeur de lecture. Les versions de pièces jointes déposées depuis le sprint ont une clé distincte.

Les règles métier sont partagées par le pont TypeScript existant. Les composants classiques restent en place pour les interactions touchées. La capacité et les doubles actions sont contrôlées dans un seul état local. Un serveur transactionnel devra vérifier les mêmes transitions pour des acteurs ou onglets concurrents, appliquer les autorisations et persister les événements de manière atomique.

L’application ouverte ou redémarrée recalcule les alertes, y compris à partir de son cache local. Une notification hors application nécessite une planification serveur, des abonnements Push authentifiés et une politique de consentement. Les liens externes sont validés syntaxiquement et leur accès dépend du fournisseur. Les notes vocales peuvent être déposées comme fichiers audio et relues dans les formulaires compatibles. L’éditeur de retour accepte la rédaction et la dictée du clavier. La transcription hébergée reste indisponible. Les nouveaux fichiers sont stockés sous la forme octets + type dans IndexedDB, le lecteur reconnaît toujours les anciens Blob.

Les travaux restant à valider sont listés dans le [bilan](sprint-3-closure.md) et suivis dans la [recette](../quality/sprint-3-recipe.md).
