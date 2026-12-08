# Dependency upgrade — slice 2: Angular 21

**Repo:** `insgt-ops`. Platform repo for this plan, the review record, the design-document amendment, the codebase notes and the `CLAUDE.md` cell.
**Contract:** `docs/architecture/dependency-upgrade.md` v9 — §1.3, §3.1–§3.4, §4 D1–D3, D5, D9, D15, D17, D19–D22, §6.0, §6.1 row 2, §6.2, §7.5; and `dependency-upgrade-codebase-notes.md`. Prompt: `docs/plans/dependency-upgrade-slice-2-prompt.md`.
**Skill:** `slice-implementation`. Also `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.
**Status:** Approved at the plan gate, 2026-12-08, with nine answers and four conditions, under *Answered at the plan gate*. Where that section and an earlier one differ, it governs. Nothing in insgt-ops has changed yet.
**Survey date:** 2026-12-08, against insgt-ops `main` `bf42c287` (9.71.0; tree clean before and after the survey; `package-lock.json` sha256 `3fbf849fbf53fa59…`) and the platform repo on `docs/dependency-upgrade-slice-1` `9b8b56a`, with this plan and the slice 2 prompt untracked.
**Slice character:** *Visible or computed values* (the prompt's selection). Gates: after plan and after verification. No plan review: not a foundation slice, and the design behind it was reviewed in its Phase 4 pass.

Facts carry their source. ASSUMPTION, ESTIMATE and UNVERIFIED are labelled. Evidence is under `/tmp/slice-dependency-upgrade-slice-2/evidence/` (`E/` below); the trials ran on rsync copies in the session scratchpad, never in the repo, and their logs are in `E/trial/`. `/tmp` does not survive a container rebuild, so every number the plan rests on is also written here.

## Scope and out of scope

As the prompt lists them: 8 Scope items (S1–S8), 10 Acceptance lines (A1–A10), 7 out-of-scope items. Not restated.

---

## Phase 0 — survey

### Prerequisites — checked

| # | Prerequisite | Evidence | Result |
| :-- | :-- | :-- | :-- |
| P1 | Slice 1 merged and deployed; `main` at `bf42c287` | `git rev-parse HEAD` → `bf42c287c721…`; codebase notes, *Slice 1's deploy* (release `1796677683`) | holds. The post-deploy checks, the closing fault list and the soak are not yet recorded (**Q9**); they gate this slice's deploy, not its start |
| P2 | Tree clean, lock included; `npm ci` first | `git status --porcelain` empty before and after; `E/00-npm-ci.log` exit 0 | holds |
| P3 | Slice 1's results reproduced | below | holds |

P3, each run at `bf42c287` with the tree clean:

| Check | Recorded by slice 1 | Reproduced 2026-12-08 | Evidence |
| :-- | :-- | :-- | :-- |
| Lint | exit 0, 0 findings, 945 `.ts`, 242 `.html` | exit 0, "All files pass linting.", 945 / 242 | `E/01-lint.log` |
| Unit | 44 files, 654 tests | 44 files, 654 tests, exit 0 | `E/02-unit.log` |
| Build | exit 0, 2.74 MB initial, 10 warnings | exit 0, 2.74 MB (591.94 kB transfer), 10 warnings | `E/03-build.log` |
| K2 | `npm ls --all` exit 0 | exit 0 | `E/05-npm-ls-all.log` |
| K3 | four control files, no `dist/browser/`, no inline script, one handler, 9 unhashed files | the same | `E/04-k3.log` |
| Cypress | 67 specs, 496 tests, 495 passing (the recorded race) | exit 0, 67 specs, 496 of 496 passing, 18:46; the race was not lost in this run | `E/07-cypress.log` |

**The dev server.** `bin/dev api ops sidekiq`, left running by slice 1's session, lost its build when `npm ci` replaced `node_modules` under it (`TS2307: Cannot find module 'rxjs'`). The session stopped it and started it again with the same command before the Cypress run (`E/bin-dev.log`: "Application bundle generation complete"). It will need the same after the real install (**Q8**).

### Fresh facts the plan rests on

Each from a run on an rsync copy of `bf42c287` (`E/trial/`) unless a page is named. The copy has a throwaway `git init` history, so `--create-commits` can be tried. Cutoff for every install: `2026-12-01T00:00:00Z`.

- **F1 — The one command line resolves, with `@angular/google-maps` on it.** Trial 2:
  `ng update @angular/core@21.2.26 @angular/cli@21.2.31 @angular/material@21.2.14 @angular/google-maps@21.2.14 @ngrx/store@21.1.1 @ng-select/ng-select@21.8.2 @fortawesome/angular-fontawesome@4.0.0 ng2-file-upload@10.0.0 angularx-qrcode@21.0.5 @angular-eslint/schematics@21.4.0 --create-commits`, exit 0. The temporary CLI it installs is 21.2.31 exactly (log line 2). angular-eslint 21.4.0's `@angular/cli` peer resolves there. The lock after it is `59784d4b688e205a9bf1c89421b84430884435299c30174a828e2a313803749e`, the same in trials 1 and 2. `@angular-devkit/build-angular` moves to 21.2.31 with the CLI. TypeScript 5.9.3, vitest 4.1.10 and zone.js 0.15.1 do not move; one Font Awesome core, 7.3.1.
- **F2 — Without help, the command crashes after the install, in NgRx's migration loader.** Trial 1, exit 127: `Cannot find module '@angular-devkit/core'`, required by `node_modules/@ngrx/store-devtools/schematics-core/utility/find-component.js:13`.
  - `@angular-devkit/core` 21.2.31 has an optional peer `chokidar ^5.0.0`, and the root holds chokidar 4.0.3, so npm nests a copy under each of its seven dependents and puts none at the root (`npm ls @angular-devkit/core`). On Angular 20 it sat at the root (`package-lock.json:696`, 20.3.43).
  - `@ngrx/store-devtools` 21.1.1 declares no dependency on it (`dependencies: { tslib }`), so its schematics rely on hoisting.
  - The CLI loads every migration factory of a package to list them. NgRx has no migration at 21 to run: the six packages' `migration.json` files hold nothing above `20.0.0-rc.0`.
  - By the time of the crash the install and the CLI's own migrations were done; core's, Material's and google-maps's had not run.
- **F3 — With `NODE_PATH` the command completes.** Trial 2 set `NODE_PATH=$PWD/node_modules/@angular/cli/node_modules`, which holds a copy of `@angular-devkit/core` 21.2.31 once the install is done. Node consults `NODE_PATH` only when the normal lookup fails. Nothing in the tree changes: the lock equals trial 1's. **Q4.**
- **F4 — Straight after the command `npm ls --all` exits 1; a non-forced reinstall fixes `node_modules` and leaves the lock byte-identical.** `@rolldown/binding-linux-arm64-musl@1.2.3 invalid: "1.0.0-rc.4" from node_modules/@angular/build/node_modules/rolldown`. The forced install left the wrong optional binding on disk; the lock is right. `npm install --before=2026-12-01T00:00:00Z` → "added 3 packages", lock unchanged, `npm ls --all` exit 0 (231 `UNMET OPTIONAL` lines, not problems). D3 v8's proof already includes that reinstall; from this slice it comes before `npm ls --all`, not after.
- **F5 — The migrations that run, and what they write** (trial 2 log):

  | Package | Migration | Result |
  | :-- | :-- | :-- |
  | `@angular/cli` | `remove-default-karma-config` | no changes |
  | `@angular/cli` | `update-module-resolution` | no changes (`bundler` since slice 1) |
  | `@angular/cli` | `update-typescript-lib` | `tsconfig.json`: the `lib` block (`es2018`, `dom`) removed |
  | `@angular/cli` | `use-application-builder` | optional, not run by the command (F9) |
  | `@angular/cdk`, `material`, `google-maps` | update to v21 | no changes |
  | `@angular/core` | `add-bootstrap-context-to-server-main`, `application-config-core` | no changes |
  | `@angular/core` | `bootstrap-options-migration` | `src/main.ts`: imports `provideZoneChangeDetection` and bootstraps with `{ applicationProviders: [provideZoneChangeDetection()], }` |
  | `@angular/core` | `control-flow-migration` | **162 files** (148 `.html`, 14 `.ts`), +8283 −6587, and 2 errors, quoted under the table |
  | `@angular/core` | `router-last-successful-navigation` | no changes |
  | `@angular/core` | `router-current-navigation` | optional, not run |
  | NgRx, angular-eslint, ng-select, angular-fontawesome, ng2-file-upload, angularx-qrcode | — | none run (ng-select, angular-fontawesome, ng2-file-upload and angularx-qrcode have no `ng-update` block; angular-eslint's migrations made no change, and `package.json`'s `eslint` and parser floors do not move) |

  The control-flow migration's two errors, verbatim (paths relative to the repo), kept here for slice 10:
  - `src/app/scheduler/map/scheduler-map.component.html` — "parse: Error: The migration resulted in invalid HTML for src/app/scheduler/map/scheduler-map.component.ts. Please check the template for valid HTML structures and run the migration again."
  - `src/app/shared/ui/buttons/fab-button.component.html` — "template: Error: A duplicate ng-template name "#duoToneIcon" was found. The control flow migration requires unique ng-template names within a component."

  With `--create-commits` the CLI commits the package update and each migration that changed something: four commits, the control-flow one last.
- **F6 — With the control-flow commit dropped, the command's whole diff is four files:** `package-lock.json`, `package.json` (32 version lines), `src/main.ts`, `tsconfig.json`. sha256 after the command: `package.json` `b047f045…5ebe1`, `tsconfig.json` `99d15e7e…a801`, `src/main.ts` `5a8ed1c9…9487`.
- **F7 — Host-binding type checks find two errors, and nothing else stops the build.** `TS2554: Expected 0 arguments, but got 1` at `src/app/app.component.ts:47` and `:52`: `@HostListener('window:resize', ['$event'])` and `@HostListener('window:orientationchange', ['$event'])` on `onResize()` and `onReorient()`, which take no parameter (trial 7, exit 1). With `['$event']` removed from both: build exit 0, **2.77 MB initial** (595.73 kB transfer) against 2.74 MB, **10 warnings**, the same three budget and seven not-ESM warnings; K3 holds, with the same nine unhashed files (trial 8). The other four host bindings in `src` (`order-download.component.ts:116`, `slideshow.component.ts:55`, two `host:` blocks) compile.
- **F8 — Lint and unit on Angular 21** (trials 3 and 4). angular-eslint 21.4.0's recommended configs differ from 20.7.0's in one rule: `@angular-eslint/template/prefer-control-flow`, new in the template config (`diff` of both `recommended.json` files; the `.ts` config is identical). With it on: exit 1, **1102 findings, all that rule**, over 945 `.ts` and 242 `.html`. On `main`, with the rule switched on by hand on a copy: **1102**, the same. With it `"off"`: exit 0, "All files pass linting.", 945 / 242. Unit: 44 files, 654 tests, exit 0.
- **F9 — The builder migration (D17).** CLI 21.2.31 offers `use-application-builder`. The build target is already the `application` builder, so it writes only: three builder names in `angular.json` (`@angular-devkit/build-angular:{application,dev-server,extract-i18n}` → `@angular/build:…`), and in `package.json` `@angular-devkit/build-angular` out and `"@angular/build": "^21.2.31"` in. `outputPath` keeps `{ base: "dist", browser: "" }`.
  - `^21.2.31` is how D22 writes the frozen version, so no hand edit follows.
  - Run bare, the installed CLI calls itself outdated and installs a temporary CLI "versioned latest" (trial 5): for a command with no Angular version on it, `getCLIUpdateRunnerVersion` returns `latest` (`cli-version.js:105–119`), a 22.x CLI. With `NG_DISABLE_VERSION_CHECK=1` the installed 21.2.31 runs the migration and writes the same three files, byte for byte (trial 6).
  - Its install is forced: `packageManagerForce: await shouldForcePackageManager(…)` (`cli.js:202`), true for npm 7 and later. The lock it leaves, `67485994…9008`, is the lock a **non-forced** `npm install --package-lock-only` writes from the same `package.json` edit (trial 9). A non-forced reinstall leaves it unchanged, and `npm ls --all` exits 0. **Q5.**
  - `node_modules/@angular-devkit/` afterwards holds `architect` and `schematics` only; webpack and its loaders leave the lock.
- **F10 — D21's entry can go any time after the update, and the lock does not notice.** Removing `"@angular/build": { "vitest": "4.1.10" }` after the command and running a non-forced install: "up to date", no lock change, `npm ls --all` exit 0, `vitest@4.1.10 deduped` under `@angular/build@21.2.31` (trial 3). `angular.json` still has no test target.
- **F11 — K4: `@types/node` is still needed.** With `overrides` removed on a copy of the end state: `ERESOLVE … peerOptional @types/node@"^20.0.0 || ^22.0.0 || >=24.0.0" from vitest@4.1.10 … Found: @types/node@12.20.55`, exit 1 (`E/trial/k4-types-node.log`).
- **F12 — K8 on the trial's end state.** 160 lock entries added or changed against `bf42c287` (139 names), none published after the cutoff; the newest is `jose` 6.2.19, 2026-11-30T18:06Z (`E/trial/trial-end-k8.txt`).
- **F13 — The service worker does not change.** `ngsw-worker.js` at 21.2.26 is identical to 20.3.35's apart from the version string (`diff` after replacing each version: empty). So `/ngsw/state`'s text, the client-mapping rule and the line numbers the codebase notes give for 20.3.35 all stand.
- **F14 — CDK 21.2.14 puts every overlay in the browser's top layer by default.** `createOverlayRef` (`@angular/cdk/fesm2022/_overlay-module-chunk.mjs:2080–2097`) reads `OVERLAY_DEFAULT_CONFIG`'s `usePopover`, defaulting to `true`, and then gives the overlay host `popover="manual"`. That covers dialogs, snack bars, menus, tooltips, date pickers and autocompletes; `mat-select` goes further and inserts its panel inline, beside the trigger (`material/fesm2022/select.mjs:288`). CDK 20.2.14 has neither the token nor the option (0 hits). The 21.0.0 changelog lists it only as a fix, "overlay: add DI token to opt out of popovers". An element in the top layer paints above everything that is not, whatever its `z-index`.
- **F15 — What in this repo sits outside CDK and has to appear above a dialog** (greps over `src` for `appendTo`, `body.append`, `z-index`, `Fancybox`, `places`, jQuery UI, `tooltipAppendToBody`):
  - **Google Places autocomplete, inside a dialog.** `resource-property.component.ts:140` creates `google.maps.places.Autocomplete`, which appends its `.pac-container` suggestion list to `<body>` (the component's own comment, `:157–160`). `app-resource-property` is used in `orders/property/order-property.dialog.html`, a Material dialog. With the dialog in the top layer the list opens underneath it. REASONED from F14, not run: the session has no way to drive Google's widget in a trial build.
  - `@fancyapps/ui` 6.1.13, opened from `unaltered-photo-crud.dialog.ts:67`: it uses a `<dialog>` with `showModal()`, so it is in the top layer itself and stacks by opening order. Not affected.
  - The tag-photo ng-select has no `appendTo` (and `src` sets none, nor `NgSelectConfig`), so its panel is inside the dialog. Not affected. ng-select 21.8.2's `popover` input is off by default.
  - The slideshow (`_slideshow.css:19`, `z-index: 1000000`) opens from three order pages, not from a dialog. Today it covers a snack bar; in the top layer a snack bar or tooltip would paint over it.
  - The CSV and invoice helpers append hidden links and an iframe to `<body>`; the scheduler calendar's tooltips append to `<body>` from a page. Not affected.
- **F16 — Registry versions** (`npm view <pkg> time`, 2026-12-08 03:30 UTC):

  | Package | Newest in range | Published | Admitted by K8 |
  | :-- | :-- | :-- | :-- |
  | `@angular/core` and the framework | 21.2.27 | 2026-12-02 15:50 UTC | from 2026-12-09 15:50 UTC |
  | `@angular/cli`, `build-angular`, `@angular/build` | 21.2.32 | 2026-12-04 14:50 UTC | from 2026-12-11 14:50 UTC |
  | every other package | its §4 version | 2025-11-24 to 2026-06-08 | now |

  21.2.27 is one `@angular/upgrade` fix ("capture downgraded component template contents during compile"), with no security note; `@angular/upgrade` has 0 hits under `src`. 21.2.32 is a yargs bump and two `@angular/ssr` fixes; there is no SSR here.
- **F17 — Angular 21 is in LTS.** `npm view @angular/core dist-tags` → `v21-lts: 21.2.27`, published 2026-12-02; `latest` is 22.3.2.

### What the survey changes

1. **The command needs `NODE_PATH`**, or NgRx's loader stops it half-way (F2, F3). **Q4.**
2. **`@angular/google-maps` joins the command** (F1), so the sketch's commit 3 is not needed.
3. **Two commits move in front of the update**, because both are valid on Angular 20 and keep the update commit building and linting: the host-listener fix (F7) and `prefer-control-flow` off (F8).
4. **The control-flow edits are dropped by resetting the CLI's own commit** (F5). **Q6.**
5. **The builder migration is a second forced install** (F9). **Q5.**
6. **The top layer hides the Places suggestions inside the order-property dialog** (F15). **Q2.**
7. **K2's order:** the non-forced reinstall, then `npm ls --all` (F4).

---

## Phase 1 — plan

### Gaps pinned

**Gap 1 — the frozen list (D22).** Proposed for freezing at this gate, with the cutoff `2026-12-01T00:00:00Z`. Every version is its §4 floor:

| Package(s) | Version | Written as | Published |
| :-- | :-- | :-- | :-- |
| 11 `@angular/*` framework packages | 21.2.26 | `^21.2.26` | 2026-11-02 |
| `@angular/cli`, `@angular-devkit/build-angular`, then `@angular/build` | 21.2.31 | `^21.2.31` | 2026-11-23 |
| `@angular/{material,cdk,google-maps,material-moment-adapter}` | 21.2.14 | `^21.2.14` | 2026-06-03 |
| six `@ngrx/*` | 21.1.1 | `21.1.1` exact | 2026-06-08 |
| `@ng-select/ng-select` | 21.8.2 | `^21.8.2` | 2026-04-30 |
| `@fortawesome/angular-fontawesome` | 4.0.0 | `^4.0.0` | 2025-11-24 |
| `ng2-file-upload` | 10.0.0 | `^10.0.0` | 2026-03-05 |
| `angularx-qrcode` | 21.0.5 | `21.0.5` exact | 2026-03-19 |
| five `@angular-eslint/*` | 21.4.0 | `^21.4.0` | 2026-05-13 |
| unchanged | `typescript` 5.9.3, `vitest` 4.1.10, `zone.js` 0.15.1, `@fortawesome/fontawesome-svg-core` 7.3.1 | — | — |

21.2.27 and CLI 21.2.32 are too young (F16) and carry nothing this app uses; waiting until 2026-12-11 for both buys nothing. **Q1.**

Release notes read on 2026-12-08, against this repo:

| Package | What the notes say | Here |
| :-- | :-- | :-- |
| Angular 21.0.0 (`angular/angular` CHANGELOG) | No zone scheduler by default; `ignoreChangesOutsideZone` removed; TS < 5.9 dropped; host bindings type-checked; `FormArrayDirective` added; `lastSuccessfulNavigation` a signal; `moduleId`, `interpolation`, `NgModuleFactory`, `ApplicationConfig` from platform-browser removed; `emitDeclarationOnly` is an error. No service-worker entry | The migration adds `provideZoneChangeDetection()` (F5). Two host-binding errors (F7). `formArrayName` only, at `order-type-form.component.html:151` and `service-form.component.html:119`; no `[formArray]` input and no directive of that name (grep). The rest: the build compiles |
| CLI 21.0.0 | `cnpm` no longer detected; TS < 5.9; Less `javascriptEnabled` removed | npm; no Less |
| Material/CDK 21.0.0 | About 70 removed factory, provider and animation symbols; four Sass `$z-index-*` variables. No breaking section in 21.1 or 21.2. Popovers appear only as a fix line (F14) | The build compiles; no `@use '@angular/cdk'` Sass variables in `src` |
| NgRx 21 (migration guide) | Breaking only in `@ngrx/signals` and `@ngrx/eslint-plugin` | Neither is installed |
| angular-fontawesome 4.0.0 | "Support for Angular 21"; 20.x dropped. Nothing else | The rethrow on a missing icon is re-checked at 4.0 in the review (Trap 9) |
| ng2-file-upload 10.0.0 | A version bump | Cypress B16–B17 cover the live upload |
| angularx-qrcode 21.0.0–21.0.5 | Angular 21 support and dependency bumps | No Cypress spec: K6 |
| angular-eslint 21.0.0–21.4.0 | `prefer-control-flow` recommended; selector rules default to prefix `app`; the builder passes every file to the formatter | `.eslintrc.json` already sets both selector rules with prefix `app`; lint is clean with the one rule off (F8) |
| ng-select 21.0.0–21.1.4 (release pages) | 21.0.0 "adds 21.0.0 support"; small fixes | One template. **UNVERIFIED:** the notes for 21.2.0–21.8.2 were not found in the pages read. The build and `tag-photo.cy.ts` are the check |

**Gap 2 — the command line.** `@angular/google-maps` joins it; angular-eslint's CLI peer resolves (F1). `ng update` and `npm_config_before`: slice 1 settled it (its Gap 7) — the CLI resolves exact versions itself, and the npm install it runs honours the cutoff. The command is under *The `ng update` command, as it will be run*.

**Gap 3 — D17.** Offered; it writes three builder names and one package swap, leaves `outputPath` flat, and writes the caret D22 asks for, so no hand edit and no extra commit (F9). It runs with `NG_DISABLE_VERSION_CHECK=1`, so a temporary CLI 22 never runs. Its install is forced: **Q5**.

**Gap 4 — the CDK top layer.** Evidence: F14 and F15. Two ways:
- **(a) Restore Angular 20's stacking** (proposed): `{ provide: OVERLAY_DEFAULT_CONFIG, useValue: { usePopover: false } }` in `AppModule`'s providers, with a comment naming the Places list and §1.3. Nothing staff see changes, which is what the slice promises (§6.1). "Adopt the CDK top layer" joins §1.3's deferred list. The token is still in CDK 22.3.2 (the prompt's starting evidence).
- **(b) Adopt the top layer** and fix what it hides: the Places list would need moving into the dialog or its own `popover`, against a Google widget the app does not own; the slideshow would need the same thought. That is a visible change and new work inside an upgrade slice.

**Q2.** Either way B1 pins it with a spec.

**Gap 5 — D21's entry.** It outlasts the command and goes in a commit of its own, `package.json` only (F10). It is not removed before the command, because `@angular/build` 20 would then make the tree invalid at that commit.

**Gap 6 — the two `UNVERIFIED` rows.** Host bindings: two errors, fixed by removing an argument nothing receives (F7). `FormArray`: no conflict (Gap 1's table). `provideZoneChangeDetection()`: written by `bootstrap-options-migration` into `bootstrapModule`'s options (F5), kept as written. angular-eslint: one new rule, turned off (F8).

**Gap 7 — the rehearsal.** Proposed, if the ban lifts, as one commit before any `ng update`, proven on `main` (Angular 20):
- *Stale builds.* `--skip-build` together with `--from` or `--patch` is refused, exit 2, before Cypress starts: `fail('--skip-build cannot be combined with --from or --patch: …')` beside the existing `--from` check (`scripts/rehearse-update.mjs:263–266`). Recording each build's source SHA was the alternative; refusing is smaller and cannot go stale itself.
- *The app boots.* `openOnBuild`, `expectBuildB` and `expectBuildA` (`cypress/rehearsal/service-worker-update.cy.ts:73`, `:95`, `:107`) each also wait for `cy.contains('app-page-header', 'Sign in')` to be visible — the sign-in page's own header (`sign-in.page.html:3`). The stale comment at `:128` (19.2.19's line numbers) is corrected in the same commit.
- *Deliberate break.* A `--patch` that removes the `bootstrapModule` call from build B's `src/main.ts`: the marker is served, nothing logs an error, and only the new assertion goes red.

Whether Angular 21 changes the debug text or the mapping rule: it does not (F13). K7 runs **twice**: after the update and before the builder move, and at the final HEAD. The builder move is the commit D17 says K7 matters most for, and two runs tell a builder regression from an Angular one. Each is about 11 minutes. **Q3.**

**Gap 8 — Cypress and the race.** The engineer's reading of 2026-12-07 applies as the prompt states it. This survey's run: 67 specs, 496 of 496, exit 0, so the rule was not needed.

**Gap 9 — LTS.** Angular 21 is in LTS (F17).

**Gap 10 — the control-flow migration.** It runs unasked and touches 162 files (F5). Method on the real tree, in *The `ng update` command* below: `--create-commits`, then the CLI's last commit — verified by its subject, `@angular/core migration - control-flow-migration` — is dropped with `git reset --hard HEAD~1`, and the three that remain are folded into one commit with `git reset --soft`. Nothing of the migration is kept: A9 and the lint count (1102 before and after, F8) are the proof. The alternative, a revert commit, leaves 162 files changed twice in history for every later `git log -- <file>` and bisect. **Q6.**

### Decisions beyond the gaps

- **D-a — Two commits go before the update.** The host-listener fix and `prefer-control-flow: "off"` are both valid on Angular 20: the listeners never used the argument, and angular-eslint 20.7.0 already has the rule (F8 ran it there). So every commit of the slice builds and lints, the update's included. The red for the fix is trial 7; on the real tree the build is its check.
- **D-b — Schematic edits kept as written,** including the trailing comma and spacing `bootstrap-options-migration` leaves in `main.ts`, and `tsconfig.json` without `lib`. `target` is `ES2022` (`tsconfig.json:32`), whose default `lib` includes the DOM, and lint, unit and build pass (F7, F8).
- **D-c — K2's order** is reinstall, then `npm ls --all` (F4).
- **D-d — Watch items for K6 and D15 item 2:** a dialog over a dialog; a `mat-select`, a date picker and an autocomplete inside a dialog; a menu; a tooltip; the tag-photo ng-select; a snack bar over a dialog; **the address suggestions in the order-property dialog**; the unaltered-photo Fancybox from its dialog; the slideshow; the map; a QR code dialog; one upload.
- **D-e — The comment on `prefer-control-flow`** cites D9, D18 and slice 10, as trial 4 wrote it.

### Approach, one unit of work per commit

| # | Unit | Approach |
| :-- | :-- | :-- |
| 1 | Rehearsal (if Q3 lifts the ban) | Gap 7's two changes, on Angular 20. Green: `--from bf42c287`, three cases. Red: the `--patch` break; `--from … --skip-build` exits 2 |
| 2 | Host listeners | Remove `['$event']` at `app.component.ts:47,52`. Lint, unit, build |
| 3 | `prefer-control-flow` off | One rule line and its comment in `.eslintrc.json`'s `*.html` block. Lint 0 over 945 / 242; before it, the count with the rule on (1102) is taken on this tree |
| 4 | Angular 21 | The one command, as below; the control-flow commit dropped; the lock, `package.json`, `tsconfig.json` and `main.ts` compared with the trial's; the non-forced reinstall; `npm ls --all`; lint, unit, build; `bin/dev` restarted (Q8) |
| 5 | D21 | Delete the `@angular/build` key from `overrides`; non-forced install; the lock must not change |
| 6 | Overlays (Q2 (a)) | Red: B1's assertion fails on Angular 21. Green: the provider in `app.module.ts`. Deliberate break: provider removed, red again |
| — | K7, first run | `node scripts/rehearse-update.mjs --from bf42c287` |
| 7 | Builder | `NG_DISABLE_VERSION_CHECK=1 npm_config_before=2026-12-01T00:00:00Z npx ng update @angular/cli --name use-application-builder`, on a clean tree. Then `sha256sum package-lock.json` must print `674859946f820c405866761dc8f63950b1948a9ec0b1c46ca679edc37aa39008` (trials 6 and 9). **Any other lock is a STOP** (condition 2): the tree is left as it is, nothing is committed, and the report carries `lockdiff.mjs`'s output against `E/trial/trial-end-lock.json`. Then the reinstall, `npm ls --all`, K3, K4 |
| 7a | Dev-server flag (plan change after approval) | Remove `--disable-host-check` from `package.json`'s `start` script, and the same edit to `/workspace/Procfile.dev:19` (gitignored, in no commit). Nothing in its place: Vite's default host check (the engineer's (b)). Then `bin/dev api ops sidekiq` starts, and on 4300 `Host: localhost` → 200 and `Host: example.invalid` → 403 |
| 8 | Docs | `CLAUDE.md` Architecture line, Trap 8, the upgrade note; `DEPLOY.md` where it names the builder package |

After each of commits 4, 5 and 7: `git status --short package-lock.json`, the reinstall, `npm ls --all`, lint, unit and build. Cypress, K3, K7's second run, `error-report` and K8 run at the final HEAD.

### Spec plan — boundary cases by name

No state-layer code changes, so no Vitest spec is added.

- **B1** — an open Material dialog is not in the top layer: its overlay host has no `popover` attribute. One assertion in `cypress/e2e/listings/listing-suppression.cy.ts`, "…states the consequences…" (the dialog at `:105–109`): `cy.get('.cdk-overlay-container .cdk-overlay-popover').should('not.exist')` while the dialog is open. Red on Angular 21 before the provider, green after, red again with the provider removed. Under Q2 (b) B1 becomes a spec that the address suggestions are visible above the order-property dialog, and the plan returns to the gate for it.
- **B2** — `--from <commit> --skip-build` is refused: exit 2, message, no Cypress run.
- **B3** — `--patch <file> --skip-build` is refused the same way.
- **B4** — the app boots after each swap: "Sign in" visible in the reload, open-tab and reverse cases; the `--patch` break of Gap 7 turns the forward cases red with every older assertion still green.

B2–B4 exist only if Q3 lifts the ban. If it does not, their rows read "not built — the engineer's answer", and slice 1's two findings stay in the codebase notes' list.

### Coverage table

The prompt has 8 Scope items and 10 Acceptance lines, and the spec plan names 4 boundary cases: 22 items, 22 rows.

| Row | Requirement | Proof type | Proof |
| :-- | :-- | :-- | :-- |
| S1 | The one `ng update` at the frozen versions, schematic edits kept, the control-flow migration's discarded | check | after the command and the reset: the lock's sha256 equals trial 2's `59784d4b…749e`, and `package.json`, `tsconfig.json`, `src/main.ts` equal F6's (rule: the build and K2 are checks); `npm ls` of every package on the line |
| S2 | `@angular/google-maps` 21.2.14, named | check | on the command line; `npm ls @angular/google-maps` → 21.2.14 (rule: K2) |
| S3 | §3.4 → 21 and K5; `provideZoneChangeDetection()` in the root providers | document | the K5 table below, re-verified at HEAD with its greps; `grep -n provideZoneChangeDetection src/main.ts` (rule: K5 is the plan's reconciliation) |
| S4 | CDK overlays: the top-layer check, Q2's answer applied | check | F14–F15's greps re-run at HEAD; the provider in `app.module.ts` (rule: the build); B1 is its spec |
| S5 | `prefer-control-flow` off, commented | check | `.eslintrc.json` diff; lint (A3) (rule: the build's lint check) |
| S6 | D21's entry deleted; K4 for `@types/node` | check | `node -p` of `overrides` → `{"@types/node":"^12.11.1"}`; F11's removal re-run on a copy of HEAD (rule: K4) |
| S7 | The builder move, its own commit; flat `dist/`; `@types/node` re-tested | check | `angular.json` builders; the lock equals `674859946f820c405866761dc8f63950b1948a9ec0b1c46ca679edc37aa39008`; K3 (A4); K4 (rule: the build); the dev server starts under `bin/dev`, `localhost` → 200, `example.invalid` → 403 (commit 7a) |
| S8 | Write-back: `CLAUDE.md` lines, `DEPLOY.md`, the platform cell; the skill draft | document | commit 8 and the platform commit. The skill draft is shown at the handoff and not written: that part is the engineer's (prompt: "not written without approval") |
| A1 | `npm ls` of the fifteen names prints the frozen versions; TypeScript, vitest, zone.js unchanged; one Font Awesome core | check | the prompt's command, output pasted |
| A2 | K2, three proofs | check | non-forced reinstall leaves the lock byte-identical; `npm ls --all` exit 0, no `invalid` or `missing`; `npm ci` exit 0 on an rsync copy |
| A3 | K1: lint, unit, build, Cypress | check | lint exit 0, 0 findings, 945 / 242; the planted pair exits 1 on a copy; the rule-on count 1102 on `main` and at HEAD; unit ≥ 654; build exit 0 with its warnings against 10; Cypress ≥ 67 / 496 under Gap 8 |
| A4 | K3 at the final HEAD | check | `ls dist`; the two greps; the `find` with `-regextype posix-basic` → the 4 + 5 files; initial against 2.74 MB (expected about 2.77 MB, F7) |
| A5 | `@angular/build` named, builders `@angular/build:*`, no `@angular/build` override | check | three greps |
| A6 | K4 for `@types/node`; K5's table | check | as S6; the K5 table |
| A7 | K7 `--from bf42c287`, three cases; `error-report` 8 of 8 | check | rehearsal outputs at the final HEAD, and the first run before commit 7 |
| A8 | K8 dated list | check | `k8-dates.mjs` on the real lock against `bf42c287`'s: no entry after 2026-12-01T00:00Z |
| A9 | No template converted or reformatted | check | `git diff --stat <base>..HEAD -- '*.html'` prints nothing (no Scope item edits a template); `git diff <base>..HEAD -- 'src/**/*.ts'` gains no `@if`, `@for` or `@switch` |
| A10 | K6 smoke on the dev build | engineer | D-d's list and the URL at the handoff (prompt: the engineer's) |
| B1 | A dialog outside the top layer | spec | `cypress/e2e/listings/listing-suppression.cy.ts`, one assertion; red before the provider, red with it removed |
| B2 | `--from` with `--skip-build` refused | check | the script's exit 2 and message (rule: slice 1's B6, a script failure mode) |
| B3 | `--patch` with `--skip-build` refused | check | the same |
| B4 | The app boots after each swap | spec | `cypress/rehearsal/service-worker-update.cy.ts`, three cases; the `--patch` break red |

### K5 — the v21 guide steps, reconciled

Sources: (1) the design's §3.4 paraphrase; (2) the migrations that run (F5), from `migrations.json` and `migration-collection.json` at 21.2.26 / 21.2.31 / 21.2.14 on the trial copy; (3) the 21.0.0 breaking-changes sections (Gap 1).

| Step | Mark | Evidence |
| :-- | :-- | :-- |
| `provideZoneChangeDetection()` for zone-based apps | done by schematic | `bootstrap-options-migration`, `src/main.ts` (F5) |
| TypeScript ≥ 5.9 | not applicable | 5.9.3 since slice 1 |
| CDK overlays in the top layer; `OVERLAY_DEFAULT_CONFIG` | done by hand, per Q2 | F14, F15; commit 6 |
| Host-binding type checks | done by hand | two listeners (F7); commit 2 |
| `FormArrayDirective` name conflicts | not applicable | grep: `formArrayName` only |
| `control-flow-migration` (required at 21) | run, edits discarded | D18, slice 10; Gap 10 |
| `update-typescript-lib` | done by schematic | `tsconfig.json` loses `lib` (F5) |
| `update-module-resolution`, `remove-default-karma-config` | done by schematic (no changes) | F5 |
| `application-config-core`, `add-bootstrap-context-to-server-main` | done by schematic (no changes) | no `ApplicationConfig`, no SSR |
| `lastSuccessfulNavigation` a signal | done by schematic (no changes) | 0 uses |
| `ignoreChangesOutsideZone`, `moduleId`, `interpolation`, `NgModuleFactory` removed | not applicable | the build compiles |
| `use-application-builder` | done by schematic, in its own commit | D17; commit 7 |
| `router-current-navigation` (optional) | not run | a deprecation; not in scope |
| Material/CDK/google-maps `migration-v21` | done by schematic (no changes) | F5 |
| Removed Material factories and Sass variables | not applicable | the build compiles |

### Commit sequence

insgt-ops, branch `chore/dependency-upgrade-slice-2` from `main` `bf42c287`:

1. `test: refuse stale builds and check the app boots in the update rehearsal` (Q3; B2–B4).
2. `fix: stop passing an event to resize handlers that take none` (F7).
3. `build: turn off prefer-control-flow until the control-flow migration` (S5).
4. `build: upgrade angular to 21` (S1, S2, S3).
5. `build: drop the vitest override` (S6).
6. `fix: keep overlays out of the top layer` (S4, B1; Q2 (a)).
7. `build: move the builder to @angular/build` (S7).
7a. `build: drop the host-check flag the new dev server refuses` (S7; corrects commit 7; plan change below).
8. `docs: record angular 21 in the repo instructions` (S8).

Platform repo, on `docs/dependency-upgrade-slice-2` — cut from `main` only if `git merge-base --is-ancestor 9b8b56a main` succeeds, otherwise from `9b8b56a`, with the base written in the run record (condition 3): this plan with the prompt, as approved; the codebase notes' fault list at the slice's start (Q9); `docs: record insgt-ops on angular 21`; the design amendment (v10) with the codebase notes; the review record. The amendment records the builder migration's forced install as an exception to D3 (Q5) and adds "adopt the CDK top layer" to §1.3 (Q2). The codebase notes record the control-flow migration's result for slice 10 (condition 4): 162 files (148 `.html`, 14 `.ts`), 1102 `prefer-control-flow` findings, and the two files it errored on with their messages, as F5 quotes them.

### The `ng update` command, as it will be run

- **Where.** `/workspace/apps/insgt-ops`, on `chore/dependency-upgrade-slice-2` after commit 3, tree clean, `node_modules` from `npm ci`. Node v22.23.5, npm 10.9.9, the repo's `.npmrc`.
- **The command**, output to `E/10-ng-update.log`:

  ```sh
  NODE_PATH="$PWD/node_modules/@angular/cli/node_modules" npm_config_before=2026-12-01T00:00:00Z npx ng update @angular/core@21.2.26 @angular/cli@21.2.31 @angular/material@21.2.14 @angular/google-maps@21.2.14 @ngrx/store@21.1.1 @ng-select/ng-select@21.8.2 @fortawesome/angular-fontawesome@4.0.0 ng2-file-upload@10.0.0 angularx-qrcode@21.0.5 @angular-eslint/schematics@21.4.0 --create-commits
  ```

  The same as trial 2. The tree is clean, so no `--allow-dirty`. The real tree differs from the trial's start by commits 2 and 3 (`app.component.ts`, `.eslintrc.json`), which the three migrations that are kept do not touch (F5).
- **Then, before anything else:**
  - `git log --format=%s -4` shows the CLI's four commits, the newest `@angular/core migration - control-flow-migration`. Any other shape is a STOP.
  - Three guards, each a STOP on a miss (condition 1): `git branch --show-current` prints `chore/dependency-upgrade-slice-2`; `git status --porcelain` prints nothing; `git rev-parse HEAD~4` equals commit 3's SHA, as the run record holds it.
  - The commit to be dropped is saved first: `git format-patch -1 HEAD -o /tmp/slice-dependency-upgrade-slice-2/evidence/`.
  - `git reset --hard HEAD~1` drops that commit. `git reset --soft <commit 3>` and one commit, `build: upgrade angular to 21`, fold the other three.
  - `sha256sum`: `package-lock.json` must print `59784d4b688e205a9bf1c89421b84430884435299c30174a828e2a313803749e`; `package.json` `b047f0453780574808bf5da207f7245f7539b97effad1d1607ad0f838a75ebe1`; `tsconfig.json` `99d15e7ec5a466d1afa47905774fac83aaac1b26bc1b14addfe7e5a472daa801`; `src/main.ts` `5a8ed1c93d825b0a12e5ee246d10bfff99ac0691267d44d878e62ef352239487`. **A difference is a STOP**: the tree is left as it is and the report carries `lockdiff.mjs`'s output against the trial's lock.
  - `git diff --stat <commit 3>..HEAD` lists those four files and no other.
- **D3 v8's proof**, on commit 4's tree: a non-forced `npm install --before=2026-12-01T00:00:00Z` leaves the lock byte-identical; then `npm ls --all` exits 0; `npm ci` on an rsync copy exits 0 with the lock unchanged.
- **Every other install** in the slice is a plain `npm install --before=2026-12-01T00:00:00Z`, except the builder migration's own (Q5).

### Post-deploy verification

D15 items 2 and 4, expectations reasoned now:

1. **Which build a tab runs.** `document.querySelector('[ng-version]').getAttribute('ng-version')` → `"21.2.26"` (was `"20.3.35"`).
2. **The update reached the tab.** The update log's last entry is `reloading`, `fromHash ≠ toHash`, `toHash` equal to `/ngsw/state`'s latest manifest hash.
3. **`ngsw.json` is `no-cache`.**
4. **Overlays, exercised on purpose.** Under Q2 (a): with a dialog open, `document.querySelectorAll('[popover]').length` → `0`. The address suggestions appear above the order-property dialog; a select and a date picker open inside a dialog; a snack bar shows over one; the unaltered-photo viewer opens above its dialog.
5. **Honeybadger:** no fault outside the baseline's list.

### Risks

- **The Places claim is reasoned, not run** (F15). If Q2 is (a) it does not matter: the stacking is Angular 20's. If (b), it has to be shown before anything is built on it.
- **`NODE_PATH` is an environment workaround for a package that relies on hoisting.** If the real install nests `@angular/cli`'s copy elsewhere, the command crashes as trial 1 did, after the install: the lock check is then the first thing run, and the remaining migrations are a question for the engineer, not something to improvise.
- **Slice 3 meets the same NgRx loader** unless NgRx 22 declares the dependency; its plan checks.
- **The builder move changes what writes `dist/`.** K3 and both K7 runs are its checks; the trial's `dist/` kept its nine unhashed files.
- **Bundle:** +0.03 MB raw (2.77 MB), still under `maximumError` 5 MB.
- **Slice 1's soak is not confirmed** (P1). A fix to slice 1 would mean rebasing this branch and re-running K1–K3 and K7 (D15 item 1).

### Open questions for the engineer

- **Q1 — The frozen list (Gap 1).** Freeze at the §4 floors with cutoff `2026-12-01T00:00:00Z` (proposed), or wait for core 21.2.27 (2026-12-09) and CLI 21.2.32 (2026-12-11), neither of which touches this app?
- **Q2 — Overlays (Gap 4).** (a) Restore Angular 20's stacking with `OVERLAY_DEFAULT_CONFIG { usePopover: false }` and defer the top layer in §1.3 (proposed), or (b) adopt the top layer and rework the Places list?
- **Q3 — The rehearsal ban (Gap 7).** Lift it for commit 1 as Gap 7 describes (proposed), or leave slice 1's two findings recorded and unbuilt? And K7 twice, as proposed, or once at the final HEAD?
- **Q4 — `NODE_PATH` for the command (F2, F3).** Accept it (proposed)? The alternative is to let the command stop at NgRx and finish core's, Material's and google-maps's migrations with `ng update <pkg> --migrate-only --from 20 --to 21`, which the trial did not run.
- **Q5 — The builder migration's forced install (F9).** D3 v8 allows `ng update`'s own force once per hop. Accept a second for `--name use-application-builder`, proven the same three ways, given that a non-forced install writes the identical lock (proposed)? Or make the three `angular.json` edits and the package swap by hand with a non-forced install, which D17's wording ("runs `ng update @angular/cli --name use-application-builder`") does not allow as written?
- **Q6 — Dropping the control-flow commit (Gap 10).** `git reset --hard HEAD~1` on the slice branch, straight after the command and only when the commit's subject matches (proposed), or a revert commit?
- **Q7 — The host-listener fix (F7).** A two-line source change no schematic makes, placed before the update (D-a). Accept?
- **Q8 — The dev server.** The session restarted `bin/dev api ops sidekiq` once already (above). May it do so again after the real install and after the builder move?
- **Q9 — Slice 1 in production.** The codebase notes still lack slice 1's post-deploy checks, the fault list at the baseline window's close, and the soak (D15 items 2 and 3). What do they show? The answer is recorded as this slice starts.

### Answered at the plan gate, 2026-12-08

The engineer's answers, verbatim, then what each changes.

- **Q1.** "freeze at the §4 floors, cutoff 2026-12-01T00:00:00Z."
  → Gap 1's table is the frozen list.
- **Q2.** "(a). `OVERLAY_DEFAULT_CONFIG { usePopover: false }`, and "adopt the CDK top layer" joins §1.3's deferred list."
  → Commit 6 and B1 as written. §1.3 gains the item at write-back.
- **Q3.** "the ban lifts for commit 1 as Gap 7 describes, both changes. K7 runs twice."
  → Commit 1 and B2–B4 are built. The ban is lifted for that commit only (Trap 8).
- **Q4.** "`NODE_PATH` accepted, for that one command only."
  → Commit 4's command, and no other, sets it.
- **Q5.** "the second forced install is accepted for `--name use-application-builder` only. The design amendment records it as an exception to D3."
  → Commit 7 runs the migration. The amendment is in the write-back.
- **Q6.** "reset, not a revert commit."
  → *The `ng update` command*, with condition 1's guards.
- **Q7.** "accepted."
  → Commit 2.
- **Q8.** "yes, both times."
  → The session restarts `bin/dev api ops sidekiq` after commit 4's install and after commit 7.
- **Q9.** "not recorded yet. I'll give you the post-deploy checks and the soak separately; they gate this slice's deploy, not its start."
  → The slice starts. The codebase notes' fault list is not updated at the start, because there is nothing new to record; the handoff says whether the soak has been reported by then.

The four conditions, verbatim, then where each lands.

1. "Before `git reset --hard HEAD~1`: `git branch --show-current` is the slice branch, `git status --porcelain` is empty, and `git rev-parse HEAD~4` is commit 3. Any miss is a STOP. Save the dropped commit first with `git format-patch -1 HEAD` into the evidence folder."
   → *The `ng update` command*, "Then, before anything else".
2. "Commit 7: the plan carries the expected lock sha256 in full, and any other lock is a STOP, as at commit 4."
   → The approach table's row 7 and coverage row S7.
3. "Platform branch: cut `docs/dependency-upgrade-slice-2` from `main` only if `main` contains `9b8b56a`. Otherwise cut it from `9b8b56a` and record that base in the run record."
   → *Commit sequence*, platform repo. On 2026-12-08 only `docs/dependency-upgrade-slice-1` contains `9b8b56a`.
4. "Write-back: the codebase notes record the control-flow migration's result for slice 10: 162 files, 1102 lint findings, and the two files it errored on with their messages."
   → *Commit sequence*, platform repo; the messages are under F5.

### Plan change after approval, 2026-12-08

- **Unit 7a, the dev server's host-check flag.** After commit 7, `bin/dev` could not start ops: `ng serve --host 0.0.0.0 --disable-host-check --port 4300` exits 1 with `Error: Unknown argument: disable-host-check`, and foreman stops the API and Sidekiq with it. `npm start` fails the same way. The flag belongs to `@angular-devkit/build-angular`'s dev server, which on Angular 20 warned that it "will not be used" and then mapped it to Vite's `allowedHosts: true` (`src/builders/dev-server/builder.js:79–86`, 20.3.43). `@angular/build`'s dev server has `allowedHosts` and no `disableHostCheck`.
- **Why the plan missed it.** F9 is right about what the migration writes, but F9's trial never started a dev server after the builder move, so nothing ran the `start` script against `@angular/build`.
- **The engineer's decision, (b):** remove the flag and put nothing in its place, so the dev server uses Vite's default check (IP addresses, `localhost`, `*.localhost`). A grep of every repo, `Procfile.dev`, `.devcontainer/`, the Cypress configs, docs and skills found port 4300 under a named host only in insgt-api's CORS list (`config/initializers/cors.rb:25–26`: `arboghast.local`, `morrigan.local`). The engineer answered that they need not reach the dev server; the codebase notes record them under *Found, not fixed (slice 2)*.
- **`Procfile.dev`** is gitignored and hand-maintained (`docs/local-development.md:101`); no tracked file generates it. Its edit is made and reported, and is in no commit.

### Unverified

- The Places suggestion list hidden under a top-layer dialog: reasoned from CDK's source and the platform rule, not run (F15).
- ng-select's release notes from 21.2.0 to 21.8.2 (Gap 1).
- Angular's and the CLI's patch-release notes between 21.0.0 and 21.2.25 / 21.2.30 were not read; angular.dev/update-guide does not render to a fetch (§3.4).
- Cypress, K7 and `error-report` on Angular 21: not run in the trial. They run on the real tree.
- Whether angular-fontawesome 4.0.0 still rethrows on a missing icon: the review re-checks (Trap 9).
- Whether the planted pair fails lint on Angular 21: `prefer-control-flow` on made it exit 1 over all 1,187 files, so lint examines them; the pair itself runs at verification.

### Next phase

This plan and the prompt are committed on the platform branch (condition 3), the insgt-ops branch is cut from `main` `bf42c287`, the run record is opened, and the loop starts at commit 1. The next stop is the verification gate.
