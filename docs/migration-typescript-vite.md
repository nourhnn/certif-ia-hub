# Migration 2A — pont de compatibilité

Base V74 : 59eae49cd3ca801d09fccb4078833ff9394e2dc1. Ne pas fusionner avant recette.

`npm install` puis `npm run dev`, `npm run typecheck`, `npm run build`, `npm run preview`. Pour l’API locale, lancer `npm run dev:api` séparément. Vite proxy vers 8787 ; Vercel conserve le dossier api.

Les huit scripts classiques restent chargés dans l’ordre initial, les CSS et ressources originales sont copiés dans dist pour préserver les chemins et le cache. TypeScript strict couvre uniquement les nouveaux modules. Le service worker généré ajoute les bundles et change sa version selon le build. Les données localStorage et IndexedDB restent inchangées. Prévisualisation sur une autre origine = stockage séparé, jamais une migration automatique de données entre domaines.

Prochaines étapes : vérifier installation et build, recette de référence, tester le déploiement preview et le hors ligne, découpler les globales puis déplacer progressivement les modules. Ne pas supprimer les scripts historiques avant preuve de non-régression.

## Premier build et rangement initial

Commit c58bb48 : Vercel READY, TypeScript strict et Vite 6.4.6 compilés. Les scripts historiques sont déplacés à l’identique dans src/legacy, les CSS dans src/styles/legacy. Leur ordre est conservé. Le cache PWA et les chemins de build suivent ces déplacements. Les modules métier ne sont pas encore convertis. Recette navigateur requise avant fusion.

## Extraction des règles métier

Dates, durée, échéances et calculs de notes sont désormais des modules TypeScript utilisés par les scripts historiques via un pont temporaire HubDomain. Le point d’entrée charge les scripts classiques séquentiellement après avoir exposé ces règles. Le service worker est enregistré uniquement en build production. Les données fictives restent à isoler.
