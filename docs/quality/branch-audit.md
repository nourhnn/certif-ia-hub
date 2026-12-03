# Audit des branches GitHub

Inventaire des références distantes récupérées le 3 décembre 2026. La comparaison utilise `origin/main` à `59eae49` et la branche distante de refactoring à `f78751d`.

Le nombre de commits communs est calculé à la base de fusion. Les patches uniques proviennent de `git rev-list --right-only --cherry-pick`; une fusion squash ou des modifications combinées peuvent conserver des patches signalés comme uniques. Les PR proviennent d'une lecture groupée de toutes les PR du dépôt (20 résultats). Les branches historiques intégrées servent de référence. Les branches non intégrées peuvent contenir des décisions abandonnées ou du travail à examiner avant archivage. Les 24 références sont conservées.

| Branche | Tête et date | Retard / avance | Communs | Patches uniques | PR | Classement et risque de suppression |
|---|---|---:|---:|---:|---|---|
| `feat/agenda-formateur-v2-hybride` | `9ed59a7` · 2026-11-20 | 54 / 3 | 34 | 3 | [#1](https://github.com/nourhnn/certif-ia-hub/pull/1) (fusionnée) | Historique non intégrée / élevé |
| `feat/apple-like-hub-foundations` | `9b72b14` · 2026-12-01 | 32 / 2 | 56 | 2 | [#12](https://github.com/nourhnn/certif-ia-hub/pull/12) (fusionnée) | Historique non intégrée / élevé |
| `feat/cadrage-client-first-trainer-tasks` | `e67ccae` · 2026-12-01 | 28 / 16 | 60 | 16 | [#16](https://github.com/nourhnn/certif-ia-hub/pull/16) (fusionnée) | Historique non intégrée / élevé |
| `feat/cadrage-preparer-compte-rendu-formateur` | `d7fb633` · 2026-12-01 | 26 / 5 | 62 | 5 | [#18](https://github.com/nourhnn/certif-ia-hub/pull/18) (fusionnée) | Historique non intégrée / élevé |
| `feat/cadrage-v2-amo-formateur` | `e4a16c6` · 2026-11-23 | 45 / 2 | 43 | 2 | [#4](https://github.com/nourhnn/certif-ia-hub/pull/4) (fusionnée) | Historique non intégrée / élevé |
| `feat/hub-v3-real-ux-rework` | `7cc5627` · 2026-12-01 | 31 / 10 | 57 | 10 | [#13](https://github.com/nourhnn/certif-ia-hub/pull/13) (fusionnée) | Historique non intégrée / élevé |
| `feat/kpi-nps10-formation5-clients-bonus` | `181ef14` · 2026-11-23 | 52 / 4 | 36 | 4 | [#2](https://github.com/nourhnn/certif-ia-hub/pull/2) (fusionnée) | Historique non intégrée / élevé |
| `feat/mobile-navigation-cadrage` | `f0918b0` · 2026-11-23 | 42 / 3 | 46 | 3 | [#7](https://github.com/nourhnn/certif-ia-hub/pull/7) (fusionnée) | Historique non intégrée / élevé |
| `feat/mobile-v3-simple-navigation` | `f2741df` · 2026-12-01 | 30 / 8 | 58 | 8 | [#14](https://github.com/nourhnn/certif-ia-hub/pull/14) (fusionnée) | Historique non intégrée / élevé |
| `feat/scoping-calls-documents-ui` | `666e173` · 2026-11-23 | 46 / 5 | 42 | 5 | [#3](https://github.com/nourhnn/certif-ia-hub/pull/3) (fusionnée) | Historique non intégrée / élevé |
| `feat/scoping-calls-v3-ux` | `2a4bc2a` · 2026-11-24 | 32 / 1 | 56 | 1 | [#11](https://github.com/nourhnn/certif-ia-hub/pull/11) (ouverte) | À examiner / élevé |
| `feat/trainer-scoping-text-and-upload-ui` | `612e097` · 2026-12-01 | 24 / 7 | 64 | 7 | [#20](https://github.com/nourhnn/certif-ia-hub/pull/20) (fusionnée) | Historique non intégrée / élevé |
| `feat/trainer-scoping-v3-ux` | `29d2610` · 2026-11-24 | 32 / 6 | 56 | 6 | — | Historique non intégrée / élevé |
| `feat/v2-amo-optimisation` | `a4d907d` · 2026-11-24 | 39 / 0 | 49 | 0 | [#8](https://github.com/nourhnn/certif-ia-hub/pull/8) (fusionnée) | Historique intégrée / faible |
| `feat/v2-formateurs-staffing` | `899e5af` · 2026-11-24 | 33 / 0 | 55 | 0 | [#9](https://github.com/nourhnn/certif-ia-hub/pull/9) (fusionnée) | Historique intégrée / faible |
| `feat/v2-reporting-performance` | `d65716a` · 2026-11-24 | 32 / 1 | 56 | 1 | [#10](https://github.com/nourhnn/certif-ia-hub/pull/10) (ouverte) | À examiner / élevé |
| `fix/cadrage-icons-six-slots` | `8fce205` · 2026-11-23 | 44 / 5 | 44 | 5 | [#5](https://github.com/nourhnn/certif-ia-hub/pull/5) (fusionnée) | Historique non intégrée / élevé |
| `fix/cadrage-render-svg-icons` | `fc69c26` · 2026-11-23 | 43 / 1 | 45 | 0 | [#6](https://github.com/nourhnn/certif-ia-hub/pull/6) (fusionnée) | Candidate à l’archivage / moyen |
| `fix/cadrage-reopen-confirmed-preparer` | `f665fc1` · 2026-12-01 | 25 / 2 | 63 | 2 | [#19](https://github.com/nourhnn/certif-ia-hub/pull/19) (fusionnée) | Historique non intégrée / élevé |
| `fix/mobile-v3-purple-and-clean-home` | `748678e` · 2026-12-01 | 29 / 3 | 59 | 3 | [#15](https://github.com/nourhnn/certif-ia-hub/pull/15) (fusionnée) | Historique non intégrée / élevé |
| `fix/remove-cadrage-client-checkbox` | `b1599c9` · 2026-12-01 | 27 / 3 | 61 | 3 | [#17](https://github.com/nourhnn/certif-ia-hub/pull/17) (fusionnée) | Historique non intégrée / élevé |
| `main` | `59eae49` · 2026-12-02 | 0 / 0 | 88 | 0 | — | Active / élevé |
| `refactor/typescript-vite` | `f78751d` · 2026-12-03 | 0 / 36 | 88 | 36 | — | Active / élevé |
| `release/reporting-scoping-v3` | `c9c3417` · 2026-11-24 | 32 / 3 | 56 | 3 | — | Historique non intégrée / élevé |
