# Dependency Upgrade — insgt-photographers, Angular 20.1.0 → 22

**Repo:** `apps/insgt-photographers` · **Platform:** S3 + CloudFront, manual deploy from the Mac (`docs/services/insgt-photographers.md`, *Deployment*)
**Status:** v9, 2026-12-19. **Signed off by the engineer and a contract from this version** (review of v7, §7). No code has changed.
**Baseline:** `main` @ `b08f0043`, tree clean. It shipped as 5.7.0, from `environment.prod.ts:3`; `package.json:3` and `environment.ts:3` say 5.6.0 (F9). *v9:* v1–v8 said "app version 5.6.0".
**Parent:** `dependency-upgrade.md` (v24, "ops doc" below). This is a delta: version constraints (§3), the soak rule (D15), the release-age rule (K8), the Node rule (D19), the error-reporting slice (D16) and the "fits" rule for lagging libraries (§3.2, v13) are cited from it and not restated. Its non-goal 7 keeps photographers out of *that* upgrade; this document is the photographers one.

## 1. Purpose and non-goals

Angular 20 left LTS on 2026-11-28 (angular.dev/reference/releases), and the lock holds 20.1.0 exactly, so production runs an unpatched major. Move the app to Angular 22 in slices that each deploy alone; P1 alone returns it to a supported line (21). The beneficiary is the engineer: no slice is meant to change what photographers see.

Non-goals: `tailwind.config.js` (neither deleted nor wired in; F6); Cypress component testing (stays broken; F4); new unit tests; zoneless, OnPush adoption, or any refactor; Font Awesome icon packages beyond what `angular-fontawesome` forces (G4); rules a newer angular-eslint adds to its recommended set (G3); ESLint 10, Cypress 16 and zone.js 0.16 (P3, unscheduled).

## 2. Current state (facts, read 2026-12-19 on `b08f0043`)

- **Already done here** (each a slice of work in ops): standalone + `bootstrapApplication` (`src/main.ts:1`); new control flow (`grep -rho -E "\*ngIf|\*ngFor|ngSwitch" src --include=*.html` → empty); `provideZoneChangeDetection` and `withFetch()` (`src/app/app.config.ts:38`, `:51`); `strictTemplates: true` (`tsconfig.json:43`); `@angular/build:application`; Tailwind 4.
- **Versions in the lock:** Angular 20.1.0; NgRx 19.2.1 (peers `@angular/core ^19.0.0`); angular-calendar 0.31.0 with angular-draggable-droppable 8.0.0 and angular-resizable-element 7.0.2; angular-fontawesome 2.0.1 (`^20.0.0`); TypeScript 5.8.3; angular-eslint 20.1.1; ESLint 9.31.0; Cypress 14.5.1; `@types/node` 12.20.55. `.tool-versions`: `nodejs 22.12.0`, and the Mac runs exactly that in the repo (`node -v` → `v22.12.0`, engineer, 2026-12-19), below Angular 22's floor.
- **Checks that work:** `ng lint` (exit 0, "All files pass linting"). The build has not been run (P0).

Findings:

- **F1 — the calendar is ops' F5 again, and it is a runtime fault here.** 0.31.0 injects `ComponentFactoryResolver` (`grep -rho ComponentFactoryResolver node_modules/angular-calendar --include=*.mjs | wc -l` → 6), which core 22 does not export (ops doc §3.2, v13). The tooltip directive is bound at `src/app/scheduler/calendar/scheduler-calendar.component.html:184` and `:208`. 0.32.2 peers core `>=20.2.0`, draggable `^9.0.1`, resizable `^8.0.0` (`npm view`).
- **F2 — the strict peer check must be `--all`.** `npm ls --no-legacy-peer-deps` exits 0 on main; `npm ls --all --no-legacy-peer-deps` exits 1 with 32 `invalid` lines: 10 are NgRx 19's `^19.0.0` against core 20.1.0, and 22 are `@types/node` 12.20.55 against `>=18` (`@inquirer/*`) and `^20.19.0 || >=22.12.0` (vite, optional peer). `@typescript-eslint/*` 8.36.0 peers `typescript >=4.8.4 <5.9.0`, valid today and invalid from TypeScript 5.9. What let that install is not in the config: on the Mac, in the repo, `npm config get legacy-peer-deps` prints `false` (engineer, 2026-12-19). So it was a flag on a past command (`--legacy-peer-deps` or `--force`), and a plain `npm install` fails today.
- **F3 — no runtime error reporting.** `grep -rn -i -E "honeybadger|ErrorHandler" src package.json` → empty. A soak here proves nothing today.
- **F4 — Cypress cannot log in.** `cypress/support/e2e.ts:17` has `import './commands'` commented out. Component testing names `bundler: 'webpack'` (`cypress.config.ts:18`) and `@angular-devkit/build-angular` is not installed. No `*.spec.ts` exists, `angular.json` has no `test` target, and `tsconfig.spec.json` names a missing `src/test.ts`.
- **F5 — three packages have no import in `src`:** `@types/jasmine`, `angularx-flatpickr`, `ngrx-store-freeze` (`grep -rn -E "flatpickr|store-freeze|storeFreeze" src` → empty; no specs).
- **F6 — separate finding, out of scope.** `src/styles.css` has no `@config` (`grep -n "@config" src/styles.css` → exit 1), so Tailwind 4 never reads the 597-line `tailwind.config.js`. It is dead weight, or theme tokens were lost in the Tailwind 4 move. Needs its own audit.
- **F7 — closed 2026-12-19.** `main` was ahead of production by `87395d0` and `becf115` (image handler V2); the engineer has since deployed `b08f0043` (§6). The engineer reported them settled on 2026-12-19, so this prerequisite is met. The service doc's rollback target `1754944302` dates from August 2025.
- **F8 — nothing reads `@types/node`.** `tsconfig.app.json:6` has `types: []`, `cypress/tsconfig.json:6` has `types: ["cypress"]`, and `grep -rn -E "from '(node:|fs|path|os|child_process)|require\(|process\.|NodeJS\.|Buffer" src cypress cypress.config.ts --include=*.ts` finds only a commented line (`cypress/support/component.ts:20`). 12.20.55 looks like scaffold residue. The peers that reject it (F2) are optional or belong to packages that do not need it installed.
- **F9 — the version is hand-kept in three places, four with the lock, and they had drifted.** At `b08f0043` the production build carries `version:"5.7.0"` (`chunk-25USFRLJ.js`; `"5.6.0"` in no output file), because `environment.prod.ts` replaces `environment.ts`. Only the sidenav reads it (`app.component.html:68`). The service worker's update check compares manifest hashes (`ngsw-worker.js:1723–1731`), so the string is cosmetic and bumps stay with the engineer. P0 aligns the strings to 5.7.0 and reports the commit SHA as Honeybadger's revision; single-sourcing the version is not in this upgrade.

Verified externally: Angular 21 takes Node `^20.19.0 || ^22.12.0 || ^24.0.0` and TypeScript `>=5.9.0 <6.0.0`; Angular 22 takes Node `^22.22.3 || ^24.15.0 || ^26.0.0` and TypeScript `>=6.0.0 <6.1.0` (angular.dev/reference/versions). A set `PORT` beats `ng serve`'s port option (next.angular.dev/cli/serve). angular-calendar's current line needs Angular 20.2 or later (package README). Angular 22 makes OnPush the default for a component with no explicit strategy, renames the old default `Eager`, and ships an update migration that adds `Eager` (blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0). The `@angular/core` 22.0.0 release notes list the `?.`-returns-`undefined` change and fixes to its migration. angular-fontawesome 3.x supports Angular 20 and 4.x Angular 21, each with Font Awesome 5, 6 and 7 icon packages (package README, compatibility table). Read from the registry on 2026-12-19 (`npm view`): angular-fontawesome 3.0.0 peers core `^20.0.0` and depends on `fontawesome-svg-core ^7.0.0`; 4.0.0 peers `^21.0.0` with core `^7.1.0`; NgRx 20.1.0 peers `@angular/core ^20.0.0` and 21.1.1 `^21.0.0`; `@angular/compiler-cli` 20.3.35 peers `typescript >=5.8 <6.0`.

## 3. Delivery slices

Prerequisite for every slice, met on 2026-12-19: the engineer deployed `main` and reported it settled (F7, §6). D15 applies: one slice, one deploy, one soak; a soak gates the next deploy, not the next slice's work. K8 applies to every lock entry a slice adds or changes. **Working day:** for this app's baseline window (D15 item 6) and soaks, a working day is a day with at least one scheduled shoot; the windows straddle the holidays, and a day with no photographer on the app is not evidence.

| Slice | Scope | Needs | Visible to photographers | Deploy |
| :-- | :-- | :-- | :-- | :-- |
| **P0** | Make the checks trustworthy. No existing version moves. (a) Baseline `ng build` and `npm run build:prod` with `--output-path` outside the tree. (b) A stubbed Cypress smoke: `cy.intercept` only, no ngrok; log in, open the scheduler, hover the tooltips at `:184` and `:208`. (c) Honeybadger error reporting, as ops slice 0 did (D16). (d) Remove the three packages of F5. | F7 deployed | Nothing | Yes: (c) only counts once it is live. Opens the baseline window |
| **P1** | One deploy, eight commits (below). | P0 merged to start; P0 deployed, with D15 item 6's two-working-day baseline window met, to deploy | Nothing | Yes. Back on a supported major |
| **P2** | Angular 22, NgRx 22, angular-fontawesome 5, TypeScript 6.0, angular-eslint 22, and `@typescript-eslint/*` at a version whose range admits 6.0, as one commit after any migration-only commits its plan names. `PORT=4400` in the platform's `Procfile.dev:20`. `eslint.config.js` changes only as G3 allows. Any P3 item Angular 22 forces is pulled forward here, by name, in P2's plan. | P1 merged to start; P1 soaked to deploy | Nothing | Yes |
| **P3** | **Unscheduled (G8).** Cypress 16 with `@cypress/schematic` 6, ESLint 10, zone.js 0.16 (a runtime change; Angular 22 accepts `~0.15.0`). Each waits until it forces itself. | — | — | — |

**P1's commits.** The Angular 21 commit holds only what cannot move before it; everything that fits on Angular 20 goes first, alone. Each commit is built and smoked, and A4 holds at every commit from (2) on.

| # | Commit | Why here |
| :-- | :-- | :-- |
| 0 | `.eslintrc.json` → flat config on angular-eslint 20, alone | Type-aware rules can change findings when types change, so nothing rides with it |
| 1 | `.tool-versions` → `nodejs 22` (ops' pin, D19); `@types/node` removed (F8), or taken to 22 if the plan's build shows a need | Clears 22 of F2's 32 `invalid` lines |
| 2 | NgRx 20 | Peers `^20.0.0`, valid on 20.1.0; repairs today's invalid state by itself |
| 3 | Angular 20.3.x | Single concern |
| 4 | angular-calendar 0.32.2, draggable 9.0.1, resizable 8.x | Needs core `>=20.2.0` (F1) |
| 5 | angular-fontawesome 3.x with `fontawesome-svg-core` 7 | Core 7 and ops' `--fa-width` finding land apart from the Angular hop (G4) |
| 6 | TypeScript 5.9 with `@typescript-eslint/*` | Angular 20.3 accepts `>=5.8 <6.0` |
| 7 | Angular 21, NgRx 21, angular-fontawesome 4, angular-eslint 21 | What cannot move earlier |

Consecutive "Nothing" rows are the nature of an upgrade, not a sequencing fault; the order is risk order, and §4's screenshot comparison is what checks the word.

## 4. Acceptance

Every slice: `ng lint` exit 0; `npm run build:prod` exit 0; the P0 smoke green; `npm ci` exits 0 and leaves `git status --porcelain` empty; **the smoke's screenshots are compared with P0's and every difference is listed with a disposition** (P0 produces the reference set).

- **P0.**
  - A1 the baseline build's exit status, warnings and bundle sizes are in the codebase notes.
  - A2 the smoke passes on `main`'s code. The clock is pinned, so every run shows the same dates and the screenshot comparison holds; P0's plan pins whatever else varies between runs (animations, for instance). It saves a screenshot of each screen visited, at a fixed viewport. It goes red under a deliberate break of the tooltip binding, with the red output shown.
  - A3 the smoke fails on any error reaching Angular's `ErrorHandler` (in practice `console.error`), which Cypress's uncaught-exception check never sees. A second deliberate break, an error thrown inside a template or lifecycle hook, shows it red **on P0's final state, with the Honeybadger handler installed**, since that handler replaces Angular's default and could leave the check blind. The smoke never sends a notice to the real project: the Honeybadger endpoint is stubbed with `cy.intercept`, and a notice attempted during the smoke is itself a failure. P0's plan pins which build the smoke runs against and whether Honeybadger is active in it. The support file is shown not to suppress `uncaught:exception`.
  - A4 three rehearsed errors each reach Honeybadger with a readable frame: one through `ErrorHandler`, one `window` `error`, one `unhandledrejection` (D16's three paths).
  - A5 the three packages of F5 are gone from `package.json` and the lock, and build and lint are unchanged.
  - A6 `npm ls --all --no-legacy-peer-deps` is recorded as exit 1 with its `invalid` count: the check is shown to fail before it is asked to pass.
  - A7 the engineer confirms, on P0's own deploy, that an open tab shows `RefreshDialog` and loads the new release after accepting it; this stands in for D16's update rehearsal, which is not built here.
- **P1.**
  - A1 each of the eight commits builds and passes the smoke on its own state, and each commit's screenshots are compared with the previous commit's, so a difference is attributed to its commit (G4 expects one at (5)).
  - A2 the tooltip hover passes on 0.32.2, and `grep -c ComponentFactoryResolver` over its `.mjs` is 0.
  - A3 lint equivalence by resolved config, since both finding lists are empty today: `eslint --print-config` for one `.ts` and one `.html` file gives the same enabled rules, severities and options before and after commit (0). Planted violations are reported under both: one TypeScript rule, one template rule, and one for each rule this app configures itself (`directive-selector`, `component-selector`, `component-class-suffix`; `.eslintrc.json`).
  - A4 `npm ls --all --no-legacy-peer-deps` exits 0 at every commit from (2) on.
  - A5 `node -v` on the Mac, inside the repo, prints 22.22.3 or later before the deploy build.
  - A6 post-deploy: sign in, scheduler month/week/day, order dialog, availability, service-worker update prompt — the engineer's, on a phone.
  - A7 the resolved rule set after commit (7) equals commit (0)'s, except entries named in P1's plan (G3).
- **P2.** Build, lint and smoke on each commit; P1's A4 at every commit; P1's A5 and A6 again.
  - A7 the resolved rule set (A3's `--print-config`) equals P1's, except entries named in P2's plan (G3).
  - A8 a compiled-output scan of `node_modules` finds no user of a removed symbol; the list is pinned in P2's plan (G10) and includes `ComponentFactoryResolver`.
  - A9 all 34 components carry an explicit `changeDetection`: the 32 that had none carry `ChangeDetectionStrategy.Eager`, and the 2 that had one keep their behaviour (both are `OnPush` today: `scheduler-calendar.component.ts:40`, `schedule-index.page.ts:55`; an explicit `Default` would be renamed `Eager`). Counts shown. This enforces the non-goal "no OnPush adoption".
  - A10 for `?.` returning `undefined`: the lines the update migration rewrote are listed, and the remaining uses of the 136 are classified. Any whose result reaches a strict `null` comparison, or a consumer that tells `null` from `undefined`, is fixed or justified.
  - A11 every build warning new against P0's baseline (P0 A1) is listed with a disposition.

## 5. Gaps the slice plans must pin

- **G1 (P0).** Answered 2026-12-19: this app has its own Honeybadger project, and the engineer supplied its key in chat. The key is not in this document. P0's plan pins where it lives, following ops slice 0 (D16). The package it adds is the one exception to "no version moves", and K8 applies to it.
- **G2 (P0).** How the smoke gets past `AuthGuardService` with stubs only: a stubbed sign-in flow or a seeded JWT in localStorage. Hover must reach the directive's real `mouseenter` path.
- **G3 (P1/P2).** Decided 2026-12-19: **the flat config copies the rule lists, as ops did (D9)**, so the rule set cannot move under a version bump. An angular-eslint bump (21 in P1, 22 in P2) may edit `eslint.config.js` only to remove or rename a rule the new version no longer has, each named in that slice's plan before the bump. Rules a new version adds to its recommended set are not adopted in this upgrade (among them 21's `prefer-control-flow` and 22's `prefer-on-push-component-change-detection`; ops doc D9, §1.3).
- **G4 (P1).** Core 7 arrives in commit (5) with angular-fontawesome 3.x, and ops' `--fa-width` finding (ops doc §1.3, v8) applies there; a screenshot difference is expected at that commit if it is not handled. The eight icon packages stay on 6.7.2: the README's table lists 5.x, 6.x and 7.x icon packages as supported on 3.x and 4.x. The plan still proves it with the build and the screenshots. Whether 5.x (P2) keeps that support is read in P2's plan.
- **G5 (P1).** Exact patch versions on the install day, under K8. NgRx moves 19 → 20 (commit 2) → 21 (commit 7), with each migration guide read (ops doc §3.4).
- **G6 (P1/P2).** The update-guide steps for each hop, reconciled against ops doc §3.4. Known to apply at 22: components default to OnPush (34 components, 2 with an explicit strategy); `?.` returns `undefined` (136 uses in templates); `baseUrl` is deprecated by TypeScript 6 (`tsconfig.json:5`).
- **G7 (P1).** Answered 2026-12-19: `false` on the Mac, so there is no setting to remove. P0's plan and P1's commits (0) and (1) name the flag their installs pass, and no install from commit (2) on passes one. The container also prints `false`, on Node 22.24.0 (read 2026-12-19); P0's plan records both again, since every "built and smoked" claim is made there and P2's builds need 22.22.3 or later in the container as well as on the Mac. The deploy path passes no flag: `grep -rn -E "legacy-peer-deps|--force"` over `package.json`, `README.md`, `scripts/`, `.github/` and the service doc is empty. The one hit is the container's fallback, `.devcontainer/setup.sh:42` and `:50` (`npm install --legacy-peer-deps --no-save` when `npm ci` refuses the lock). If P0's plan finds a flag anywhere else in the deploy path, P1 removes it there.
- **G8 (P3).** Decided 2026-12-19: no. P3 is unscheduled; P2's plan pulls forward, by name, any item Angular 22 forces (the Cypress builder, for instance).
- **G9 (P1).** Decided 2026-12-19: NgRx 20 as its own commit (2), before Angular 20.3. P0's install and P1's commits (0) and (1) still sit on the invalid state (G7).
- **G10 (P2).** The removed-symbol list for A8, taken from ops slice 3's scan (`docs/plans/dependency-upgrade-slice-3.md`, F5) and Angular 22's update guide.

## 6. Rollback

The target for every slice is the release that was live before its deploy. For P0 that is the engineer's deploy of `main` (F7): the engineer deployed `main` at `b08f0043ed1ceda790e1deb49abddb052b0bb1c6` (shipped as 5.7.0, F9) on 2026-12-19, built on Node 22.12.0. Its release id is **`1797651866`**, the rollback target for P0, also recorded in `docs/services/insgt-photographers.md`. Rollback is repointing the CloudFront origin path at that timestamped folder and invalidating `/*` (service doc, steps 4–5). An open tab does not move by itself: the 65-second check (`src/app/app.component.ts:140`) only opens `RefreshDialog` (`:150`), and the reload happens when the photographer accepts it (`src/app/shared/dialogs/refresh/refresh.dialog.ts:35`). After a rollback, a tab that never accepts keeps running the withdrawn release.

## 7. Change log

- v1, 2026-12-19 — first draft, from the survey of the same date and the engineer's decision (a) with seven constraints.
- v2, 2026-12-19 — one Codex pass (`gpt-6-astra`, high, worktree at `b08f0043`, 14 findings: 2 blockers, 11 should-fix, 1 note). All 14 accepted. Fixed in place: the peer-check diagnosis and `@types/node` moving to P1 (3), the `@typescript-eslint` stack's owner (2), four commits not three (4), start versus deploy conditions (5), `npm ci` must exit 0 (6), the Font Awesome split (8), three error paths and the update check (9, 10), the rollback wording (10), A8's symbol list (11), zone.js out of P3 (12), planted violations in P3 (13), the line count (14). Raised as open decisions: the peer-valid install path (1 → G9) and the lint config's representation (7 → G3).
- v3, 2026-12-19 — G1 answered: the engineer supplied the Honeybadger project key.
- v4, 2026-12-19 — the engineer's readings folded in: `main` deployed at `b08f0043` (F7, §6), Node 22.12.0 on the Mac, `legacy-peer-deps` false (F2, G7).
- v5, 2026-12-19 — release id `1797651866` recorded as the rollback target (§6, service doc).
- v6, 2026-12-19 — the engineer reported the image-handler release settled (F7); the branch-cut prerequisite is met.
- v7, 2026-12-19 — the engineer's review of v3, applied on top of v4–v6. Decisions: G9 (NgRx 20, own commit), G3 (copied rule lists), G1 (key removed from the document), G8 (P3 unscheduled). P1 becomes eight commits; `@types/node` is removed unless needed (F8); lint equivalence is by resolved config (P1 A3, A7; P2 A7); P2 gains A9–A11; the smoke gains a clock rule, an `ErrorHandler` failure and screenshots; every slice compares screenshots with P0's; "working day" is defined; P0's acceptance is renumbered. Registry facts for angular-fontawesome 3 and 4, NgRx 20 and 21 and compiler-cli 20.3.35 re-read.
- v8, 2026-12-19 — the engineer's review of v7: signed off, with seven edits applied. P0 A2 pins the clock; P0 A3 is proven on P0's final state with Honeybadger stubbed; P1 A1 compares screenshots per commit; G7 records the container's Node and the search of the deploy path; P2 A9's wording; F8 moved into the findings. P1 A7 accepted.
- v9, 2026-12-19 — F9: the base shipped as 5.7.0, not 5.6.0; the baseline line and §6 corrected. From P0's plan review.
