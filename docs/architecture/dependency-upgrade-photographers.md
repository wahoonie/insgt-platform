# Dependency Upgrade — insgt-photographers, Angular 20.1.0 → 21 (22 unscheduled)

**Repo:** `apps/insgt-photographers` · **Platform:** S3 + CloudFront, manual deploy from the Mac (`docs/services/insgt-photographers.md`, *Deployment*)
**Status:** v11, 2026-12-19. PS built on `chore/dependency-upgrade-photographers-ps`, not deployed; the audit (G11) is in [dependency-upgrade-photographers-audit.md](dependency-upgrade-photographers-audit.md). v10: right-sized for a five-screen app on the engineer's instruction of the same day: **P0 is withdrawn**, the engineer's manual pass over every screen (§6) is the runtime check, and there is no smoke, screenshot set, error reporting, baseline window or soak. PS ships first. The v8 sign-off carries to v10's structure by the engineer's instruction; P1 has a plan gate of its own.
**Baseline:** `main` @ `b08f0043`, tree clean. It shipped as 5.7.0, from `environment.prod.ts:3`; `package.json:3` and `environment.ts:3` say 5.6.0 (F9).
**Parent:** `dependency-upgrade.md` (v24, "ops doc" below). Version constraints (§3), the release-age rule (K8) and the "fits" rule for lagging libraries (§3.2, v13) are cited from it and not restated. Its soak rule (D15) and error-reporting slice (D16) do **not** apply here from v10. Its non-goal 7 keeps photographers out of *that* upgrade.

## 1. Purpose and non-goals

Angular 20 left LTS on 2026-11-28 (angular.dev/reference/releases), and the lock holds 20.1.0 exactly. PS moves it to the latest 20.3.x and applies `npm audit fix`; P1 moves it to Angular 21, a supported line. The beneficiary is the engineer: no slice is meant to change what photographers see, and §6's checklist is how that is checked.

Non-goals: `tailwind.config.js` (neither deleted nor wired in; F6); Cypress, its specs and component testing (F4; candidates for removal in the audit, not removed); unit tests; zoneless, OnPush adoption, or any refactor; Font Awesome icon packages beyond what `angular-fontawesome` forces (G4); rules a newer angular-eslint adds to its recommended set (G3); single-sourcing the version (F9). **Unscheduled follow-ups:** Honeybadger error reporting (F3; the project and key exist, G1); P2 and P3 (§3).

## 2. Current state (facts, read 2026-12-19 on `b08f0043`)

- **Already done here** (each a slice of work in ops): standalone + `bootstrapApplication` (`src/main.ts:1`); new control flow (`grep -rho -E "\*ngIf|\*ngFor|ngSwitch" src --include=*.html` → empty); `provideZoneChangeDetection` and `withFetch()` (`src/app/app.config.ts:38`, `:51`); `strictTemplates: true` (`tsconfig.json:43`); `@angular/build:application`; Tailwind 4.
- **Versions in the lock:** Angular 20.1.0; NgRx 19.2.1 (peers `@angular/core ^19.0.0`); angular-calendar 0.31.0 with angular-draggable-droppable 8.0.0 and angular-resizable-element 7.0.2; angular-fontawesome 2.0.1 (`^20.0.0`); TypeScript 5.8.3; angular-eslint 20.1.1; ESLint 9.31.0; Cypress 14.5.1; `@types/node` 12.20.55. `.tool-versions`: `nodejs 22.12.0`, and the Mac runs exactly that in the repo (`node -v` → `v22.12.0`, engineer, 2026-12-19), below Angular 22's floor.
- **Checks that work:** `ng lint` (exit 0, "All files pass linting"); `npm run build:prod` (exit 0, initial total 1.86 MB raw, 408.26 kB transfer, 0 warnings, 133 files; `ng build --configuration development` exit 0), both on `b08f0043`, 2026-12-19.

Findings:

- **F1 — the calendar is ops' F5 again, and it is a runtime fault here.** 0.31.0 injects `ComponentFactoryResolver` (`grep -rho ComponentFactoryResolver node_modules/angular-calendar --include=*.mjs | wc -l` → 6), which core 22 does not export (ops doc §3.2, v13). The tooltip directive is bound at `src/app/scheduler/calendar/scheduler-calendar.component.html:184` and `:208`. 0.32.2 peers core `>=20.2.0`, draggable `^9.0.1`, resizable `^8.0.0` (`npm view`).
- **F2 — the strict peer check must be `--all`.** `npm ls --no-legacy-peer-deps` exits 0 on main; `npm ls --all --no-legacy-peer-deps` exits 1 with 32 `invalid` lines: 10 are NgRx 19's `^19.0.0` against core 20.1.0, and 22 are `@types/node` 12.20.55 against `>=18` (`@inquirer/*`) and `^20.19.0 || >=22.12.0` (vite, optional peer). `@typescript-eslint/*` 8.36.0 peers `typescript >=4.8.4 <5.9.0`, valid today and invalid from TypeScript 5.9. What let that install is not in the config: on the Mac, in the repo, `npm config get legacy-peer-deps` prints `false` (engineer, 2026-12-19). So it was a flag on a past command (`--legacy-peer-deps` or `--force`), and a plain `npm install` fails today. *v11:* after PS the count is 36. The flagged `npm audit fix` left `@angular-eslint/template-parser` at 20.1.1 against `eslint-plugin-template` 20.7.0's exact peer `20.7.0`, and hoisted `fdir` 6.5.0 to the top level, where it meets `picomatch` 2.3.2 against its optional `^3 || ^4`. Lint exits 0. P1's commit 2 trial resolves both: template-parser goes to 20.7.0, and strict `npm ls --all` exits 0.
- **F3 — no runtime error reporting.** `grep -rn -i -E "honeybadger|ErrorHandler" src package.json` → empty. *v10:* Honeybadger is an unscheduled follow-up; §6's console check is the runtime evidence meanwhile.
- **F4 — Cypress cannot log in.** `cypress/support/e2e.ts:17` has `import './commands'` commented out. Component testing names `bundler: 'webpack'` (`cypress.config.ts:18`) and `@angular-devkit/build-angular` is not installed. No `*.spec.ts` exists, `angular.json` has no `test` target, and `tsconfig.spec.json` names a missing `src/test.ts`.
- **F5 — three packages have no import in `src`:** `@types/jasmine`, `angularx-flatpickr`, `ngrx-store-freeze` (`grep -rn -E "flatpickr|store-freeze|storeFreeze" src` → empty; no specs).
- **F6 — separate finding, out of scope.** `src/styles.css` has no `@config` (`grep -n "@config" src/styles.css` → exit 1), so Tailwind 4 never reads the 597-line `tailwind.config.js`. It is dead weight, or theme tokens were lost in the Tailwind 4 move. Needs its own audit.
- **F7 — closed 2026-12-19.** `main` was ahead of production by `87395d0` and `becf115` (image handler V2); the engineer has since deployed `b08f0043` (§6). The engineer reported them settled on 2026-12-19, so this prerequisite is met. The service doc's rollback target `1754944302` dates from August 2025.
- **F8 — nothing reads `@types/node`.** `tsconfig.app.json:6` has `types: []`, `cypress/tsconfig.json:6` has `types: ["cypress"]`, and `grep -rn -E "from '(node:|fs|path|os|child_process)|require\(|process\.|NodeJS\.|Buffer" src cypress cypress.config.ts --include=*.ts` finds only a commented line (`cypress/support/component.ts:20`). 12.20.55 looks like scaffold residue. The peers that reject it (F2) are optional or belong to packages that do not need it installed.
- **F9 — the version is hand-kept in three places, four with the lock, and they had drifted.** At `b08f0043` the production build carries `version:"5.7.0"` (`chunk-25USFRLJ.js`; `"5.6.0"` in no output file), because `environment.prod.ts` replaces `environment.ts`. Only the sidenav reads it (`app.component.html:68`). The service worker's update check compares manifest hashes (`ngsw-worker.js:1723–1731`), so the string is cosmetic and bumps stay with the engineer. Single-sourcing the version is not in this upgrade. *v10:* P0's alignment commit (`1075d81`) stays on the withdrawn branch.

Verified externally: Angular 21 takes Node `^20.19.0 || ^22.12.0 || ^24.0.0` and TypeScript `>=5.9.0 <6.0.0`; Angular 22 takes Node `^22.22.3 || ^24.15.0 || ^26.0.0` and TypeScript `>=6.0.0 <6.1.0` (angular.dev/reference/versions). A set `PORT` beats `ng serve`'s port option (next.angular.dev/cli/serve). angular-calendar's current line needs Angular 20.2 or later (package README). Angular 22 makes OnPush the default for a component with no explicit strategy, renames the old default `Eager`, and ships an update migration that adds `Eager` (blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0). The `@angular/core` 22.0.0 release notes list the `?.`-returns-`undefined` change and fixes to its migration. angular-fontawesome 3.x supports Angular 20 and 4.x Angular 21, each with Font Awesome 5, 6 and 7 icon packages (package README, compatibility table). Read from the registry on 2026-12-19 (`npm view`): angular-fontawesome 3.0.0 peers core `^20.0.0` and depends on `fontawesome-svg-core ^7.0.0`; 4.0.0 peers `^21.0.0` with core `^7.1.0`; NgRx 20.1.0 peers `@angular/core ^20.0.0` and 21.1.1 `^21.0.0`; `@angular/compiler-cli` 20.3.35 peers `typescript >=5.8 <6.0`.

## 3. Delivery slices

Each slice is one deploy. Its runtime check is §6's checklist, run by the engineer on a local production build before the deploy and on production after it. K8 applies to every lock entry a slice adds or changes. **Installs in the shared tree are reifies (`npm install`, `npm uninstall`), never `npm ci`:** a reify leaves the other platform's native packages in place only where their version does not change. After a container `npm uninstall` (2026-12-19), `@esbuild/darwin-arm64`, `@rollup/rollup-darwin-arm64`, `lightningcss-darwin-arm64` and `@tailwindcss/oxide-darwin-arm64` were all still present beside their linux siblings. *v11:* PS's install moved esbuild (0.25.5 → 0.28.1), rollup (4.44.1 → 4.59.0), lmdb, msgpackr-extract, `@napi-rs/nice` and `@parcel/watcher`. Their darwin entries are in the lock, but the container did not fetch them; only lightningcss and the Tailwind oxide, unchanged, kept theirs. Until the Mac reinstalls, a build there should fail on the missing esbuild binary (inferred, not tried on the Mac). `npm ci` would also remove the unchanged ones. The Mac's handoff block runs `npm install` with the slice's flag, which fetches darwin binaries for anything new, then checks `git status --porcelain` is empty.

| Slice | Scope | Needs | Visible to photographers | Deploy |
| :-- | :-- | :-- | :-- | :-- |
| ~~P0~~ | **Withdrawn (v10).** Its branch `chore/dependency-upgrade-photographers-p0` keeps `1075d81` (version strings) and `6d543ee` (removal); nothing from it merges. P1 may cherry-pick the removal | — | — | — |
| **PS** | The security patch, two commits, no plan gate: (1) every `@angular/*` package that tracks the framework version → the latest 20.3.x under K8; (2) `npm audit fix` without `--force`, every changed package listed. An alert that needs a breaking change stays in the audit table (G11) | — | Nothing | Yes |
| **P1** | Angular 21, six commits (below). A half-page plan first, with exact versions under K8 and the migration guides read; one stop for approval | PS deployed | Nothing | Yes. Back on a supported major |
| **P2** | **Unscheduled, unless the audit (G11) finds an advisory only Angular 22 clears.** Angular 22, NgRx 22, angular-fontawesome 5, TypeScript 6.0, angular-eslint 22 and `@typescript-eslint/*` for 6.0; `.eslintrc.json` → flat config (G3); `.tool-versions` → `nodejs 22` (Angular 22 needs `^22.22.3`; the Mac runs 22.12.0); `PORT=4400` in the platform's `Procfile.dev:20`. Any P3 item Angular 22 forces is pulled forward by name | P1 deployed | Nothing | Yes |
| **P3** | **Unscheduled (G8).** Cypress 16 with `@cypress/schematic` 6, ESLint 10, zone.js 0.16 | — | — | — |

**P1's commits**, each with build and lint passing:

| # | Commit | Why here |
| :-- | :-- | :-- |
| 1 | Remove `@types/node` (F8) and the three unused packages (F5) | Clears F2's `@types/node` lines; the last install that names the flag (G7) |
| 2 | NgRx 20 | Peers `^20.0.0`; repairs the invalid state by itself (G9) |
| 3 | angular-calendar 0.32.2, draggable 9.0.1, resizable 8.x | Needs core `>=20.2.0` (F1), which PS provides |
| 4 | angular-fontawesome 3.x with `fontawesome-svg-core` 7, handling ops' `--fa-width` finding | Core 7 lands apart from the Angular hop (G4) |
| 5 | TypeScript 5.9 with `@typescript-eslint/*` | Angular 20.3 accepts `>=5.8 <6.0` |
| 6 | Angular 21.2.x latest (framework, CDK, Material, CLI, build), NgRx 21, angular-fontawesome 4, angular-eslint 21 | What cannot move earlier. angular-eslint 21 still reads `.eslintrc.json` (ops doc D9: 21.4.0 is "the newest version that still reads the legacy format"; ops slice 2 ran 21.0–21.4 on it) |

## 4. Acceptance

Every slice: `ng lint` exit 0; `npm run build:prod` exit 0; §6's checklist, before and after the deploy (engineer); the rollback target recorded (§7); the handoff names every install's flag (G7).

- **PS.** S1 the built bundle reports 20.3.x (`grep -o 'new [A-Za-z_$]*("20\.3\.[0-9]*")'` or the `ng-version` attribute in a served page). S2 `npm audit fix` changed only what it lists, without `--force`. S3 the audit table (G11) is shown at the handoff, before and after.
- **P1.** A1 each commit builds and lints on its own state. A2 from commit 2 on, `npm ls --all --no-legacy-peer-deps` exits 0 and no install passes a flag. A3 after commit 3, `grep -c ComponentFactoryResolver` over `angular-calendar`'s `.mjs` is 0. A4 commit 4 handles `--fa-width`, and §6's icon item passes. A5 the rules angular-eslint 21 adds to its recommended sets are listed in P1's plan and switched off in `.eslintrc.json` (G3); lint findings stay 0. A6 the audit table re-run at the handoff.
- **P2**, if scheduled. A8 a compiled-output scan of `node_modules` finds no user of a removed symbol (G10). A9 all 34 components carry an explicit `changeDetection`: the 32 with none carry `ChangeDetectionStrategy.Eager`, and the 2 that had one keep their behaviour (both `OnPush`: `scheduler-calendar.component.ts:40`, `schedule-index.page.ts:55`). A10 the `?.` lines the migration rewrote are listed and the rest of the 136 classified; any whose result reaches a strict `null` comparison, or a consumer that tells `null` from `undefined`, is fixed or justified. A11 flat config: `eslint --print-config` for one `.ts` and one `.html` file gives the same rules, severities and options before and after, and planted violations (one TypeScript rule, one template rule, and the three rules this app configures: `directive-selector`, `component-selector`, `component-class-suffix`) are reported under both. A12 `node -v` on the Mac, in the repo, prints 22.22.3 or later before the deploy build.

## 5. Gaps the slice plans must pin

- **G1 (follow-up).** Supplied 2026-12-19: this app's own Honeybadger project and key. Not in this document. Unscheduled with Honeybadger (§1).
- **G3 (P1/P2).** P2's flat config copies the rule lists, as ops did (D9), so the rule set cannot move under a version bump; a later bump may edit it only to remove or rename a rule the new version no longer has, named in that plan first. Rules a new version adds to its recommended set are not adopted. **P1:** `.eslintrc.json` extends the plugins' recommended sets, so angular-eslint 21's additions arrive by themselves (ops slice 2: `prefer-control-flow`); P1's plan lists each and switches it off (A5).
- **G4 (P1).** Core 7 arrives in commit 4 with angular-fontawesome 3.x, and ops' `--fa-width` finding (ops doc §1.3, v8) applies there. The eight icon packages stay on 6.7.2: the angular-fontawesome README's compatibility table lists 5.x, 6.x and 7.x icon packages as supported on 3.x and 4.x. §6's icon item is the proof.
- **G5 (P1).** Exact versions on the install day, under K8; NgRx 19 → 20 (commit 2) → 21 (commit 6), each migration guide read (ops doc §3.4).
- **G6 (P2).** The update-guide steps for the 22 hop, reconciled against ops doc §3.4: OnPush default (A9), `?.` returning `undefined` (A10), `baseUrl` deprecated by TypeScript 6 (`tsconfig.json:5`).
- **G7.** `legacy-peer-deps` is `false` on the Mac and in the container (2026-12-19), and the deploy path passes no flag (`grep -rn -E "legacy-peer-deps|--force"` over `package.json`, `README.md`, `scripts/`, `.github/` and the service doc → empty; the one hit is the container's fallback, `.devcontainer/setup.sh:42`, `:50`). Plain `npm ci` on `b08f0043` fails with `ERESOLVE` (NgRx 19 against core 20.1.0); `npm ci --legacy-peer-deps` passes with the lock unchanged. So PS's installs and P1's commit 1 pass `--legacy-peer-deps`, named in the handoff; no install from P1's commit 2 on passes one.
- **G8 (P3).** Unscheduled; P2's plan pulls forward by name any item Angular 22 forces.
- **G9 (P1).** NgRx 20 as its own commit 2.
- **G10 (P2).** The removed-symbol list for A8, from ops slice 3's scan (`docs/plans/dependency-upgrade-slice-3.md`, F5) and Angular 22's update guide.
- **G11 (PS).** The audit: `npm audit --json` on `main`, one row per advisory with severity, production or development, the top-level package that pulls it in (`npm explain`), and what clears it (PS, `npm audit fix`, P1, P2, removing the top-level package, or nothing yet); summarised by top-level package, flagging an unused development package that carries many alerts (Cypress, F4). Nothing is removed on its strength. GitHub shows 187 Dependabot alerts (the engineer, 2026-12-19). Shown with PS's handoff, re-run at P1's. *v11 result:* [dependency-upgrade-photographers-audit.md](dependency-upgrade-photographers-audit.md) holds 187 advisories on `main` (6 critical, all development; 31 production, all Angular framework, lodash-es or uuid). PS clears 158, including every production advisory, and adds 10 whose ranges start above the old versions; 39 remain. P1 clears the critical vite advisory. **Seven moderate development advisories clear only at P2:** css-what ×3 through `@angular/build`, glob, minimatch ×2 and semver; P2 also clears glob GHSA-qxr8-q827-836c, which PS added. Whether these schedule P2 under §3's condition is open for the engineer. After P2, 30 remain, each reached through exactly one package: `@tailwindcss/postcss` (22, all tar: oxide 4.1.11 depends on `tar ^7.4.3`, and 4.3.5 has no dependencies; no slice bumps Tailwind), Cypress (7) and `@tailwindcss/typography` (1).

## 6. Manual checklist

From the router (`src/app/app.routes.ts`, `schedules/schedules.routes.ts`, `settings/settings.routes.ts`, `sessions/session.routes.ts`) and the dialogs the app opens. The engineer runs it on a local production build before each deploy and on production after it, in desktop Chrome with DevTools' console open. **Throughout: no red error in the console** — it is the only place a runtime error shows. Open dialogs and cancel them; save nothing.

**Local production build.** Build on the Mac (`npm run build:prod`, which writes `apps/insgt-photographers/dist/`), then serve it from the container on port 4400, the port the production API's CORS list allows (insgt-api `config/initializers/cors.rb:19`) and VS Code forwards to the Mac:

```bash
python3 - <<'PY'
import functools, http.server, os
root = '/workspace/apps/insgt-photographers/dist'
class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        if not os.path.exists(self.translate_path(self.path)):
            self.path = '/index.html'
        return super().send_head()
http.server.ThreadingHTTPServer(('0.0.0.0', 4400), functools.partial(Handler, directory=root)).serve_forever()
PY
```

It falls back to `index.html`, so the sidenav's full-page links work. Open `http://localhost:4400/`. It talks to the production API with real data.

1. **Sign-in** (`/sessions/sign-in`): the phone form renders; sign in by phone (`/sessions/check-verify`) or by email (`/sessions/sign-in-email`).
2. **Forgot password** (`/sessions/forgot-password`): renders; do not submit.
3. **Scheduler, month** (`/scheduler`): the calendar renders with this month's shoots; hover a shoot: its tooltip appears (`scheduler-calendar.component.html:184`).
4. **Scheduler, week**: switch view; hover a shoot: its tooltip appears (`:208`).
5. **Scheduler, day**: switch view; shoots render. The day template binds no tooltip (`:228`), so there is none to hover.
6. **Order dialog**: open a shoot. Address, contacts, services, notes and photos render. Open the shoot-times dialog and cancel. Close.
7. **Queue dialog**: open a shoot's upload queue from the calendar; it lists files read-only. Close.
8. **Availability** (`/schedules`): the week of blocks renders. Click an empty slot: the new-block dialog opens; cancel. Click a block: the edit dialog opens; cancel.
9. **Settings** (`/settings`, then `/settings/edit`): both render; leave without saving.
10. **Not found**: `/no-such-page` shows the not-found page.
11. **Sidenav and header**: open the sidenav; links work; the version line reads as deployed.
12. **Icons**: header, sidenav, calendar navigation, dialog buttons — the same as on the live site, side by side. Widths especially (G4).
13. **Update prompt.** Before the deploy: serve `main`'s build, open the tab and wait 40 seconds for the service worker; build the branch into the same `dist/`; within about 65 seconds `RefreshDialog` appears, and accepting loads the new build. After the deploy: a tab opened before it shows the same within about 65 seconds.
14. **Sign out.**

## 7. Rollback

Unchanged. The target for each deploy is the release live before it; for PS that is **`1797651866`** (`main` @ `b08f0043`, shipped as 5.7.0, F9), recorded in `docs/services/insgt-photographers.md`. Rollback is repointing the CloudFront origin path at that timestamped folder and invalidating `/*` (service doc, steps 4–5). An open tab does not move by itself: the 65-second check (`src/app/app.component.ts:140`) only opens `RefreshDialog` (`:150`), and the reload happens when the photographer accepts it (`src/app/shared/dialogs/refresh/refresh.dialog.ts:35`).

## 8. Change log

- v1, 2026-12-19 — first draft, from the survey of the same date and the engineer's decision (a) with seven constraints.
- v2, 2026-12-19 — one Codex pass (`gpt-6-astra`, high, worktree at `b08f0043`, 14 findings: 2 blockers, 11 should-fix, 1 note). All 14 accepted. Fixed in place: the peer-check diagnosis and `@types/node` moving to P1 (3), the `@typescript-eslint` stack's owner (2), four commits not three (4), start versus deploy conditions (5), `npm ci` must exit 0 (6), the Font Awesome split (8), three error paths and the update check (9, 10), the rollback wording (10), A8's symbol list (11), zone.js out of P3 (12), planted violations in P3 (13), the line count (14). Raised as open decisions: the peer-valid install path (1 → G9) and the lint config's representation (7 → G3).
- v3, 2026-12-19 — G1 answered: the engineer supplied the Honeybadger project key.
- v4, 2026-12-19 — the engineer's readings folded in: `main` deployed at `b08f0043` (F7, §6), Node 22.12.0 on the Mac, `legacy-peer-deps` false (F2, G7).
- v5, 2026-12-19 — release id `1797651866` recorded as the rollback target (§6, service doc).
- v6, 2026-12-19 — the engineer reported the image-handler release settled (F7); the branch-cut prerequisite is met.
- v7, 2026-12-19 — the engineer's review of v3, applied on top of v4–v6. Decisions: G9 (NgRx 20, own commit), G3 (copied rule lists), G1 (key removed from the document), G8 (P3 unscheduled). P1 becomes eight commits; `@types/node` is removed unless needed (F8); lint equivalence is by resolved config (P1 A3, A7; P2 A7); P2 gains A9–A11; the smoke gains a clock rule, an `ErrorHandler` failure and screenshots; every slice compares screenshots with P0's; "working day" is defined; P0's acceptance is renumbered. Registry facts for angular-fontawesome 3 and 4, NgRx 20 and 21 and compiler-cli 20.3.35 re-read.
- v8, 2026-12-19 — the engineer's review of v7: signed off, with seven edits applied. P0 A2 pins the clock; P0 A3 is proven on P0's final state with Honeybadger stubbed; P1 A1 compares screenshots per commit; G7 records the container's Node and the search of the deploy path; P2 A9's wording; F8 moved into the findings. P1 A7 accepted.
- v9, 2026-12-19 — F9: the base shipped as 5.7.0, not 5.6.0; the baseline line and §6 corrected. From P0's plan review.
- v10, 2026-12-19 — right-sized on the engineer's instruction: P0 withdrawn (no smoke, screenshots, Honeybadger, baseline window or soak; its branch kept, nothing merged); the manual checklist (§6) is the runtime check; PS (Angular 20.3.x and `npm audit fix`) ships first, with the audit (G11); P1 reshaped to six commits ending at Angular 21.2.x, with a plan gate; flat config and the Node pin move to P2, which is unscheduled unless the audit needs it; Honeybadger unscheduled (G1). Removed: G2 and the P0/P1 smoke and screenshot acceptance. Shared-tree installs are reifies, never `npm ci` (§3).
- v11, 2026-12-19 — PS built. G11's result recorded, with the full table in `dependency-upgrade-photographers-audit.md`; seven moderate development advisories clear only at P2 (open: does that schedule P2?). §3 corrected: a reify keeps the other platform's natives only for packages whose version does not change, and PS moved six. F2 gains the post-PS strict count (36) and its two new lines, both of which P1's commit 2 clears.
