# Styles Certif-IA Hub

Cascade volontairement préservée pendant la migration :
1. `foundation/fonts.css`
2. `foundation/tokens.css`
3. `foundation/base.css`
4. `layout/shell.css`
5. `foundation/components.css`
6. `responsive/base.css`
7. `overrides/extra.css`
8. `themes/atelier.css`
9. `features/operations.css`
10. `features/agenda.css`
11. `features/kpi.css`
12. `features/scoping.css`
13. `overrides/apple-ui.css`
14. `overrides/hub-ux.css`
15. `responsive/mobile.css`

Les règles de thème sombre existantes restent dans leurs feuilles d’origine déplacées ; ne pas les réordonner sans tests visuels. Les tokens historiques sont dans foundation/tokens.css, les tokens Atelier dans themes/atelier.css. Les overrides restent explicites pour éviter une régression de spécificité. Aucun changement de design prévu dans ce lot.

La séquence reste portée par `index.html`. La portion de règles présente à la fois dans `responsive/base.css` et en tête de `overrides/extra.css` est conservée dans `responsive/base.css`. Cette suppression produit le même bundle Vite et le même rendu sur les captures comparées. Les règles historiques restantes qui emploient `!important` et les tokens Atelier sont documentés dans le [rapport technique](../../docs/quality/technical-audit.md).

Le [Design System Atelier V2](../../docs/architecture/design-system-v2.md) documente les tokens et les composants. La liste des feuilles reste identique.
