# Dependency upgrade — slice 2: Angular 21

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v8 or later) §1.3, §3.1–§3.4, §4 D1–D3, D5, D9, D15, D17, D19–D22, §6.0, §6.1 row 2, §6.2 (v8, what slice 1 found), §7.5; and `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 and K7 compare against (*Baselines slice 2 reproduces*). Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.

## Scope

1. D1 and D3 (v8): one `ng update` command line that moves core to 21.2.26 or later, CLI and `@angular-devkit/build-angular` to 21.2.31 or later, Material, CDK and `material-moment-adapter` to 21.2.14 or later, and D3 column 2: NgRx 21.1.1 (six packages), ng-select 21.8.2, angular-fontawesome 4.0.0, ng2-file-upload 10.0.0, angularx-qrcode 21.0.5, angular-eslint 21.4.0 (five packages). All floors (D22), each named at the exact version taken. Schematic edits are kept as the schematic wrote them, except the control-flow migration's, which are discarded (D18, Gap 10).
2. `@angular/google-maps` to 21.2.14 or later, named explicitly: it is its own package group (§6.2). On the one command line if Gap 2 shows it can join; otherwise a non-forced install in a commit of its own, as in slice 1.
3. §3.4 "→ 21" and §6.0 K5: every v21 update-guide step applied or shown not to apply. `provideZoneChangeDetection()` reaches the root providers (`src/main.ts`), by the migration or by hand.
4. §3.4 "→ 21", CDK overlays: the top-layer check over dialogs, menus, selects, date pickers and ng-select panels, with Gap 4's answer applied.
5. D9: `@angular-eslint/template/prefer-control-flow` set to `"off"` in `.eslintrc.json`, with a comment citing D18 and slice 10.
6. D21: the `@angular/build` → `vitest` entry deleted from `overrides`. K4 for the entry that remains (`@types/node`).
7. D17: `ng update @angular/cli --name use-application-builder`, after the Angular 21 update, as a commit of its own. The flat `dist/` of K3 survives, by the hand edit Gap 3 names if the migration does not leave it flat; Trap 8's `@types/node` chain is re-tested under K4 on the new tree.
8. Write-back beyond the skill's own:
   - `insgt-ops/CLAUDE.md`'s Architecture version line, Trap 8 (the vitest entry gone, the builder package), and its "Angular 20 → 21/22 upgrade" note;
   - `DEPLOY.md`, only where it names the builder package;
   - the insgt-ops cell of the platform `CLAUDE.md` repo table (D20);
   - a draft of the `insgt-ops-angular-developer` skill changes Angular 21 needs, shown to the engineer and not written without approval (D20).

## Out of scope — do not touch

1. Angular 22, TypeScript (stays 5.9.3, D2), zone.js (stays 0.15, D6), flat config (slice 2a), ESLint, `@typescript-eslint/parser`, Cypress, the Vitest version, Tailwind, `@types/node`, `ng2-charts` and its `tsconfig.json` `paths` entry, `angular-calendar` — later slices (§6.1).
2. Zoneless, `*ngIf` → `@if` (slice 10) — including the conversion core 21's required `control-flow-migration` makes during `ng update` (Gap 10) — standalone conversion, signals, OnPush, the `inject()` migration (§1.2, §1.3). `prefer-inject` stays off.
3. §1.3's deferred items: `provideBrowserGlobalErrorListeners()` and `--fa-width`.
4. The codebase notes' *Found, not fixed* lists: the `[spin]` bindings, the schedules loading flag, `OrderPhotoNewComponent`, `DEPLOY.md`'s `find`, and `floorplan-list.cy.ts`'s race.
5. Slice 0's `ErrorHandler`, and `scripts/rehearse-update.mjs` with its specs, unless the engineer lifts the ban at the plan gate (Gap 7); then only in the commits the plan names.
6. A `--force` or `--legacy-peer-deps` install other than `ng update`'s own on the one command line (D3 v8), a regenerated lockfile, any `overrides` entry beyond Scope 6.
7. Hash routing, `ngsw-config.json`, the deploy scripts, `DEPLOY.md`'s file classes, the platform `CLAUDE.md` except the cell of Scope 8, and writing to any skill file.

## Prerequisites

1. Slice 1 merged and deployed: `main` at `bf42c287` (9.71.0) or a descendant, and production on that commit: release `1796677683`, deployed 2026-12-07 21:08 UTC, whose `RELEASE.txt` reads `sha=bf42c287`, `branch=main`. The codebase notes carry the deploy record and, once it has passed, the soak. The soak gates this slice's deploy, not its start (D15 item 1); the handoff says whether it has passed.
2. The insgt-ops tree clean at the start, `package-lock.json` included. Start with `npm ci`. Run `git status --short package-lock.json` after every npm command (K2). A changed lock is restored with `git checkout -- package-lock.json && npm ci`, never repaired or regenerated.
3. Slice 1's results reproduced before the first change, as the codebase notes record them (*Baselines slice 2 reproduces*): lint 0 findings over 945 `.ts` and 242 `.html`; 654 unit tests in 44 files; `build:prod` exit 0 at 2.74 MB initial with 10 warnings; K2 and K3 as recorded; Cypress 67 specs and 496 tests, read under Gap 8. A different result is a STOP.

## Acceptance

1. `npm ls @angular/core @angular/cli @angular/build @angular/material @angular/google-maps @ngrx/store typescript @ng-select/ng-select @fortawesome/angular-fontawesome @fortawesome/fontawesome-svg-core ng2-file-upload angularx-qrcode @angular-eslint/builder vitest zone.js` prints the versions frozen at the plan gate (D22). TypeScript, vitest and zone.js are unchanged, and there is one Font Awesome core.
2. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy (D3 v8's three proofs).
3. §6.0 K1:
   - Lint: exit 0 with 0 findings over 945 `.ts` and 242 `.html`, adjusted for files the slice adds or removes. The planted pair still fails it on an rsync copy. The count with `prefer-control-flow` on is taken on `main` before the hop and again at the final HEAD, and the two are equal (Gap 10).
   - Unit: 654 tests or more, none removed.
   - Build: `npm run build:prod` exit 0, warnings compared with the recorded 10.
   - Cypress: no spec or test count below 67 and 496, read under Gap 8.
4. §6.0 K3 at the final HEAD, after the builder move: the four control files at the root of `dist/` and no `dist/browser/`; no inline `<script>`; no inline handler but `onload="this.media='all'"`; the unhashed-file `find` (with `-regextype posix-basic`) listing only the 4 `CONTROL` and 5 `UNHASHED` files; the initial bundle reported against 2.74 MB.
5. `package.json` names `@angular/build` and not `@angular-devkit/build-angular`; `angular.json`'s builders are `@angular/build:*`; `overrides` holds no `@angular/build` key (D17, D21).
6. §6.0 K4 for `@types/node`, and K5's table from its three sources.
7. §6.0 K7 with `--from bf42c287`: the reload, open-tab and reverse cases, at the final HEAD. Also `node scripts/rehearse-update.mjs error-report`, 8 of 8.
8. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
9. Gap 10: `git diff --stat` from the slice's base to the final HEAD over `'*.html'` lists only files a Scope item explains, and no inline template gains an `@if`, `@for` or `@switch` block.
10. Engineer's: §6.0 K6 smoke on the dev build — the map, and the watch items of §6.1 row 2 (overlay stacking: a dialog over a dialog, a select and a date picker inside a dialog, a menu, an ng-select panel, a snackbar over a dialog). The session prepares the list and the URL; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. D22: the version of each package in Scope 1–2, frozen at the plan gate. `@angular/core` 21.2.27 was published 2026-12-02 15:50 UTC, so K8 admits it from 2026-12-09 15:50 UTC; the other packages are dated the same way. Release notes between §4's version and the one taken are read against this repo's call sites: ng-select 21, angular-fontawesome 4.0, ng2-file-upload 10, angularx-qrcode 21, NgRx 21, angular-eslint 21.
2. The command line. Every trial runs on an rsync copy in the scratchpad (D3 v8). It shows: whether `@angular/google-maps` can join the one command; that angular-eslint 21.4.0's `@angular/cli` peer (§3.2) resolves there; and whether `ng update` honours `npm_config_before`, if slice 1's plan did not settle it.
3. D17: that CLI 21 offers `use-application-builder`, and what it writes — `outputPath`, the builder names, `package.json`. Whether a migration-only `ng update --name` reinstalls or forces (D3 v8 allows the force once per hop). If it is not offered, or needs a second forced install, that goes to the engineer at the plan gate. Two things `@schematics/angular` 21.2.31's migration writes, to confirm at the version taken: for a build target on `browser` or `browser-esbuild` it sets `outputPath: { base }` with no `browser: ""`, which moves the output to `dist/browser/`; and it adds `@angular/build` to `devDependencies` as a caret range (`^21.2.31`). Where either applies here, the plan names the hand edit — `browser: ""`, the exact version of D22 — and puts it in a commit of its own after the migration's.
4. The CDK top layer: what Material and CDK 21.2 do by default, which overlays in this repo change stacking, and whether `OVERLAY_DEFAULT_CONFIG` is needed. Adopting the top layer or restoring the old stacking is the engineer's decision at the plan gate; the plan brings the evidence, with ng-select's panel and `@fancyapps/ui` among it. The list is built by grep, not from the two libraries named: every `appendTo` on an ng-select and in `NgSelectConfig`, and everything else that appends to `body`. Starting evidence, to confirm at the versions taken: CDK 21.2.14's `createOverlayRef` defaults `usePopover` to true for every overlay, dialogs and snack bars included, so anything outside CDK that is not in the top layer itself opens underneath an open dialog; ng-select 21.8.2 has a `popover` input, off by default; CDK 22.3.2 still has `OVERLAY_DEFAULT_CONFIG`.
5. D21: whether the `vitest` entry can go on the update command's commit, or must outlast it. `@angular/build` 21 peers `vitest ^4.0.8` (§3.3); the trial shows `npm ls --all` clean without the entry.
6. §3.4 "→ 21", the two `UNVERIFIED` rows: host-binding type checks, and `FormArray` / `formArray` name conflicts — each with its grep. Also what the `provideZoneChangeDetection()` migration writes for an NgModule bootstrap, and whether angular-eslint 21's recommended configs add any rule besides `prefer-control-flow` that reports here.
7. K7 (v8): slice 1's two review findings on the rehearsal — `--from` with `--skip-build` reusing unchecked builds, and no case showing the app boots after the swap. The plan proposes the change for each and asks the engineer whether the ban lifts; if it does, each change is proven on `main` before any `ng update`, as slice 1's were. Also whether Angular 21 changes `/ngsw/state`'s debug text or the worker's client-mapping rule, and whether K7 runs once at the final HEAD or also before the builder move.
8. Cypress and the recorded race. The baseline is 495 of 496, exit 1, with `floorplan-list.cy.ts` losing a race that predates the upgrade. The reading, confirmed by the engineer on 2026-12-07: a failure of one of that spec's three `be.visible` assertions on the floor-plan card (`:81`, `:134`, `:147`) is the recorded race when the spec passes on one re-run alone; a failure on that re-run is a STOP; any other failure is a failure. The verification report says whether the race was lost in the full run, and at which line.
9. Angular 21's LTS status on the day of the plan, from `npm view @angular/core dist-tags` (§1.1).
10. Core 21's control-flow migration. `@angular/core` 21.2.26 and 21.2.27 list `control-flow-migration` in `schematics/migrations.json` without `optional` (20.3.36 had `optional: true`), so `ng update` runs it over every template the project's tsconfigs reach, inline templates included, and reformats them. D18 stands (engineer, 2026-12-07): slice 2 keeps none of its edits. The trial shows which files the migration touches and how its edits are separated from the other schematics' — `ng update --create-commits` commits each migration on its own, as `@angular/core migration - control-flow-migration`. The plan names the method used on the real tree and the commits it leaves, and K5's table lists the migration as run with its edits discarded.

## Traps for the review

1. A hand edit inside a schematic's commit, or a schematic's edit reverted without a line in the plan.
2. A `dist/` layout change, an `outputPath` that is not flat, or `ngsw-worker.js` patched (K3; `insgt-ops/CLAUDE.md` Trap 2).
3. `provideZonelessChangeDetection`, a removed `zone.js` import, or zone.js moved to 0.16.
4. `OVERLAY_DEFAULT_CONFIG`, a `z-index` change or any other overlay workaround that Gap 4's answer does not name.
5. A lint rule turned off other than `prefer-control-flow`, a spec skipped or loosened, or a budget raised to get a check green. A Cypress failure passed as "the race" outside Gap 8's rule.
6. A version not on the list frozen at the plan gate, a widened range, a lock entry younger than seven days without the engineer's override (K8), or a lock diff that touches a package no Scope item explains.
7. A second forced install, or `@angular/google-maps` left behind with `npm ls --all` clean (slice 1's S2).
8. Slice 0's handler, the rehearsal script or its specs changed outside what the plan gate allowed, or K7 run with `--skip-build`.
9. An `fa-icon` whose name is not registered: angular-fontawesome's rethrow (codebase notes, *Icons*) is re-checked at 4.0.
10. An `@if`, `@for` or `@switch` block added, or a template reformatted, by this slice; the control-flow migration's edits discarded only in part (Gap 10).

## Commit sketch

In order:
1. Rehearsal changes, if the ban lifts (Gap 7), before any `ng update`.
2. `build: upgrade angular to 21` — the one command, with its companions and the schematics' edits, without the control-flow migration's (Gap 10 names the commits).
3. `build: move google maps to 21`, if it could not join.
4. `build: drop the vitest override`, if it outlasts commit 2.
5. `build: turn off prefer-control-flow until the control-flow migration`.
6. Overlay changes, if Gap 4's answer needs any.
7. `build: move the builder to @angular/build` (D17), then the hand edits Gap 3 names, if any, in a commit of their own.
8. `docs: record angular 21 in the repo instructions`, with the platform `CLAUDE.md` cell in a platform commit.

## Gates

**Slice character:** Visible or computed values — every screen renders through the upgraded framework, and the builder that writes `dist/` changes; no foundation in the skill's table changes.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- whether slice 1's soak has passed, and that this slice is not merged or deployed before it has (D15 item 1);
- D19's host command block (this repo merges locally and has no pull requests);
- the post-deploy checks of D15 items 2 and 4: `ng-version`, the update log, `ngsw.json`'s cache header, and the overlay watch items exercised on purpose;
- the soak of D15 item 3, against the codebase notes' fault list, updated at the slice's start and at its handoff;
- that slice 2a is next, and D15 item 5's test for it.

The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-1.md` for the plan's shape, its trial log (F1–F17) and its `ng update` command section; `docs/architecture/reviews/2026-12-07-slice-1-insgt-ops.md` for the review record.