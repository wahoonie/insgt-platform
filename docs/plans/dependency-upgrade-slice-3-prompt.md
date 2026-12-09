# Dependency upgrade — slice 3: Angular 22

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v12 or later) §1.2, §1.3, §3.1–§3.4, §4 D1–D3, D9 (v12), D15, D19–D22, §5 H1, §6.0, §6.1 row 3, §6.4, §6.5, §7.1 and §7.2 OD5, §7.5 OD17; and `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 and K7 compare against (*Baselines slice 3 reproduces*, *What slice 2a changed*, *The 9.72.1 hotfix*). Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`. Read Angular's, TypeScript 6.0's and angular-eslint's own documentation at the versions taken, not from memory.

## Scope

1. D1, D2 and D3 column 3, as floors (D22): one `ng update` command line that moves the eleven framework packages to 22.3.2 or later, CLI and `@angular/build` to 22.3.0 or later, Material, CDK, `material-moment-adapter` and `google-maps` to 22.3.2 or later, and NgRx 22.0.1 (six packages), ng-select 24.2.x, angular-fontawesome 5.1.0, ng2-file-upload 12.0.0, angularx-qrcode 22.0.1, angular-eslint 22.8.0 (five packages) and TypeScript 6.0.3 (`~`, D22). Each is named at the exact version taken. Schematic edits are kept as the schematic wrote them, except where the engineer's answers to Gaps 4–7 say otherwise.
2. §3.4 "→ 22" and §6.0 K5: every v22 update-guide step and every 22.x migration that runs, applied or shown not to apply.
3. TypeScript 6.0's changed defaults against the repo's three tsconfigs (§3.4's TypeScript paragraph), as Gap 3 pins them.
4. D9 (v12): `eslint.config.js`'s two copied recommended lists replaced by angular-eslint 22.8.0's, with their source comments moved to the 22.8.0 files; `prefer-on-push-component-change-detection` set to `"off"` among the local `.ts` rules, with a comment citing §1.3, as the `prefer-inject` line has.
5. OD5: `strictTemplates`, measured on a copy and applied as the engineer answers at the plan gate (Gap 6).
6. Write-back beyond the skill's own:
   - `insgt-ops/CLAUDE.md`'s Architecture version line, Trap 8 if the builder's chain changes, and its "Angular 21 → 22" note;
   - the insgt-ops cell of the platform `CLAUDE.md` repo table (D20);
   - a draft of the `insgt-ops-angular-developer` rewrite for Angular 22, shown to the engineer and not written without approval (D20).

## Out of scope — do not touch

1. zone.js (stays 0.15.1), `angular-calendar`, `date-fns`, `ng2-charts` and its `tsconfig.json` `paths` entry (slice 4); ESLint (stays 9.39.3) and `@typescript-eslint/parser` (stays 8.68.0, whose peer `typescript >=4.8.4 <6.1.0` admits 6.0.3) (slice 5); Cypress, Vitest, jsdom, `@types/node`, knip (slice 6); Tailwind (slice 7); slices 8 and 9's packages.
2. Zoneless, OnPush adoption, standalone conversion, signals (§1.2 non-goal 2); `*ngIf` → `@if` (slice 10, D18). `prefer-inject` and `prefer-control-flow` stay off.
3. §1.3's deferred items: `provideBrowserGlobalErrorListeners()`, `--fa-width`, and the CDK top layer (`OVERLAY_DEFAULT_CONFIG` stays as `58c93644` left it).
4. The codebase notes' *Found, not fixed* lists, the build-cache crash and `floorplan-list.cy.ts`'s race included.
5. Slice 0's `ErrorHandler`, and `scripts/rehearse-update.mjs` with its specs, unless the engineer lifts the ban at the plan gate (Gap 10); then only in the commits the plan names.
6. A `--force` or `--legacy-peer-deps` install other than `ng update`'s own on the one command line (D3 v8), a regenerated lockfile, any `overrides` change beyond K4's.
7. Hash routing, `ngsw-config.json`, the deploy scripts, `DEPLOY.md`'s file classes, the `version` in `package.json` (the release is the engineer's), the platform `CLAUDE.md` except Scope 6's cell, and writing to any skill file.

## Prerequisites

1. Slice 2a merged: insgt-ops `main` at `4525d342` or a descendant. `4525d342` merges slice 2a's `27e859e7` into `f80db282`. Production is on `f80db282` (9.72.1, release `1796768326`; codebase notes, *The 9.72.1 hotfix*), so K7's `--from` is `f80db282`. Slice 2a was merged before slice 2's soak had passed. That soak gates this slice's merge and deploy, not its start (D15 item 1), and the handoff says whether it has passed.
2. The insgt-ops tree clean at the start, `package-lock.json` included. Start with `npm ci`. Run `git status --short package-lock.json` after every npm command (K2). A changed lock is restored with `git checkout -- package-lock.json && npm ci`, never repaired or regenerated. Every real-tree production build runs with `CI=true`, and nothing deletes or writes `.angular/cache` (*Found, not fixed (slice 2a)*).
3. The baselines reproduced before the first change (*Baselines slice 3 reproduces*, as slice 2a left them):
   - Lint: 0 findings over 945 `.ts` and 242 `.html`, counted as K1 v12 does, and all three planted violations failing on an rsync copy.
   - Unit: 654 tests in 44 files.
   - Build: `build:prod` exit 0 at 2.77 MB initial, with 10 warnings.
   - K2 and K3 as recorded.
   - Cypress: 68 specs and 500 tests. 9.72.1 added `team-edit-save.cy.ts`, with 4 tests; that count was taken from the source, and this run confirms it. The race is read under K1 v10.

   A different result is a STOP.
4. The host on Node 22.22.3 or later (§3.1, D19), confirmed by the engineer's `node -v` at the plan gate and again in the handoff's command block.

## Acceptance

1. `npm ls @angular/core @angular/cli @angular/build @angular/material @angular/cdk @angular/google-maps @ngrx/store typescript @ng-select/ng-select @fortawesome/angular-fontawesome ng2-file-upload angularx-qrcode @angular-eslint/builder @typescript-eslint/parser eslint vitest zone.js` prints the versions frozen at the plan gate (D22). TypeScript is a single copy at 6.0.3. `@typescript-eslint/parser`, ESLint, Vitest and zone.js are unchanged.
2. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1:
   - Lint: exit 0 with 0 findings over 945 `.ts` and 242 `.html`, adjusted for files the slice adds or removes, and the three planted violations still fail it on an rsync copy. These counts are taken at the final HEAD as a record, not a baseline: `prefer-on-push-component-change-detection` on, `prefer-inject` on, and `prefer-control-flow` on (839 and 1102 before).
   - Unit: 654 tests or more, none removed.
   - Build: `CI=true npm run build:prod` exit 0, warnings compared with the recorded 10.
   - Cypress: no spec or test count below 68 and 500, read under K1 v10.
4. §6.0 K3 at the final HEAD: the four control files at the root of `dist/` and no `dist/browser/`; no inline `<script>`; no inline handler but `onload="this.media='all'"`; the unhashed-file `find` (with `-regextype posix-basic`) listing only the 4 `CONTROL` and 5 `UNHASHED` files; the initial bundle reported against 2.77 MB.
5. D9 (v12), the codebase notes' *How slice 3 compares the configs*:
   - `--print-config` is compared before and after for `go-back.component.ts`, its inline template's virtual path and `app.component.html`:
     - `rules` are equal, but for `prefer-on-push-component-change-detection`, present and off;
     - `plugins` are equal as a set, without flat config's own `@`;
     - `linterOptions` are equal.
   - Each copied list is equal to `angular-eslint` 22.8.0's `dist/configs/ts-recommended.js` and `template-recommended.js`, compared as a plain diff.
   - The planted dot-file run gives 945 / 242.
6. §6.0 K4 for `@types/node`, and K5's table from its three sources.
7. §6.0 K7 with `--from f80db282`, at the final HEAD: the reload, open-tab and reverse cases. Also `node scripts/rehearse-update.mjs error-report`, 8 of 8.
8. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
9. `git diff --stat <base>..HEAD` over `'*.html'` and over component `.ts` files lists only files a Scope item or a gap answer explains.
10. Engineer's: §6.0 K6 smoke on the dev build: the map, and row 3's watch item, change-detection behaviour, on the screens the plan lists from Gap 4's trial. The list covers the components with an explicit strategy and any the migration skipped. The session prepares the list and the URLs; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **D22: the versions, frozen at the plan gate with a cutoff.** Starting evidence, from `npm view <pkg> time` on 2026-12-09, to confirm on the plan day:
   - core 22.3.2, published 2026-12-01T22:08Z (there is no 22.3.1);
   - CLI and `@angular/build` 22.3.0, 2026-11-19T00:40Z;
   - Material 22.3.2, 2026-12-02T09:53Z, and `google-maps` 22.3.2, 2026-12-02T09:50Z, so K8 admits them from those times on 2026-12-09;
   - ng-select 24.2.3, 2026-12-01T20:43Z;
   - NgRx 22.0.1, 2026-09-10;
   - angular-fontawesome 5.1.0, 2026-07-02;
   - ng2-file-upload 12.0.0, 2026-10-07;
   - angularx-qrcode 22.0.1, 2026-07-24;
   - angular-eslint 22.8.0, 2026-11-18T11:30Z;
   - TypeScript 6.0.3, 2026-04-16.

   `material-moment-adapter` and CDK are dated the same way. The plan reads the release notes between the installed version and the one taken against this repo's call sites: ng-select 21 → 24 (three majors), angular-fontawesome 5, ng2-file-upload 11 and 12, angularx-qrcode 22, NgRx 22, angular-eslint 22, and Material 22 (its `migration-v22` schematic). The theme uses `mat.m2-*` (`src/styles-material-theme.scss:2–14`); 22.3.2's `_index.scss:2` still forwards `./core/m2` as `m2-*`.
2. **The command line.** Every trial runs on an rsync copy in the scratchpad (D3 v8). It shows:
   - whether TypeScript 6.0.3 joins the one command or `ng update` moves it;
   - that `@angular/google-maps` still joins, as it did in slice 2;
   - that angular-eslint 22.8.0 resolves. Its builder depends on `@angular-devkit/{core,architect}` 22 and no longer peers `@angular/cli` (`npm view`).

   `ng update` and K8 work as slices 1 and 2 settled it.
3. **TypeScript 6.0's defaults.**
   - `tsconfig.json` sets `baseUrl: "./"`, which 6.0 deprecates, and no `strict`, which now defaults to true.
   - `moduleResolution` is `bundler` since slice 1.
   - `src/tsconfig.app.json`, which the build reads, sets `types: []`.
   - The §3.4 inference about `rootDir` and the two `package.json` imports.
   - `cypress/tsconfig.json`.

   Proposed: every default that changes is set back explicitly, so TypeScript 6 changes no check the repo runs, and `ignoreDeprecations` is used only where the plan names it. The plan gives the error count on a copy with each new default taken, as a record, and the engineer confirms at the gate.
4. **The Eager migration** (`change-detection-eager`, core 22.3.2's `schematics/migrations.json`, read from `npm pack` and not run). It adds `ChangeDetectionStrategy.Eager` to every component that sets no strategy: about 201 of 244 (§3.4, estimate). The plan gives the count and the formatting it writes, and checks whether it touches specs or test hosts. It also gives the finding count of `prefer-on-push-component-change-detection` with the rule on.
5. **The template migrations — the engineer's decision at the plan gate.**
   - What runs: core 22.3.2 lists `safe-optional-chaining`, not optional, which "wraps optional chaining expressions in `$safeNavigationMigration()`", and `strict-safe-navigation-narrow`, which turns off two extended diagnostics. Templates hold 252 lines with `?.` in 55 `.html` files, plus inline templates.
   - The choice: keep the wrapper, and with it the old `null` result in 55 or more files, or drop its edits and take 22's `undefined`, with an audit of every `?.` whose result is compared to `null` or passed on.
   - What the plan brings: the files the migration touches, what the wrapper compiles to, and the audit grep.
   - Shown not to apply: `model-output` and `can-match-snapshot-required` (`git grep -n canMatch -- src` prints nothing).
6. **OD5, `strictTemplates`.** Core 22.3.2's `strict-templates-default` "adds `strictTemplates: false` in `tsconfig.json` when not set". The plan reports (a) what it writes, and in which file: the build reads `src/tsconfig.app.json` (`angular.json:28`). It also reports (b) the error count with strict templates on, taken on a copy after Gap 5's choice. The engineer decides by OD5's rule: a small count is fixed in this slice; a large one keeps `false` and opens a follow-up.
7. **The HTTP backend, and OD17 (d) — reopened here (§6.1 row 3, §7.5).**
   - What changes: `src/app/app.module.ts:80–83` calls `provideHttpClient` with interceptors and no backend feature, so Angular 22's default moves it to `FetchBackend`. Core 22.3.2's `http-xhr-backend` migration adds `withXhr()` "when the `HttpXhrBackend` is used". The plan shows what it writes here.
   - The engineer's decision: keep XHR, or take fetch.
   - OD17 (d): API failures reach Honeybadger as one `NonErrorThrown` fault, because `ApiService.handleError` rethrows `error.error` (`src/app/shared/api/api.service.ts:132–140`). Is that limit still accepted for this slice's soak, or what replaces it?
   - What the plan brings: what changes in `HttpErrorResponse` under fetch (network failures, error bodies), and the transport of the two upload paths, ng2-file-upload 12 and Uppy (§3.4's assumption).
8. **The router.** In 22 `paramsInheritanceStrategy` defaults to `always` (§3.4), and `RouterModule.forRoot(routes, { useHash: true })` (`src/app/app-routing.module.ts:205`) sets none. The plan either audits every component that reads route params under a parent route that declares one, or proposes `'emptyOnly'` explicitly. The engineer chooses at the gate.
9. **Compile-time changes the build finds.** `data-*` attributes no longer bind inputs; duplicate bindings and several matching selectors are errors (§3.4). The plan lists each one the trial build reports and its fix.
10. **K7.**
    - It runs with `--from f80db282`.
    - Whether Angular 22 changes `/ngsw/state`'s debug text or the worker's client mapping: the worker at 21.2.26 is diffed against 22.3.x, as slice 1's F17 did.
    - The ban on the script and its specs holds unless the plan shows a change is needed and the engineer lifts it.
11. **Angular 22's support status** on the plan day, from `npm view @angular/core dist-tags` (§1.1). On 2026-12-09, `latest` was 22.3.2 and no `v22-lts` tag existed.

## Traps for the review

1. A hand edit inside a schematic's commit, or a schematic's edit reverted without a line in the plan.
2. A `dist/` layout change, an `outputPath` that is not flat, or `ngsw-worker.js` patched (K3).
3. `provideZonelessChangeDetection`, `provideZoneChangeDetection()` removed from `src/main.ts`, zone.js moved, or a component given OnPush. The Eager migration's `Eager` replaced by anything else.
4. A changed default taken without the engineer's gap answer:
   - TypeScript's `strict`, `rootDir` or `types`;
   - `strictTemplates`;
   - `paramsInheritanceStrategy`;
   - the HTTP backend.

   Also `skipLibCheck` or an `ignoreDeprecations` the plan does not name.
5. A lint rule turned off other than `prefer-on-push-component-change-detection`; a copied list that is not upstream's word for word; a spec skipped or loosened; a budget raised to get a check green; a Cypress failure passed as "the race" outside K1 v10.
6. A version not on the frozen list, a widened range, a lock entry younger than seven days without the engineer's override (K8), a lock diff touching a package no Scope item explains, `@typescript-eslint/parser` or ESLint moved, or a second copy of TypeScript.
7. A second forced install, or `@angular/google-maps` left behind with `npm ls --all` clean.
8. Slice 0's handler, the rehearsal script or its specs changed outside what the plan gate allowed; K7 run with `--skip-build`, or with `--from` other than production's commit.
9. `OVERLAY_DEFAULT_CONFIG` removed or changed (§1.3); an `fa-icon` whose name is not registered, re-checked at angular-fontawesome 5 (codebase notes, *Icons*).
10. The safe-navigation wrapper kept or dropped only in part (Gap 5), or a template reformatted beyond what a migration named in the plan wrote.

## Commit sketch

In order:
1. Rehearsal changes, if the ban lifts (Gap 10), before any `ng update`.
2. `build: upgrade angular to 22` — the one command, with its companions and the schematics' edits as Gaps 4–7 answer (the plan names how `--create-commits` separates them).
3. `build: move google maps to 22`, if it could not join.
4. The tsconfig settings of Gap 3, if a migration did not write them.
5. `build: take angular-eslint 22's recommended lists` — the two lists, their source comments and the `"off"` line, in one commit, so lint stays at 0 at every commit.
6. One commit per gap answer that needs code: strict-template fixes, router, HTTP backend.
7. `docs: record angular 22 in the repo instructions`, with the platform `CLAUDE.md` cell in a platform commit.

## Gates

**Slice character:** Visible or computed values — every screen renders through the upgraded framework, and the default change-detection strategy changes; no foundation in the skill's table changes.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- whether slice 2's soak has passed, and that this slice is not merged or deployed before it has (D15 item 1);
- D19's host command block (`node -v` at 22.22.3 or later, `npm ci`, an empty `git status --porcelain`, then the release and `npm run deploy:prod`). This repo merges locally and has no pull requests;
- that slice 2a's commits reach production with this deploy (D15 item 5, §6.5);
- the post-deploy checks of D15 items 2 and 4: `ng-version` 22.3.x, the update log, `ngsw.json`'s cache header, and the change-detection watch items exercised on purpose;
- the soak of D15 item 3, against the codebase notes' fault list as updated at the slice's start and at its handoff;
- that slices 4–7 and 10 are unblocked, with slice 4 next in the table's order.

The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-2.md` for the plan's shape, its trial log and its `ng update` command section; `docs/architecture/reviews/2026-12-08-slice-2-insgt-ops.md` for the review record.
