# Plan — insgt-photographers dependency upgrade, slice P1 (Angular 21)

**Status:** approved with amendments by the engineer, 2026-12-19; changed after two exception stops the same day (*Changes after approval*, at the end). The next stop is the handoff unless an exception stop comes first. Contract: `docs/architecture/dependency-upgrade-photographers.md` v12, §3 (P1's nine commits), §4 A1–A7, §6 checklist.
**Base:** insgt-photographers `main` @ `03605f9` (PS deployed as release `1797676064`, 5.8.0). Branch: `chore/dependency-upgrade-photographers-p1`. Rollback target: `1797676064`.
**K8 cutoff, frozen here:** 2026-12-12T05:00:00Z, applied with `--before` on every install.

## Commits and exact versions

The column on the right is from a lock-only trial of this sequence on `03605f9`'s lock, run 2026-12-19, with locks kept in `/tmp/slice-dependency-upgrade-photographers-p1/`. Each commit ends with `ng lint` exit 0 and `npm run build:prod` exit 0 (A1).

| # | Change | Install flag | Strict `npm ls --all` (trial) |
| --: | :-- | :-- | :-- |
| 1 | Remove `@types/node`, `@types/jasmine`, `angularx-flatpickr`, `ngrx-store-freeze` | `--legacy-peer-deps` | exit 1, 35 invalid (NgRx 19 and Cypress lines remain) |
| 2 | Remove Cypress (below) | `--legacy-peer-deps`, the last one (G7) | exit 1, 18 invalid (NgRx 19 lines remain) |
| 3 | `@ngrx/store`, `effects`, `router-store`, `operators`, `store-devtools` → 20.1.0. The same install aligns `@angular-eslint/template-parser` to 20.7.0, and the message says so | none | exit 0 |
| 4 | `angular-draggable-droppable` 9.0.1 and `angular-resizable-element` 8.0.4 first, then `angular-calendar` 0.32.2, as two installs in one commit (ops slice 2b's order; one install fails with `ERESOLVE`) | none | exit 0 |
| 5 | `@fortawesome/angular-fontawesome` 3.0.0, `fontawesome-svg-core` 7.3.1; icon packages stay 6.7.2; `:root { --fa-width: auto }` in `src/styles.css`, as insgt-ops `92edcc2a` | none | exit 0 |
| 6 | `typescript` 5.9.3; `@typescript-eslint/eslint-plugin`, `parser`, `utils` 8.75.0 | none | exit 0 |
| 7 | One install: framework and `compiler-cli` 21.2.27; CLI, `@angular/build`, `@angular-devkit/core` 21.2.33; NgRx 21.1.1; angular-fontawesome 4.0.0; angular-eslint 21.4.0 (all five); **CDK, Material and the date-fns adapter pinned `~20.2.14`** | none | exit 0 |
| 8 | CDK, Material, date-fns adapter 21.2.14 | none | exit 0 |

**Amendment 3, the Material split.** The trial left CDK, Material and the adapter at the lock's 20.1.0, and commit 7's install failed with `ERESOLVE`. That is npm's misleading peer-set report, the same one the PS-era trial hit when it split the Angular 21 install. With the three pinned to `~20.2.14` in the same install, it resolves. 20.2.14 peers `^20.0.0 || ^21.0.0` (`npm view`). So commit 7 also moves them within their 20.x line, from 20.1.0 to 20.2.14, and commit 8 holds the CDK 21 overlay change on its own. If commit 7 fails to build, commits 7 and 8 become one install and the handoff says so.

**Commit 2, Cypress.**
- `npm uninstall cypress @cypress/schematic`.
- `git rm -r cypress/ cypress.config.ts cypress.env.example.json`.
- Delete four `angular.json` targets: `cypress-run`, `cypress-open`, `ct` and `e2e`. Remove `@cypress/schematic` from `cli.schematicCollections`; it has to go, or `ng update` in commit 7 fails to load the collection.
- Remove the `e2e`, `cypress:open` and `cypress:run` scripts.
- Remove the Cypress command lines and *Cypress* section from the repo's `CLAUDE.md`, and the *Testing* section from `README.md`.

These stay:
- `.gitignore:48–49`, so the untracked `cypress.env.json`, which holds test credentials, stays ignored.
- That file itself, and `cypress/.DS_Store`. Both are untracked; the handoff names them for the engineer to delete.
- The `data-cy` attributes in templates: they are harmless, and removing them would be a template change.

After the commit, `git grep -n -i cypress -- ':!package-lock.json'` should find only `.gitignore:48–49`, and lint and build should pass.

## What the guides and packages say

- **NgRx 20 and 21** (migration guides `v20.md` and `v21.md`, read raw from the ngrx/platform repo on 2026-12-19). v20's breaking changes are `@ngrx/signals` state, `@ngrx/entity`'s `getInitialState`, and the removal of `act`. v21's are in `@ngrx/signals` and `@ngrx/eslint-plugin` only. The app uses none of them: `grep -rn -E "@ngrx/(signals|entity|component-store|eslint-plugin)|tapResponse|\bact\(|getInitialState" src package.json .eslintrc.json` → empty. Neither version ships an `ng update` migration.
- **angular-calendar 0.32.2** (tarball). `ComponentFactoryResolver` count in its `.mjs` is 0 (A3). It no longer passes `trackBy*` to custom templates. `scheduler-calendar.component.html:119` and `schedule-index.page.html:82` still declare them, but their loops track by `event.id` and `day.date`. It needs date-fns `^4.0.0`; the app has `^4.1.0`.
- **Font Awesome core 7.** 93 of 107 icon elements set no `[fixedWidth]` and would widen. The `--fa-width: auto` line prevents that (A4); checklist item 12 is the proof.
- **angular-eslint 21.4.0** (`dist/configs/recommended.json`, 20.7.0 against 21.4.0). The `.ts` set is unchanged. The template set adds `@angular-eslint/template/prefer-control-flow` as `error`. **Adopted** (the engineer): 0 findings, since `src` has 0 `*ngIf`, `*ngFor` and `ngSwitch`.

## Migrations (amendments 1, 2 and 8)

CLI 20.3.43's `ng update --help` says `--from` and `--to` are "only available when a single package is updated, and only with 'migrate-only'". Unless `--allow-dirty` is given, `ng update` refuses a tree with modified or untracked files. So the npm install in commits 7 and 8 runs first. Then, before the commit, one command per package, with CLI 21's help re-read first:

- Commit 7: `ng update @angular/core --migrate-only --from 20.3.36 --to 21.2.27 --allow-dirty`, then the same for `@angular/cli` (20.3.43 → 21.2.33).
- Commit 8: `@angular/cdk` and `@angular/material` (20.2.14 → 21.2.14).

`@angular/core` 21.2.27's migrations, against this app:

| Step | Here |
| :-- | :-- |
| `provideZoneChangeDetection()` for zone apps | Already at `app.config.ts:38` |
| Control-flow migration | Nothing to convert |
| `ApplicationConfig` from `@angular/core` | Already, `app.config.ts:4` |
| `Router.getCurrentNavigation`, `lastSuccessfulNavigation` | 0 hits |
| Bootstrap options → providers | `main.ts` passes none |
| `FormArray` directive name conflict | 0 hits |
| CDK overlays may use the native top layer | Commit 8's watch item: dialogs, menus, tooltips (checklist items 3–8) |
| Host-binding type checks | The build shows them |

**Stops.** An edit under `src/` that this table does not predict is an exception stop. An edit to `angular.json` or a tsconfig is not: the handoff lists it with the migration that made it. The predeploy review is skipped unless a migration edits a file under `src/`.

## Stylesheet differences (amendment 4, A7)

Each commit's production build goes to `/tmp/slice-dependency-upgrade-photographers-p1/build-<n>`. Its global stylesheet is compared with the previous commit's. The comparison splits the CSS into rules, then lists the rules added and removed and the size change. Every commit where it differs gets an entry in the handoff. Expected: commits 5 (Font Awesome) and 8 (Material).

## Expected audit at HEAD (amendment 7, A6)

**31 advisories, 0 production, 0 critical** (trial of commit 8). That is not the 9 the engineer expected. The difference is the 22 tar advisories (21 high, 1 moderate). At Angular 21 they still reach the tree through `@angular/cli` 21.2.33 → `pacote` 21.5.1 → `tar ^7.4.3`. CLI 22 has no `pacote`. The PS handoff's "a Tailwind bump would clear them" holds only together with P2: P2 plus Tailwind 4.3.5 leaves no tar in the lock (trial). The 31 are:

| Advisories | Through | Cleared by |
| :-- | :-- | :-- |
| 22 tar (21 high, 1 moderate) | `@angular/cli`, `@tailwindcss/postcss` | Angular 22 and Tailwind 4.3.5 together (P2) |
| 8 moderate: css-what ×3, glob ×2, minimatch ×2, semver | `@angular/build`, `@angular/cli`, `@angular/compiler-cli`, `@angular-eslint/schematics` | Angular 22 |
| 1 moderate, postcss-selector-parser | `@tailwindcss/typography` | Removing it |

Per commit (trial): commit 2 clears Cypress's 7 (extract-zip ×2, qs ×4, uuid), and commit 7 clears the critical vite advisory. No other commit changes the count, and none adds an advisory.

## Checks at the end

- `ng lint` and `npm run build:prod` exit 0.
- Strict `npm ls --all --no-legacy-peer-deps` exits 0.
- The bundle's `ng-version` is 21.2.27.
- `grep -c ComponentFactoryResolver` over the calendar's `.mjs` is 0.
- The audit matches the count above.
- Bundle size compared with PS's 1.87 MB / 409.72 kB.

The handoff carries:
- The Mac block: `npm install` with no flag, then `git status` must be empty.
- §6's checklist and the stylesheet differences.
- Merge commands, and how to build commit 7 alone.

## Unverified

- Lint and build at each commit are first run during implementation.
- Whether the migrations edit anything; the table predicts no `src/` edit.
- Overlay stacking and icon widths: the engineer's checklist.

## Changes after approval (2026-12-19)

**Stop 1, commit 7: the `@angular/core` migrations edited `src/`.** The control-flow migration removed an unused `CommonModule` import from `fab-button.component.ts` and `order-created-by.component.ts`. The engineer's decision: revert both, done. If the Angular 21 build had warned about the unused imports, the fallback was to keep the removal; it did not warn. Rules for the migrations still to run: an edit under `src/` that only removes an unused import or reformats is reverted and listed, and anything else under `src/` is a stop. That run also fetched a temporary `@angular/cli` 22.3.2 (published 2026-12-16 18:59 UTC), inside K8's window: design v13, G12. From then on, every `ng` command runs with `NG_DISABLE_VERSION_CHECK=1`.

**Stop 2, commit 7: the build failed.** There were two TS2554 errors at `src/app/app.component.ts:84` and `:89`: Angular 21's host-binding type check, with `@HostListener` passing `$event` to handlers that take no argument.
- The engineer chose fix (a): drop `, ['$event']`. The predeploy review is waived, since the compiler forced the edit and the build proves it.
- §6 gains a resize and rotate item.
- The rejected fix (b) was `typeCheckHostBindings: false`. Both were trialled in a scratch copy and both built.

The CLI's `update-typescript-lib` migration removed `lib` from `tsconfig.json`; the engineer accepted it, to be listed.

**Rules from stop 2 on:**
- A compiler error whose minimal fix only removes an unused argument, import or variable: apply it, list it, continue.
- An edit under `src/` by an official Material or CDK migration: keep it if lint and the build pass, and show the diff at the handoff.
- Anything else under `src/`, or a build failure that needs a judgment call, is still a stop.

**Commit 9 dropped.** Tailwind 4.3.5 clears no advisory while Angular 21's CLI still pulls in `tar`, so in P1 it adds visual risk with no payoff. It moves to P2, with its stylesheet differences as acceptance (design v13).

**After the handoff: commit 8 keeps overlays out of the top layer.** The engineer found that the order dialog's photo gallery opened behind the dialog. CDK 21 puts the dialog in the browser's top layer, and Fancybox appends its viewer to `<body>`. With the engineer's approval, commit 8 was amended to provide `OVERLAY_DEFAULT_CONFIG` with `usePopover: false` in `src/app/app.config.ts`, as insgt-ops `58c93644`. Lint, the build and strict `npm ls` pass, and the global stylesheet is byte-identical to commit 8's (design v14).

**After the handoff: commit 9, the photo viewer.** At the engineer's request, the viewer no longer writes `#gallery-N` into the URL, and closing it, by ✕, swipe or Escape, leaves the order dialog open. Lint, the build and strict `npm ls` pass, and the global stylesheet is unchanged (design v15).
