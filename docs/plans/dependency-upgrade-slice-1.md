# Dependency upgrade — slice 1: Angular 20

**Repo:** `insgt-ops`. Platform repo for this plan, the review record, the design-document amendment, the codebase notes and the `CLAUDE.md:29` cell.
**Contract:** `docs/architecture/dependency-upgrade.md` v7 — §1.3, §2, §3.1–§3.4, §4 D1–D5, D8, D15, D16, D19–D22, §6.0, §6.1 row 1, §6.2, §7.1 OD1 and OD12, §7.5; and `dependency-upgrade-codebase-notes.md`. Prompt: `docs/plans/dependency-upgrade-slice-1-prompt.md`.
**Skill:** `slice-implementation`. Also `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.
**Status:** Approved at the plan gate, 2026-12-07 (sha256 `b3e7b4be…6c72b`), and committed as approved. The engineer's answers, and the plan changes they make, are under *Answered at the plan gate*. The `ng update` command and its lock check are under *The `ng update` command, as it will be run*. At the verification gate, the same day, the engineer added commits 10 and 11, under *Answered at the verification gate*.
**Survey date:** 2026-12-07, against insgt-ops `main` `a0aee685` (tree clean before and after the survey; `package-lock.json` sha256 `12cbdc1b847d75f0…`) and the platform repo on `main` `ff1380f`, clean.
**Slice character:** *Visible or computed values* (the prompt's selection). Every screen renders through the upgraded framework; no foundation in the skill's first row changes. Gates: after plan and after verification. No plan review (not a foundation slice; the design document behind it was reviewed in its Phase 4 pass).

Facts carry their source. ASSUMPTION, ESTIMATE and UNVERIFIED are labelled. Evidence is under `/tmp/slice-dependency-upgrade-slice-1/evidence/` (`E/` below). The trials ran on rsync copies in the session scratchpad, never in the repo, and their logs are copied to `E/trial/`. `/tmp` does not survive a container rebuild, so every number the plan rests on is also written here.

## Scope (the prompt's eight items)

1. K7 (OD16, §7.5) first: `--from <commit>` in `scripts/rehearse-update.mjs` and the reverse case, both proven on Angular 19 before any `ng update`.
2. D1, D22: `ng update` core and CLI from 20.3.35 / 20.3.43, Material from 20.2.14 (`cdk`, `google-maps`, `material-moment-adapter` with it), with exact versions.
3. D2: TypeScript from 5.9.3, within `~5.9.3`.
4. D3 column 1 (NgRx 20.1.0, ng-select 20.7.0, angular-fontawesome 3.0.0, ng2-file-upload 9.0.0, angularx-qrcode 20.0.0, angular-eslint 20.7.0); D8, `@fortawesome/fontawesome-svg-core` 7.3.1.
5. `overrides`: D4's `ng2-file-upload` entry deleted; D5's `vite` entry removed or rewritten; D21's `vitest` entry added.
6. §1.3: `@angular-eslint/prefer-inject` `"off"`, with a comment citing §1.3.
7. §3.4 "→ 20" rows and K5.
8. Write-back: `insgt-ops/CLAUDE.md`'s Architecture line and Trap 8; `DEPLOY.md`'s "older `browser` builder" sentence; platform `CLAUDE.md:29`; a draft of the `insgt-ops-angular-developer` changes, shown and not written.

## Out of scope — do not touch

As the prompt lists: Angular 21/22, TypeScript 6, zone.js, ESLint 10, flat config, Cypress, the Vitest version, Tailwind, `@types/node`, `ng2-charts`, the builder package move; slice 0's lint baseline, budget and CommonJS warnings; control flow, standalone, signals, OnPush, the `inject()` migration; slice 0's handler, rehearsal script and specs outside OD16's commits; a `--force`/`--legacy-peer-deps` install (but see Q1), a regenerated lock, the `@types/node` override, any other `overrides` entry; hash routing, `ngsw-config.json`, the deploy scripts, the platform `CLAUDE.md` beyond its cell, any skill file.

---

## Phase 0 — survey

### Prerequisites — checked

| # | Prerequisite | Evidence | Result |
| :-- | :-- | :-- | :-- |
| P1 | Slice 0 merged and deployed; `main` at `a0aee685` | `git log --oneline -1` → `a0aee685 chore: bump version`; codebase notes, *The baseline window* | holds |
| P2 | Tree clean, lock included | `git status --porcelain` → empty, before and after `npm ci` | holds |
| P3 | `npm ci` first | `E/00-npm-ci.log`: exit 0, "added 1270 packages"; `git status --short package-lock.json` → empty | holds |
| P4 | Slice 0's results reproduced | below | **holds, except one count** |

P4, each run at `a0aee685` with the tree clean:

| Check | Recorded by slice 0 | Reproduced 2026-12-07 | Evidence |
| :-- | :-- | :-- | :-- |
| Lint | exit 0, 0 findings, 941 `.ts`, 242 `.html` | exit 0, "All files pass linting.", **945 `.ts`**, 242 `.html` | `E/01-lint*.log` |
| Unit | 44 files, 654 tests | 44 files, 654 tests, exit 0 | `E/02-unit.log` |
| Build | exit 0, 2.69 MB initial, 10 warnings | exit 0, 2.69 MB (581.90 kB transfer), 10 `▲ [WARNING]` (3 budget, 7 not-ESM) | `E/03-build.log` |
| Cypress | exit 0, 67 specs, 496 tests | exit 0, 67 specs, 496/496, 18:27 | `E/05-cypress.log` |
| K2 | `npm ls`, `npm ci` on a copy exit 0, lock byte-identical | the same; also `npm ls --all` exit 0 (see F4) | `E/trial/` |
| K3 | four control files, no `dist/browser/`, no inline script | the same; one inline handler, `onload="this.media='all'"`; unhashed `find` lists the 4 `CONTROL` + 5 `UNHASHED` files | `E/04-k3.log` |

**The lint count.** Lint examines every `.ts` under `src`, as the notes say, but there are 945 of them at `a0aee685`, not 941. `git ls-tree -r --name-only <commit> src | grep -c '\.ts$'` gives 941 at `9e98c73e`, `60bd2db0` and `4360ee66`, and 945 from `77545e48` on. That commit added `error-reporter.ts`, `honeybadger-error-handler.ts`, `honeybadger-report.ts` and `honeybadger-report.spec.ts`. The notes took the count after the lock repair and before those files, and the table heading attributes it to `3422d9a8`. The prompt makes a different result a STOP. The explanation is complete and changes nothing else, so the plan carries it to the gate as **Q3** and does not proceed past the gate on it unanswered.

### Fresh facts the plan rests on

Each from a run on an rsync copy of `a0aee685` (`E/trial/`) unless a page is named.

- **F1 — `ng update` installs with `--force` whenever npm is 7 or later.** `@angular/cli` 20.3.43, `src/commands/update/cli.js:810–826`, `packageManagerForce()`: "npm 7+ can fail due to it incorrectly resolving peer dependencies … The force option is set to workaround these errors." It also deletes `node_modules` first ("Cleaning node modules directory"). The install output is shown only when it fails: trial 2's failed log carries `npm warn using --force Recommended protections disabled.` and 222 `npm warn` lines.
- **F2 — OD1's question, answered: core and CLI alone "resolve", into an invalid tree.** Trial 1, `ng update @angular/core@20.3.35 @angular/cli@20.3.43`, exit 0. `npm ls --all` exit 1, 276 problem lines: `@angular/core@20.3.35 invalid: "^19.0.0" from` angular-fontawesome, ng-select, five NgRx packages and angularx-qrcode. It also nested `vitest@3.2.7` under `@angular/build`. D3 stands.
- **F3 — A non-forced in-place install cannot make the move at all.** Trial 4: the target manifest (every D3 library at its version) installed with plain `npm install --before=…` over the Angular 19 lock → `ERESOLVE could not resolve … Found: @angular-devkit/build-angular@19.2.22 … Conflicting peer dependency: typescript@5.9.3`. This is the failure F1's comment describes. Only a regenerated lock (out of scope) or a forced install gets across.
- **F4 — Plain `npm ls` does not see a peer conflict here; `npm ls --all` does.** On trial 1's invalid tree `npm ls` exited 0 with no `invalid` line. `npm ls --all` exited 1. At `a0aee685`, `npm ls --all` exits 0 (217 `UNMET OPTIONAL` lines, which are not problems). K2 runs `npm ls --all` from this slice on.
- **F5 — Every library on one command line resolves to a valid tree.** Trial 9, with D5 and D21 already applied (F7, F8), ran `ng update @angular/core@20.3.35 @angular/cli@20.3.43 @angular/material@20.2.14 @ngrx/store@20.1.0 @ng-select/ng-select@20.7.0 @fortawesome/angular-fontawesome@3.0.0 ng2-file-upload@9.0.0 angularx-qrcode@20.0.0 @angular-eslint/schematics@20.7.0`: exit 0, `npm ls --all` exit 0.
  - A non-forced `npm install --before=…` run straight after changes nothing: the lock is byte-identical.
  - `npm ci` on an rsync copy of the end state exits 0, and the lock is byte-identical afterwards.
  - The resolver moved TypeScript to `~5.9.3` itself (compiler-cli's peer), so D2 needs no command of its own.
- **F6 — Why the lines are joined.**
  - Material/CDK 19.2.19 import `afterRender`, which core 20 removed (renamed `afterEveryRender`): `No matching export … for import "afterRender"` from `cdk/fesm2022/overlay-module-*.mjs`, `material/fesm2022/form-field-*.mjs`, `snack-bar.mjs` (trial 7). So core without Material does not build.
  - A second `ng update` runs the local CLI 20.3.43 from `node_modules`, and its own clean-and-reinstall deletes files under it. angular-eslint's migration then failed with `Cannot find module '../package-manager/executor'`, and the reinstall dropped 75 nested lock entries (trial 8). On one command line the CLI runs from its temporary install, and angular-eslint's migration, with its own install task, completes (trial 9).
- **F7 — D5: vite 7.3.7 carries both fixes, so the entry is removed.** The registry's bulk advisory endpoint (`/-/npm/v1/security/advisories/bulk`) names the two advisories behind `2f320e0c`:
  - GHSA-4w7w-66w2-5vf9, "Vite Vulnerable to Path Traversal in Optimized Deps `.map` Handling", `<=6.4.1` and `>=7.0.0 <=7.3.1`;
  - GHSA-p9ff-h696-f583, "Vite Vulnerable to Arbitrary File Read via Vite Dev Server WebSocket", `>=6.0.0 <=6.4.1` and `>=7.0.0 <=7.3.1`.

  `@angular/build` 19.2.22 had shipped vite 6.4.1. 7.3.7 (published 2026-10-06) is outside both ranges, and `npm audit` on trial 6 flags no vite advisory against `@angular/build/node_modules/vite`. With the entry gone, `@vitejs/plugin-basic-ssl`'s peer (`^6.0.0 || ^7.0.0`) dedupes to 7.3.7 (trial 7).
- **F8 — D21: npm refuses `$vitest`; the literal `4.1.10` works, from scratch and against the lock.** With `"vitest": "$vitest"` the install fails `npm error Unable to resolve reference $vitest`: inside `ng update` with the lock present (trial 2), and from scratch (`E/trial/scratch-dollar.log`). With `"vitest": "4.1.10"`, a from-scratch `npm install --package-lock-only` exits 0 and `npm ls --all --package-lock-only` exits 0. `angular.json` at `a0aee685` has no test target (builders `application`, `dev-server`, `extract-i18n`, `lint`: `angular.json:18,92,103,109`); the plan re-checks this at HEAD.
- **F9 — D5 and D21 on one key interfere, so D5's change goes with the core command.** Trial 3 kept `"vite": "^6.4.3"` beside the new `vitest` entry. The `vitest` entry marks the root's vitest as inside `@angular/build`'s override scope, and the vite pin then reaches vitest's own vite 8.2.1: `vite@8.2.1 invalid: "^6.4.3" from node_modules/vitest`, `npm ls --all` exit 1. The forced install also put vite 6.4.6 under `@angular/build` 20, a major downgrade, which is what D5 warns against.
- **F10 — K4 for the entries that remain.** Removed on a copy of the end state:
  - `@types/node` → `ERESOLVE … While resolving: vitest@4.1.10 Found: @types/node@12.20.55` (`E/trial/k4-types-node.log`). Still needed, as Trap 8 says.
  - `@angular/build.vitest` → the resolve exits 0, but `npm ls --all` exits 1 with `vitest@4.1.10 deduped invalid: "^3.1.1" from node_modules/@angular/build` (`E/trial/k4-vitest-ls.out`).
  - D4's `ng2-file-upload` entry: removing it and running `npm install --before=…` changes no lock entry.
- **F11 — `moduleResolution: bundler` breaks one import, inside ng2-charts.** The CLI's `update-module-resolution` migration sets `bundler`. The build then fails `TS2307: Cannot find module 'chart.js/dist/types/utils'` at `node_modules/ng2-charts/lib/ng-charts.provider.d.ts:3`; chart.js 4.5.1's `exports` map has only `.`, `./auto` and `./helpers`. Nothing under `src` fails. Both ways out build with exit 0, 2.74 MB initial and 10 warnings (trial 8): `moduleResolution` back to `node`, or `bundler` with `"skipLibCheck": true`. ng2-charts is out of scope (slice 4, 11.0.0, which needs Angular 22). This is **Q2**.
- **F12 — Lint with angular-eslint 20.7.0** (trial 9, `node` resolution). With `prefer-inject` on: exit 1, **839 findings, all `@angular-eslint/prefer-inject`**, over 945 `.ts` and 242 `.html`. With it `"off"`: exit 0, "All files pass linting.", the same 1,187 files. No other rule fires: the template parse errors angular-eslint 20 stops suppressing (§6.2) do not occur.
- **F13 — Unit and build after the update** (trial 9): unit 44 files, 654 tests, exit 0. Build exit 0, **2.74 MB initial** (591.95 kB transfer), against 2.69 MB: +0.05 MB raw, +10 kB transfer. 10 warnings. K3 holds: four control files, no `dist/browser/`, no inline `<script>`, only `onload="this.media='all'"`, and the same nine unhashed files.
- **F14 — The schematics' own edits** (trial 9): `angular.json` gains eight `@schematics/angular:*` generation defaults ("maintain previous style guide behavior"); `tsconfig.json:11` `moduleResolution` → `bundler`; `src/app/core/services/app-update.service.ts:1–3` moves `DOCUMENT` from `@angular/common` to `@angular/core`, leaving a blank line; `package.json`, from angular-eslint's migration, gets `@typescript-eslint/parser` `^8.31.1` → `^8.33.1` and `eslint` `^9.25.1` → `^9.28.0`. Those are floors only: 8.68.0 and 9.39.3 are installed and do not move. Nothing else under `src`.
- **F15 — Font Awesome core.** `npm install @fortawesome/fontawesome-svg-core@7.3.1 --before=…` (non-forced) leaves one core: `npm ls` prints only 7.3.1, and the lock loses five nested entries (angular-fontawesome's own core and common-types, and three nested common-types). Gap 7's registry half: `npm.fontawesome.com` serves `time`, and `--before=2026-07-01` refuses 7.3.1 (published 2026-07-15) with `ETARGET`.
- **F16 — K8 on the trial's end state.** The 522 lock entries added or changed against `a0aee685` (434 names, 3 from `npm.fontawesome.com`) were all published before 2026-11-30T00:00Z; the newest is `baseline-browser-mapping` 2.11.41, 2026-11-29T21:40Z (`E/trial/trial-09-k8.txt`).
- **F17 — `/ngsw/state` does not change.** The function that writes the debug text in `ngsw-worker.js` is identical, all 20 lines, between `@angular/service-worker` 19.2.19 and 20.3.35 (`diff` of the extracted function). The rehearsal's parser needs no commit.
- **F18 — No migration adds `provideBrowserGlobalErrorListeners()`**: 0 hits under `src` after trial 9. The 20.x migrations that run are listed under *K5*.
- **F19 — Registry versions** (`npm view <pkg> time versions`, 2026-12-07 13:30 UTC, versions in the D22 range, published, cutoff 2026-11-30T00:00Z):
  - `@angular/*` framework: 20.3.36 (2026-12-02 16:08) is newer than 20.3.35 and too young. Its changelog entry is one `@angular/upgrade` fix, "capture downgraded component template contents during compile", with no security note. `@angular/upgrade` has 0 hits under `src`.
  - `ng2-file-upload`: 9.0.1 appears in `time` but is unpublished (absent from `versions`), so 9.0.0.
  - Every other package's newest admitted release is its §4 version.

### What the survey changes

1. **The contract's "no `--force`" cannot be met with `ng update`** (F1, F3). **Q1.**
2. **One `ng update` command, not three.** The sketch's commits 2–4 become one (F5, F6).
3. **D5 moves into that command's commit** (F9), and D4 stays a commit of its own (F10).
4. **K2 uses `npm ls --all`** (F4).
5. **D21's entry is the literal `4.1.10`** (F8), as D21 provides.
6. **`moduleResolution`** needs a decision (F11). **Q2.**
7. **The lint baseline is 945 `.ts` files** (P4). **Q3.**
8. **No `/ngsw/state` parser commit** (F17). The reverse case fits in OD16's first commit (Gap 9).

---

## Phase 1 — plan

### Gaps pinned

**Gap 1 — the trial (OD1, §6.2).** D3 stands (F2). The trial found the command line that resolves: one `ng update` with every package that moves (F5). Not core+CLI, then Material, then NgRx, as the sketch has it, because:
- core alone leaves an invalid tree (F2);
- core without Material does not build (F6);
- a second `ng update` from the local CLI fails mid-migration and rewrites unrelated lock entries (F6).

The Font Awesome core and D4 follow as plain non-forced `npm install`s (F10, F15). Every trial ran on an rsync copy with the frozen versions and the same `--before`.

**Gap 2 — D5's advisories.** GHSA-4w7w-66w2-5vf9 and GHSA-p9ff-h696-f583; vite 7.3.7 carries both fixes (F7). The entry is removed, not rewritten.

**Gap 3 — release notes against this repo's call sites.** Read through official changelogs and release pages on 2026-12-07; quotes and URLs are in the session record. The material points:

| Package | What the notes say | Here |
| :-- | :-- | :-- |
| Angular 20.0.0 (`angular/angular` CHANGELOG, release page) | Breaking: AsyncPipe reports to `ErrorHandler`; `in`/`void` are operators; parentheses respected (`(foo?.bar).baz` throws if `foo` is nullish); TS < 5.8 dropped; `afterRender` → `afterEveryRender`; `InjectFlags`, `TestBed.get` removed; listener errors rethrown in tests; `ApplicationRef.tick` rethrows; `ng-reflect-*` no longer produced. Deprecated: `ngIf`/`ngFor`/`ngSwitch`, `platform-browser-dynamic`, HammerJS. 20.2.0 deprecates `@angular/animations` and `Router.getCurrentNavigation`. 20.3.0: server `BootstrapContext`. 20.3.17: ICU attributes. | 390 `\| async` (errors now reach Honeybadger, D15 item 3(c)); `(x?.y).z` in templates: 0 (`grep -rn -E '\([^()]*\?\.[^()]*\)\.[A-Za-z_]' src --include=*.html`, empty); `ng-reflect` in `src`/`cypress`: 0; `appRef.tick`: 0 (two comments in `app-update.service.ts:103,145`); `@angular/upgrade`: 0; no SSR, no i18n ICU. The build is the check for `in`/`void`, `afterRender`, `InjectFlags`. |
| CLI 20.0.0 / 20.1–20.3 | Node ≥ 20.19 / not 22.0–22.10; TS ≥ 5.8; `NodePackageLinkTask` removed; 20.3.0 SSR `BootstrapContext`. No entry on output layout, `index.html` or `ngsw.json`. | Node 22.23.5; no SSR. |
| Material/CDK 20.0.0 | Removed `MAT_DIALOG_SCROLL_STRATEGY_PROVIDER*`, checkbox/slide-toggle validators, `matSelectAnimations.transformPanelWrap`, `componentFactoryResolver` on dialog configs, `PortalInjector` and friends; `SelectionModel` methods return boolean; `[attr.tabindex]` on Material buttons. 20.1–20.2: no breaking section. 20.2.10–14: fixes, none security. | The build compiles (any removed symbol would fail it). `[attr.tabindex]` at `listing-photo-list.component.html:54,61` is on `<input>`, not a button. |
| ng-select 15–20.7 (release pages; the CHANGELOG 404s) | 15.0.0 "Minimum required Angular version is 20"; 16–20.0.0 version bumps only; 20.x signal inputs (`items`); **`fixedPlaceholder` default → `true`** (15.1.1, 20.1.3). | One template, `features/photos/components/tag-photo/tag-photo-dialog.html`; `fixedPlaceholder` set nowhere (`grep -rn fixedPlaceholder src` → empty); no `NgSelectComponent` reference in code. The placeholder may now show beside a selection: K6 watch item. |
| angular-fontawesome 2.0, 2.0.1, 3.0.0 (CHANGELOG, `docs/upgrading/1.0.0-2.0.0.md`) | 2.0: signal inputs, OnPush, `render()` deprecated, programmatic API via `setInput`. 3.0: "should be backwards compatible with 2.x"; depends on core `^7.0.0`. | 829 `<fa-icon>` in 168 files, 26 `<fa-duotone-icon>`; `FaIconComponent` imported only as a template import (`video-thumbnail-upload.ts:28`, `video-upload.component.ts:30`); no `.render()` or `setInput` on it. |
| Font Awesome 7 core (docs.fontawesome.com/upgrade/whats-changed) | **Icons are fixed width by default** ("the equivalent of applying the now deprecated `fa-fw` class"); icons decorative (hidden from screen readers) by default; duotone colour and opacity through CSS custom properties; renamed icons aliased. No JS API change found on the pages read (UNVERIFIED beyond them). | `icon()` and `IconDefinition` at `scheduler/map/scheduler-map.pipe.ts:4` (map markers); `IconProp` at `fab-button.component.ts:5`, `notice.component.ts:6`. Icons app-wide are a K6 watch item; the map is already one. |
| ng2-file-upload 9.0.0 | "Added angular 20 support"; nothing else. | 21 importers; Cypress B16–B17 cover the live upload. |
| angularx-qrcode 20.0.0 | "angular 20 support"; nothing else (the compare view not read). | 14 files; no Cypress spec: K6 watch item. |
| NgRx 20 | `getInitialState` type-safe; `act` removed (design §3.4). The one migration that runs, `@ngrx/operators` `tapResponse`, changes nothing. | Compiles; 0 `act(`. |
| angular-eslint 20 | `prefer-inject` recommended (F12); its migration raises two floors (F14). | §1.3. |

Gap 3's last bullet asks for the releases between §4's version and the one taken. §4's version is the one taken for every package (F19), so there are none.

**Gap 4 — D21.** `$vitest` refused both ways; the literal `"vitest": "4.1.10"` resolves from scratch and against the lock with `npm ls --all` clean (F8). D21's `angular.json` check runs again at HEAD (row A2).

**Gap 5 — why the CLI lists 20.3.9.** `_usageMessage` in `@angular/cli` 19.2.22, `src/commands/update/schematic/index.js:352–354`, picks the next major's newest version with `.sort((a, b) => (a > b ? -1 : 1))`, a string comparison, so `"20.3.9"` sorts above `"20.3.35"`. It affects the listing only: a bare `@angular/core@20` on the command line resolves through `semver.maxSatisfying` (`:450`) to 20.3.36 (trial 5). The command names `@angular/core@20.3.35` and every other version exactly.

**Gap 6 — the frozen list (D22).** Frozen at this gate, with the cutoff below:

| Package(s) | Version | Written as | Published |
| :-- | :-- | :-- | :-- |
| 11 `@angular/*` framework packages | 20.3.35 | `^20.3.35` (by `ng update`) | 2026-11-02 |
| `@angular/cli`, `@angular-devkit/build-angular` (→ `@angular/build` 20.3.43) | 20.3.43 | `^20.3.43` | 2026-11-12 |
| `@angular/{material,cdk,google-maps,material-moment-adapter}` | 20.2.14 | `^20.2.14` | 2025-11-19 |
| `typescript` | 5.9.3 | `~5.9.3` | 2025-09-30 |
| six `@ngrx/*` | 20.1.0 | `20.1.0` exact | 2025-10-22 |
| `@ng-select/ng-select` | 20.7.0 | `^20.7.0` | 2025-11-03 |
| `@fortawesome/angular-fontawesome` | 3.0.0 | `^3.0.0` | 2025-08-03 |
| `@fortawesome/fontawesome-svg-core` | 7.3.1 | `^7.3.1` | 2026-07-15 |
| `ng2-file-upload` | 9.0.0 | `^9.0.0` | 2025-09-04 |
| `angularx-qrcode` | 20.0.0 | `20.0.0` exact | 2025-06-04 |
| five `@angular-eslint/*` | 20.7.0 | `^20.7.0` | 2025-11-22 |
| `vitest` (unchanged; the override's literal) | 4.1.10 | `^4.0.8` / `"4.1.10"` | — |

20.3.36 is not taken. It is too young until 2026-12-09 16:08 UTC, and it carries only an `@angular/upgrade` fix this app does not use (F19). Waiting for it buys nothing, and no override is asked for.

**Gap 7 — K8 enforcement.**
- `ng update` itself ignores `npm_config_before`: a bare `@angular/core@20` resolves to 20.3.36.
- The npm install it runs honours it: `ETARGET … No matching version found for @angular/language-service@^20.3.36 with a date before 11/30/2026` (trial 5).
- So both protections apply. The exact versions keep the CLI inside K8, and `npm_config_before` keeps every transitive entry inside it.
- `npm.fontawesome.com` serves `time` and honours `--before` (F15).
- Every install in this slice runs with `npm_config_before=2026-11-30T00:00:00Z` / `--before=2026-11-30T00:00:00Z`. A fixed cutoff makes the real install resolve exactly as the trial did (D22). Any install from 2026-12-07 00:00 UTC on is at least seven days past it.
- The dated list of every entry the slice adds or changes is rerun on the real lock (row A7) and must match F16's shape: no entry after the cutoff.

**Gap 8 — `provideBrowserGlobalErrorListeners()`.** The update does not add it (F18), so no `window` error is reported twice. Adopting it would replace slice 0's two listeners. It calls `preventDefault()`, which changes the console output slice 0 keeps (§6.3). It would also send `window` errors through `ErrorHandler` and `noticeFor`, rather than `reportErrorEvent` and `noticeForErrorEvent`, so a window error could change shape mid-soak against the baseline (D15 item 3). Proposed: not adopted in this upgrade, recorded as a deferred choice. **Q4**, as the prompt requires.

**Gap 9 — K7.**
- *How `--from` builds A.* `git archive <commit>` into `<work>/from-<sha>/` (outside the repo, refused like `--work` if it resolves inside), the repo's `.npmrc` copied in (gitignored, so absent from the archive, and needed for `npm.fontawesome.com`), `npm ci`, `npm run build:prod`, `dist/` copied to `<work>/a`. No worktree, so no `.git/worktrees` entry. An unknown commit fails before anything is built. `--patch` is never applied to a `--from` build, because A stands for production. Build B stays the tree with the one `<meta>` line, so the tree must still be clean (`requireCleanTree`).
- *The parser.* No change (F17), so OD16's second commit is not used.
- *The reverse case.* A third test in `service-worker-update.cy.ts`. It opens a fresh origin on build **b** (the slice, with its marker) and waits for the worker to settle. Then it sends the one mapping request, serves **a**, and expects, at the app's own check, a `reloading` entry with `trigger: 'idle'` and `fromHash ≠ toHash`, then B's marker gone and no `console.error`. The open-tab trigger is chosen over a reload because it runs the slice's own `AppUpdateService` check and interval under Angular 20, which neither forward case exercises: in both, the tab that updates runs A's code. `openOnBuildA` becomes `openOnBuild(build)`; the existing two tests keep their assertions.
- *Does it fit OD16's two commits?* Yes, in the first, with `--from`. It changes only `scripts/` and `cypress/rehearsal/`.
- *Proof on Angular 19, before any `ng update`.* At that commit, `node scripts/rehearse-update.mjs --from a0aee685`: reload, open-tab and reverse cases green (slice 0's results reproduced, A from production's commit). Then the red runs: `--alias b=a` (forward cases red) and `--alias a=b` (reverse red). `git status --porcelain` stays empty after each run.

### Decisions beyond the gaps

- **D-a — K2 is `npm ls --all`** (F4), exit 0 and no `invalid` or `missing` line; plain `npm ls` is also run, as the prompt's Acceptance names it.
- **D-b — A companion is an edit the command needs before it runs.** D5's removal and D21's entry precede the `ng update` and share its commit. An edit the result needs afterwards (`moduleResolution` per Q2, `prefer-inject`) is a commit of its own, so the `ng update` commit holds the schematics' output untouched (Trap 1). The cost: the `ng update` commit does not build on its own (F11). Its message says so, and bisect skips it.
- **D-c — Schematic edits kept as written**, including the blank line `document-core` leaves at `app-update.service.ts:3` and the eight `angular.json` generation defaults (F14).
- **D-d — `prefer-inject`'s comment** cites §1.3 and the inject migration (`ng generate @angular/core:inject`) as the follow-up. With the rule on, the count is 839 (F12); the real run re-reports it at HEAD.
- **D-e — Watch items for K6 and D15 item 2:**
  - icons app-wide: G1 restores Font Awesome 6's natural width, so they should match Angular 19. The `[fixedWidth]` icons (`menu-button.component.html:7`, `new-headshot.dialog.html`) and the `<fa-stack>` icons (`order-status.component.html`) stay as they were;
  - map markers (`scheduler-map.pipe.ts`, `icon()`);
  - QR codes (order summary, scheduler order, disclosure-gallery QR dialog, virtual-tour config);
  - the tag-photo dialog's ng-select (`fixedPlaceholder`, restored by G2);
  - file upload;
  - one Material dialog and the date picker (Cypress covers both).
- **D-f — The dev server for Cypress.** `bin/dev api ops` (pid 4006) is the engineer's, started before this session on Angular 19's `node_modules`. After the install it must be restarted before K1's Cypress run. **Q5.**

### Approach, one unit of work per commit

| # | Unit | Approach |
| :-- | :-- | :-- |
| 1 | `--from` + reverse case | Script and spec edits as Gap 9; proven at that commit on Angular 19. |
| 2 | Angular 20 | Edit `overrides` (D5 out, D21 in), then the one `ng update` (F5), as written under *The `ng update` command, as it will be run*. Compare the lock with trial 9's, then `git status`. |
| 3 | `moduleResolution` | Q2: keep `bundler`, and map `chart.js/dist/types/utils` to `node_modules/chart.js/dist/types/utils.d.ts` in `tsconfig.json`'s `paths`, with a comment naming ng2-charts 6 and slice 4. On trial 9's copy, lint, unit and build passed with it (`trial-10-paths-*.log`). The trial had no comment, so the build at this commit is the first proof that the comment parses. |
| 4 | `prefer-inject` | One rule line and its comment in `.eslintrc.json`. |
| 5 | Font Awesome core | `npm install @fortawesome/fontawesome-svg-core@7.3.1 --before=…`. |
| 6 | Font Awesome width (G1) | `:root { --fa-width: auto; }` in `src/styles.css`, with a comment, reported before it is committed. |
| 7 | ng-select placeholder (G2) | Red: an assertion in `cypress/e2e/orders/tag-photo.cy.ts` that `.ng-placeholder` is absent once a tag is chosen. Green: `[fixedPlaceholder]="false"` in `tag-photo-dialog.html`. |
| 8 | D4 | Delete the `ng2-file-upload` entry; `npm install --before=…`. |
| 9 | Docs | `CLAUDE.md` Architecture line, Trap 8, its review-trigger comment; `DEPLOY.md:35`. |
| 10 | Teams panel icon | Define the `faPen` its template binds; the two Cypress specs that drive the panel are red before and green after. |
| 11 | google-maps | `npm install @angular/google-maps@20.2.14 --before=…`, non-forced; one lock entry changes. |

After each of commits 2–8, run `git status --short package-lock.json`, `npm ls --all`, lint and unit, and the build from commit 3 on. `bin/dev api ops` is restarted after commit 2's install (Q5). Before commit 7, the tag-photo spec runs against the restarted dev server. Cypress, K3, K7 and K8 run at the end, on the final HEAD.

### Spec plan — boundary cases by name

There is no state-layer change, so no Vitest spec is added. The one spec change is the rehearsal (Cypress, not in `test:e2e`).

- **B1** — forward reload with A built from `--from a0aee685`: green on Angular 19 (commit 1) and at HEAD.
- **B2** — forward open-tab, likewise.
- **B3** — reverse: a tab on the slice's build updates to production's at its own check (`trigger: 'idle'`).
- **B4** — the reverse swap left out (`--alias a=b`) goes red: the spec's deliberate break.
- **B5** — the forward swap left out (`--alias b=a`) still goes red (slice 0's break, re-run).
- **B6** — `--from` an unknown commit: exit 2 with a message before any build.
- **B7** — a `--from` run leaves `git status --porcelain` empty and lint's file count unchanged (A is built outside the repo).

### Coverage table

The prompt has 8 Scope items and 8 Acceptance lines, the spec plan names 7 boundary cases, and the engineer added two items at the plan gate (G1, G2): 25 items, each with a row. S8, A3 and A4 are split by sub-item, and B1–B7 share three rows by proof, so the table has 30 rows.

| Row | Requirement | Proof type | Proof |
| :-- | :-- | :-- | :-- |
| S1 | `--from` and the reverse case, proven on 19 first | spec | `cypress/rehearsal/service-worker-update.cy.ts` "…back to the production build…" (new) and the two existing tests, run via `--from a0aee685` at commit 1; B4/B5 red |
| S2 | `ng update` core, CLI, Material at the frozen versions | check | the lock's sha256 after the command equals trial 9's (*The `ng update` command*); google-maps by commit 11's install, not the command (*Answered at the verification gate*); `npm ls @angular/core @angular/cli @angular/material @angular/cdk @angular/google-maps @angular/material-moment-adapter` (rule: the build and K2 are checks) |
| S3 | TypeScript 5.9.3 in `~5.9.3` | check | `npm ls typescript`; `package.json` `"~5.9.3"` |
| S4 | D3 column 1, D8 | check | `npm ls` of the 6 NgRx, ng-select, both Font Awesome packages, ng2-file-upload, angularx-qrcode, 5 angular-eslint |
| S5 | `overrides` as D4/D5/D21 | check | `node -p` of `overrides` → `{"@types/node":"^12.11.1","@angular/build":{"vitest":"4.1.10"}}`; K4 (A5) |
| S6 | `prefer-inject` off, commented | check | `.eslintrc.json` diff; lint (A3a) |
| S7 | §3.4 → 20 and K5 | document | the K5 table below, re-verified at HEAD with its greps (rule: K5 is the plan's reconciliation) |
| S8a | `CLAUDE.md` Architecture line, Trap 8 | document | commit 7 |
| S8b | `DEPLOY.md:35` | document | commit 7 |
| S8c | platform `CLAUDE.md:29` | document | platform commit |
| S8d | skill draft | engineer | shown at the handoff, not written (prompt: "not written without approval") |
| A1 | `npm ls` of the twelve names prints the frozen versions; one Font Awesome core | check | the prompt's command, output pasted |
| A2 | K2 | check | `npm ls --all` exit 0; `npm ci` on an rsync copy exit 0, lock byte-identical; `angular.json` builders listed (D21) |
| A3a | lint = baseline, planted violations fail, count with rule on | check | `npm run lint` exit 0, 0 findings, 945 `.ts` / 242 `.html`; planted pair exit 1 on a copy; rule-on count |
| A3b | unit ≥ 654 | check | `npm run test` |
| A3c | build exit 0 | check | `npm run build:prod` |
| A3d | Cypress ≥ 67/496 | check | `xvfb-run -a npm run test:e2e` against a restarted `bin/dev` (Q5) |
| A4a | four control files, no `dist/browser/` | check | `ls dist` |
| A4b | no inline script; only the pinned handler | check | K3's two greps |
| A4c | unhashed `find` lists only `CONTROL`/`UNHASHED` | check | `DEPLOY.md`'s `find` |
| A4d | initial vs 2.69 MB | check | build log (expected about 2.74 MB, F13) |
| A5 | K4 for remaining entries; K5's table | check | removal of each remaining entry on a copy, failure pasted (F10's method); the K5 table |
| A6 | K7 from `--from a0aee685`, three cases; `error-report` 8/8 at HEAD | check | rehearsal outputs |
| A7 | K8 dated list | check | `k8-dates.mjs` on the real lock: no entry after 2026-11-30T00:00Z |
| A8 | K6 smoke on the dev build | engineer | surface list and URL at the handoff (prompt: the engineer's) |
| B1–B3 | as named | spec | the rehearsal spec, run with `--from a0aee685` |
| B4–B5 | deliberate breaks | spec | the same spec with `--alias`, red output pasted |
| B6–B7 | `--from` failure mode and containment | check | the script's exit 2; `git status --porcelain` and the lint file count after a run |
| G1 | Font Awesome 7 icons keep 6.x's natural width; `[fixedWidth]` and stacked icons keep theirs | check | the built `styles-*.css` carries `--fa-width:auto` on `:root`. The installed core's `styles.css` still sizes `.svg-inline--fa` by `var(--fa-width, 1.25em)` and sets `--fa-width: 1.25em` on `.fa-fw`, and the stack sizes set their own. The rule: the build is a check. How the icons look is A8 (K6). |
| G2 | The tag-photo select renders no placeholder once a tag is chosen, as on ng-select 14 | spec | `cypress/e2e/orders/tag-photo.cy.ts` "should open tag photo dialog and manage tags", one assertion added: no `.ng-placeholder` in the select after the tag is added. Red before the attribute, and red again with it removed. |

### K5 — the v20 guide steps, reconciled

Sources: (1) the design's §3.4 paraphrase of the guide (the guide does not render to a fetch); (2) the migrations that run, read from `migrations.json` / `migration-collection.json` at 20.3.35 / 20.3.43 / 20.2.14 on the trial copy; (3) the 20.0.0 breaking-changes and deprecations sections (Gap 3).

| Step | Mark | Evidence |
| :-- | :-- | :-- |
| TypeScript ≥ 5.8 | done by schematic | the resolver set `~5.9.3` (F5) |
| `moduleResolution: bundler` | done by schematic; kept, with a `paths` entry for ng2-charts' deep import (Q2) | F11; commit 3 |
| Parentheses respected; `in`/`void` | not applicable | grep empty; the build compiles |
| AsyncPipe errors → `ErrorHandler` | not applicable as code; a soak watch item | 390 `\| async`; slice 0's handler reports them |
| `ngIf`/`ngFor`/`ngSwitch` deprecated | not applicable here | slice 10 (D18) |
| `provideBrowserGlobalErrorListeners()` | not applied (Q4) | F18 |
| `DOCUMENT` from `@angular/core` | done by schematic | `app-update.service.ts:1` |
| `InjectFlags`, `TestBed.get` | done by schematic (no changes) | migration log |
| Server `BootstrapContext`, `provideServerRendering` | not applicable | no SSR; migrations made no change |
| Previous style-guide generation defaults | done by schematic | `angular.json` (F14) |
| Karma default config removal | not applicable | no karma file |
| `afterRender` → `afterEveryRender` | not applicable in `src` | 0 hits; Material 20 carries its own |
| `ng-reflect-*` not produced | not applicable | 0 uses in `src`, `cypress` |
| `ApplicationRef.tick` rethrows; listener errors rethrown in tests | not applicable | 0 calls; the unit suite passes |
| `platform-browser-dynamic` deprecated | not applied | deprecation only; `main.ts:11` keeps `platformBrowserDynamic()`; 22.3.0 still publishes the package |
| `@angular/animations`, `Router.getCurrentNavigation` deprecated (20.2) | not applied | deprecations; optional `router-current-navigation` migration not run |
| Optional `control-flow-migration`, `use-application-builder` | not run | slice 10 (D18); slice 2 (D17) |
| Material/CDK `migration-v20` | done by schematic (no changes) | migration log |

### Commit sequence

insgt-ops, branch `chore/dependency-upgrade-slice-1` from `main` `a0aee685`:

1. `build: rehearse updates from production's commit` — `--from`, the reverse case (S1, B1–B7).
2. `build: upgrade angular to 20` — D5 out and D21 in under `@angular/build`, then the one `ng update` (S2–S4 except the core, S5 in part). The body says the commit does not build alone and why (F11).
3. `build: map ng2-charts' deep chart.js import under bundler resolution` (Q2).
4. `build: turn off prefer-inject until the inject migration` (S6).
5. `build: upgrade the font awesome core to 7` (D8).
6. `fix: keep font awesome icons at their natural width` (G1).
7. `fix: keep the tag select's placeholder out once a tag is chosen` (G2).
8. `build: drop the ng2-file-upload override` (D4).
9. `docs: record angular 20 in the repo instructions` (S8a, S8b).
10. `fix: define the pen icon the teams panel's edit toggle shows` (A3d; added at the verification gate).
11. `build: move google maps to 20` (S2; added at the verification gate).

Platform repo, branch `docs/dependency-upgrade-slice-1` from `main` `ff1380f`:
- this plan, then the gate's answers folded into it;
- the codebase notes' baseline-window faults as of 2026-12-07 (Q6, OD17(e));
- `docs: record insgt-ops on angular 20` (S8c);
- the design amendment (v8), with the codebase notes;
- the review record.

### Post-deploy verification

D15 items 2 and 4, expectations reasoned now:

1. **Which build a tab runs.** In DevTools on `https://ops.insightphotos.net`, `document.querySelector('[ng-version]').getAttribute('ng-version')` → `"20.3.35"` (was `"19.2.19"`). Production `index.html` names the slice's `main-*.js`.
2. **The update reached the tab.** `localStorage['insgt-ops.app-update.log']`'s last entry: `reloading`, `fromHash ≠ toHash`, `toHash` equal to `/ngsw/state`'s "Latest manifest hash".
3. **`ngsw.json` is `no-cache`**, as slice 0's check 1.
4. **Watch items exercised on purpose** (D15 item 4): icons on a menu button and the headshot dialog; map markers on `/#/map`; a QR code dialog; the tag-photo dialog's ng-select; one upload. Expected: each renders, icons at the widths they had on 19 (G1), and no console error.
5. **Honeybadger:** no fault outside the baseline window's list. AsyncPipe errors may appear newly (D15 item 3(c)); post-deploy check 5 (a notice from app code, frames `chunk-….js`) may fire for the first time.

### Risks

- **Font Awesome 7 widens icons app-wide** (fixed width by default; 829 `fa-icon`). G1 undoes it with one custom property. Anything else in Font Awesome 7 that changes how an icon looks is visual, and only K6 and staff will catch it.
- **AsyncPipe errors newly reach Honeybadger.** New faults may appear in the soak without any regression. D15 item 3(c) is the rule for them.
- **The forced install (Q1).** Proven sound by three checks rather than avoided: `npm ls --all`, an unchanged non-forced reinstall, and `npm ci` on a copy.
- **Bundle +0.05 MB raw.** Reported, not gated.
- **Vitest's own vite 8.2.1 carries six advisories** (launch-editor, `server.fs`; `npm audit`). They are pre-existing at `a0aee685`, dev-only, and out of scope (the Vitest version, slice 6). Recorded, not fixed.
- **ng-select `fixedPlaceholder`.** One dialog, restored by G2.
- **K6 runs on the dev build only.** Production differs by optimisation and the worker, which K7 covers.

### Open questions for the engineer

- **Q1 — `ng update`'s own `--force`.** D3 and the prompt's out-of-scope item 4 forbid a `--force` install. D1 requires `ng update`, and CLI 20.3.43 always installs with `--force` under npm 7+ (F1); a non-forced in-place install cannot make the move (F3). Proposed: accept the CLI's internal `--force` for the one `ng update` command, with the end state proven as F5 does: `npm ls --all` exit 0, a non-forced reinstall leaving the lock byte-identical, and `npm ci` on a copy. Every other install in the slice stays non-forced. Alternative: none that keeps both D1 and the lock (a regenerated lock is out of scope).
- **Q2 — `moduleResolution`.** (a) Revert the schematic's `bundler` to `node` in commit 3 (recommended). The tsconfig stays as it is today, and the step returns to slice 3, which already owns the TS 6 tsconfig changes; slice 3 meets the same ng2-charts import, so its plan must pin it. (b) Keep `bundler` and add `"skipLibCheck": true`. This is a tsconfig change beyond the guide (Trap 2), and it stops type errors in every `.d.ts`, ours included, from being reported. Both build identically (F11).
- **Q3 — The lint baseline count.** Accept 945 `.ts` (and 242 `.html`) at `a0aee685` as K1's file count. The notes' 941 predates slice 0's four new files (P4); the codebase notes are corrected at write-back.
- **Q4 — `provideBrowserGlobalErrorListeners()`.** Proposed: not adopted (Gap 8).
- **Q5 — The dev server.** May the session restart `bin/dev api ops` after the install, for K1's Cypress run and the K6 dev build? Or would you rather restart it when asked?
- **Q6 — The baseline window's faults as of today** (D15 item 3(b)): the codebase notes record none as of 2026-12-05. The session cannot read Honeybadger. What does the window show on 2026-12-07?

### Answered at the plan gate, 2026-12-07

The engineer's answers, verbatim, then what each changes.

- **Q1.** "Accepted, for every Angular hop: ng update's built-in --force is allowed for the one ng update command, with the end state proven by npm ls --all exit 0, a non-forced reinstall leaving the lock byte-identical, and npm ci on a copy. Every other install stays non-forced. Amend D3 at write-back. Add to the plan before starting: (1) trial 9's package-lock.json sha256; the real lock after the ng update must match it, and a difference is a STOP. (2) the exact command as it will be run: environment, flags (--allow-dirty if the overrides edit is uncommitted) and package list."
  → *The `ng update` command, as it will be run*, below. D3's amendment joins the write-back.
- **Q2.** "Keep moduleResolution: bundler. Not (a): slice 3 would meet the same import, and the 21 update is likely to set bundler again. On the trial copy, try a tsconfig paths entry mapping chart.js/dist/types/utils to node_modules/chart.js/dist/types/utils.d.ts. If lint, unit and build pass, use it, with a comment naming ng2-charts 6 and slice 4. If not, use skipLibCheck: true. Commit 3 is whichever one; slice 4's plan revisits it."
  → It passed. Trial 10 ran on trial 9's copy with `bundler` and the entry, without the comment. Lint: "All files pass linting." Unit: 44 files, 654 tests. Build: exit 0, 2.74 MB initial (591.95 kB transfer), 10 warnings. Evidence: `trial-10-paths-{lint,unit,build}.log`. Commit 3 is the `paths` entry.
- **Q3.** "Accepted: 945 .ts and 242 .html. Correct K1 and the codebase notes at write-back."
  → A3a's baseline is 945 / 242. K1 and the notes are corrected at write-back.
- **Q4.** "Not adopted. Add it to the deferred list (§1.3)."
  → `provideBrowserGlobalErrorListeners()` joins §1.3's deferred list at write-back.
- **Q5.** "Yes, restart bin/dev api ops yourself after the install."
  → It is restarted after commit 2's install, before any Cypress run.
- **Q6.** "Checked 2026-12-07 with no filter: no faults in the window except the deploy check 135960390 (resolved)."
  → This is recorded in the codebase notes' baseline-window list as the slice starts, in its own platform commit.
- **OD17 (e).** "Checked 2026-12-07: the Honeybadger account is on the Team plan, 50,000 errors a month across all projects; 180 reported in the past month, 0% of December's quota used. Retention is not shown on the subscription page; Team is listed at 90 days."
  → This is recorded with Q6 in the codebase notes. The design's OD17 is updated at write-back.
- **G1, Font Awesome width.** "check that the core's stylesheet uses --fa-width (grep it in node_modules/@fortawesome/fontawesome-svg-core/styles.css). If it does, add `:root { --fa-width: auto; }` to the global styles as a commit of its own after the Font Awesome core commit, with a comment, and list "adopt Font Awesome 7 fixed width" as deferred. Report what you find before committing it."
  → It does. In 7.3.1's `styles.css` on trial 9's copy:
  - `.svg-inline--fa { … width: var(--fa-width, 1.25em) }` at `:41–48`;
  - `.fa-width-auto { --fa-width: auto }` at `:236–237`;
  - `.fa-fw, .fa-width-fixed { --fa-width: 1.25em }` at `:240–242`.

  6.7.2 behaves differently: its `.svg-inline--fa` sets no width, and `.fa-fw` sets `width: 1.25em`. angular-fontawesome 3.0.0 adds `fa-fw` for `[fixedWidth]` (`fesm2022/angular-fontawesome.mjs:114`).

  So `:root { --fa-width: auto; }` reaches every icon by inheritance and gives back 6.x's natural width. An icon with `fa-fw` sets 1.25em on itself, so the six `[fixedWidth]` icons stay fixed. The stack sizes also set `--fa-width` on the icon itself, at 2.5em and 1.25em, which are 6.7.2's widths. So `order-status.component.html`'s `<fa-stack>`s do not move. `.fa-layers` reads the property too, but nothing in `src` uses it. `src` has no `fa-fw` or `fa-width-*` class.

  The change is commit 6. "Adopt Font Awesome 7 fixed width" joins §1.3's deferred list at write-back.
- **G2, ng-select.** "set [fixedPlaceholder]="false" in tag-photo-dialog.html in the same spirit, or tell me why not."
  → Set. 14.9.0 defaults `fixedPlaceholder` to `false` (`NgSelectConfig`). 20.7.0 defaults it to `true`, both in the config and as `input(true)`. Both versions render the placeholder element when `(selectedItems.length === 0 && !searchTerm) || fixedPlaceholder`; 20.7.0 writes the last term as `(fixedPlaceholder() ?? config.fixedPlaceholder)`. The tag-photo select has no placeholder text, and the Material theme positions `.ng-placeholder` absolutely. So on 20.7.0 the only change today is an empty element that stays after tags are chosen. The attribute restores 14's DOM, and keeps 14's behaviour if a placeholder is ever added. I found no reason not to set it. It is commit 7, proven by one assertion in the tag-photo spec.

### The `ng update` command, as it will be run

- **Where.** `/workspace/apps/insgt-ops`, on `chore/dependency-upgrade-slice-1` after commit 1. The tree is clean, and `node_modules` comes from `npm ci` at `a0aee685` (P3), the same lock as trial 9's starting copy.
- **Environment.** Node v22.23.5 and npm 10.9.9, as in trial 9. The repo's `.npmrc`, unchanged. `npm_config_before=2026-11-30T00:00:00Z`.
- **The overrides edit, first, left uncommitted.** In `package.json`, `"@angular/build": { "vite": "^6.4.3" }` becomes `"@angular/build": { "vitest": "4.1.10" }`, and nothing else changes. It is made by the script trial 9 used, which replaces that exact block once: `node /tmp/slice-dependency-upgrade-slice-1/evidence/trial/swap-build-overrides.mjs package.json`.
- **The command**, with its output going to `E/10-ng-update.log`:

  ```sh
  npm_config_before=2026-11-30T00:00:00Z npx ng update @angular/core@20.3.35 @angular/cli@20.3.43 @angular/material@20.2.14 @ngrx/store@20.1.0 @ng-select/ng-select@20.7.0 @fortawesome/angular-fontawesome@3.0.0 ng2-file-upload@9.0.0 angularx-qrcode@20.0.0 @angular-eslint/schematics@20.7.0 --allow-dirty
  ```

  `--allow-dirty` is the only difference from trial 9, and it is needed because the overrides edit is uncommitted. Trial 9's copy had no `.git`, so `checkCleanGit()` treated it as clean. In both CLIs, 19.2.22 and 20.3.43 (`src/commands/update/cli.js:144–152` and `:143–151`), the flag turns that one refusal into a warning and changes nothing else.
- **Then, before anything else:**
  - `sha256sum package-lock.json` must print `bc699b3f49d3ac4309b4c3b2feaa7739bddc650344e7f01ae1f4403df2fe7620`. That is trial 9's lock after the same command (`E/trial/trial-09-lock-cmd1.json`); the baseline lock is `12cbdc1b…204a`. **A difference is a STOP.** The tree is left as it is, nothing is committed, and the report carries `lockdiff.mjs`'s output against trial 9's lock.
  - On the same rule, `package.json` must match trial 9's `3440d54f…9931`, and `tsconfig.json` its `540763ce…9190` (both in `E/trial/`).
  - Then `git status`, and `npm ls --all` exit 0.
- **The proof Q1 asks for**, on commit 2's tree:
  - `npm ls --all` exits 0;
  - a non-forced `npm install --before=2026-11-30T00:00:00Z` leaves the lock byte-identical;
  - `npm ci` on an rsync copy exits 0, with the lock unchanged.

  Every other install in the slice is a plain `npm install … --before=2026-11-30T00:00:00Z`.

### Answered at the verification gate, 2026-12-07

Verification ran at `cec9920a` (commit 9). Two results changed the commit sequence.

- **Cypress: 491 of 496.** All five failures, three in `accounts/account-user-teams.cy.ts` and two in `users/user-edit.cy.ts`, timed out on a teams-panel row holding the team's name.
  - *Cause.* `user-account-list.html` binds `[icon]="faPen"` in its "Edit teams" menu item, and the component defines no `faPen`; it has not since `b0522e77` (2026-08-24).
  - *Why only now.* Both angular-fontawesome 1.0.0 and 3.0.0 throw "Property `icon` is required". 1.0's throw is in `ngOnChanges`, and the panel rendered past it. 3.0's signal-based component throws again on every change detection. So once Remove teams is on, the table's rows render empty: two rows, no text, five console errors (a scratch spec outside the repo, run against the dev server).
  - *Elsewhere.* A scan of every `[icon]="identifier"` binding (124) finds no other undefined one. Every literal template icon (143) is in the library `icon.module.ts` registers (312 names and aliases). Icons bound from code are not scanned.
  - *Fix.* Commit 10. The two specs: red at `cec9920a` (5 failing), green after (27/27).
- **S2: `@angular/google-maps` stayed at 19.2.19.** Its `ng-update` `packageGroup` is itself alone, and Material's group does not name it, so `ng update @angular/material` never moved it; trial 9 had the same gap (its lock matched). 19.2.19 peers `@angular/core` `^19.0.0 || ^20.0.0`, so `npm ls --all` was clean. 20.2.14's `migration-v20` is a no-op (`updateToV20` returns an empty rule).
- **Not a slice change, recorded for the write-back.** `DEPLOY.md`'s unhashed-file `find` relies on `\{8\}`, which GNU find 4.10's default (emacs) regex does not support: run with the container's `find` it lists all 182 files. This session's shell `find` (bfs) and `-regextype posix-basic` list the nine. The Mac's BSD find is not affected.

The engineer's answers, verbatim:
- "Add the faPen change commit" → commit 10, kept, and recorded here.
- "Option 1 for google-maps — go ahead" → commit 11: `npm install @angular/google-maps@20.2.14 --before=2026-11-30T00:00:00Z`, non-forced. Its lock equals the trial copy's (`3eb09367…`). One entry changes (19.2.19 → 20.2.14), `npm ls --all` exits 0, a non-forced reinstall leaves the lock byte-identical, and lint, unit (654) and build (2.74 MB, 10 warnings) pass.

### Unverified

- The 20.0.0 release notes were read as excerpts and paraphrase, not in full; CLI patch releases 20.0.1–20.3.42 were not read. Angular's changelog ranges for 20.3.14, 20.3.15 and 20.3.25 were not read verbatim.
- Font Awesome 7's JS API changes beyond the "what's changed" page; angularx-qrcode's 19→20 compare view.
- Whether the icons look as they did on 19: K6.
- The reverse case is written, not yet run.

### Next phase

The adversarial review (`predeploy-review-angular`, with Codex) over `a0aee685..HEAD`, then the write-back, then every check again at the final HEAD, then the handoff.
