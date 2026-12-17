# Dependency upgrade — codebase notes

The `file:line` map and the recorded numbers for `docs/architecture/dependency-upgrade.md`. Each slice verifies the entries it depends on, updates what it moved, and names itself on what it adds. Line numbers are at the commit named in each section.

---

## Baselines slice 1 reproduces (slice 0, insgt-ops `3422d9a8`, 2026-12-02)

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npm run lint` | exit 0, **0 findings** ("All files pass linting"). It examines **945 `.ts` and 242 `.html`**, every file under `src` (*slice 1:* not 941, which was counted before this slice's four new files; `git ls-tree` gives 945 from `77545e48` on). Counted with `DEBUG=eslint:cli-engine npx ng lint` (the `Lint <file>` lines); `ng lint --format json` cannot count, because `@angular-eslint/builder` 19.8.1 drops clean files before formatting (`lint.impl.js:85–99`) |
| Lint can fail | one planted `@angular-eslint/no-input-rename` and one planted `@angular-eslint/template/no-negated-async`, on an rsync copy | exit 1, both named |
| Unit | `npm run test` | 44 files, **654 tests**, exit 0 |
| Production build | `npm run build:prod` | exit 0; **initial total 2.69 MB raw**, 581.9 kB transfer, against `maximumError` 5 MB (`angular.json:80`); **10 warnings**: the three budget warnings of §2.2 and seven `is not ESM` warnings, the seventh being `@honeybadger-io/js/dist/browser/honeybadger` (recorded, not allow-listed) |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops` | exit 0, **67 specs, 496 tests**, all passing, 20 min 36 s |
| K2 | `npm ls`; `npm ci` on an rsync copy | both exit 0; the lock is byte-identical after `npm ci` |
| K3 | `ls dist` | `index.html`, `ngsw.json`, `ngsw-worker.js`, `manifest.webmanifest` at the root; no `dist/browser/`; `dist/index.html` has no inline `<script>` (three `src=` scripts) |

2.69 MB replaces 2.63 MB as the number K3 reports against.

## Baselines slice 2 reproduces (slice 1, insgt-ops `77979767`, 2026-12-07)

Angular 20.3.35. Counted the same way as slice 0's.

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npm run lint` | exit 0, **0 findings**, **945 `.ts`, 242 `.html`**. `prefer-inject` is `"off"` (`.eslintrc.json:45–48`, design §1.3); with it on, **839 findings, all that rule**: a record, not a baseline |
| Lint can fail | the planted pair, on an rsync copy | exit 1, both named |
| Unit | `npm run test` | 44 files, **654 tests**, exit 0 |
| Production build | `npm run build:prod` | exit 0; **initial total 2.74 MB raw**, 591.91 kB transfer; **10 warnings**, the same three budget warnings and seven `is not ESM` warnings as slice 0 |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops`, restarted on the tree | exit 1: 67 specs, **496 tests, 495 passing**. The failure, `floorplan-list.cy.ts:147`, is a race that predates the upgrade (*Found, not fixed (slice 1)*); every other spec passes |
| K2 | `npm ls --all`; `npm ci` on an rsync copy | both exit 0, no `invalid` or `missing`; the lock (`3eb09367…`) is byte-identical after `npm ci` |
| K3 | `ls dist`, and the unhashed-file `find` with `-regextype posix-basic` (design K3, v8) | the four control files at the root; no `dist/browser/`; no inline `<script>`; one inline handler, `onload="this.media='all'"`; 9 unhashed files, the 4 `CONTROL` and 5 `UNHASHED` of `scripts/deploy.sh` |
| K7 | `node scripts/rehearse-update.mjs --from a0aee685`; `… error-report` | 3 passing: reload 33 s, open tab 302 s, reverse 302 s; `build a: a0aee685…`; error report 8 of 8 |
| K8 | the dated list against `a0aee685`'s lock | 523 entries added or changed, none published after 2026-11-29; the newest is `baseline-browser-mapping` 2.11.41, 2026-11-29T21:40Z |

2.74 MB replaces 2.69 MB as the number K3 reports against.

## What slice 1 changed in insgt-ops (lines at `77979767`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `tsconfig.json:11` | `moduleResolution: bundler`, set by the CLI's `update-module-resolution` migration | `3e69519e` |
| `tsconfig.json:24–30` | `paths` maps `chart.js/dist/types/utils` for ng2-charts 6's typings; slice 4 revisits it | `ce72d903` |
| `.eslintrc.json:45–48` | `prefer-inject` off, with a comment citing design §1.3 | `98e56ac2` |
| `angular.json:133–156` | eight `@schematics/angular:*` generation defaults, the CLI migration's; kept as written | `3e69519e` |
| `src/app/core/services/app-update.service.ts:1–3` | `DOCUMENT` from `@angular/core`, a blank line left at `:3`, by the migration | `3e69519e` |
| `src/styles.css:23–27` | `:root { --fa-width: auto }` with its comment (design §1.3) | `92edcc2a` |
| `src/app/features/photos/components/tag-photo/tag-photo-dialog.html:75` | `[fixedPlaceholder]="false"`; proven at `cypress/e2e/orders/tag-photo.cy.ts:25–26` | `db228975` |
| `src/app/accounts/users/account/user-account-list.ts:40,169` | `faPen`, which `user-account-list.html:50` binds | `beda84aa` |
| `package.json` `overrides` | `@types/node`, and `@angular/build` → `vitest: "4.1.10"`; the `vite` pin and the `ng2-file-upload` entry are gone (`CLAUDE.md` Trap 8) | `3e69519e`, `4c4de39b` |
| `CLAUDE.md` Architecture and Trap 8; `DEPLOY.md:35` | Angular 20.3.35; the vitest entry; the `application` builder's flat output | `cec9920a` |

## Baselines slice 3 reproduces (slice 2, insgt-ops `edbac34a`, 2026-12-08)

Angular 21.2.26, built by `@angular/build` 21.2.31. Counted the same way as slice 1's.

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npm run lint` | exit 0, **0 findings**, **945 `.ts`, 242 `.html`**. `prefer-inject` and `prefer-control-flow` are `"off"` (*slice 2a:* `eslint.config.js:82–85`, `:123–126`, each with its comment; `.eslintrc.json:45–48`, `:69–73` before it; design §1.3, D9). With `prefer-control-flow` on, **1102 findings**: a record for slice 10, not a baseline; with `prefer-inject` on, 839. *Slice 2a:* counted from `npx ng lint --format json` on standard output, by extension (design K1, v12), because `DEBUG=eslint:cli-engine` logs nothing under flat config; the flat namespace `eslint:eslint-helpers` gives the same count |
| Lint can fail | the planted pair and, from slice 2a, an inline-template violation, on an rsync copy | exit 1, all three named. As slice 2a planted them: `@Input('renamedState')` in `src/app/shared/search-form.component.ts` (`no-input-rename`); `<div *ngIf="!(plantedExternal$ \| async)"></div>` appended to `src/app/app.component.html` (`template/no-negated-async`); and `<span *ngIf="!(plantedInline$ \| async)"></span>` appended to `src/app/shared/go-back.component.ts`'s inline template, reported at 7:159 (`template/no-negated-async`), which fails only while the inline-template processor runs |
| Unit | `npm run test` | 44 files, **654 tests**, exit 0 |
| Production build | `npm run build:prod` | exit 0; **initial total 2.77 MB raw**, 595.78 kB transfer; **10 warnings**, the same three budget warnings and seven `is not ESM` warnings |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops sidekiq` | exit 1: 67 specs, **496 tests, 495 passing**, 19 min 8 s. The failure, `floorplan-list.cy.ts:81`, is the recorded race (*Found, not fixed (slice 1)*): run alone 8 times, 4 passed and every failure was at a race line with the recorded text (design K1, v10). Every other spec passes |
| K2 | `npm ls --all`; a non-forced reinstall; `npm ci` on an rsync copy | all exit 0, no `invalid` or `missing`; the lock (`674859946f…`) is byte-identical after the reinstall and after `npm ci` |
| K3 | `ls dist`, and the unhashed-file `find` with `-regextype posix-basic` | unchanged from slice 1: the four control files at the root, no `dist/browser/`, no inline `<script>`, one inline handler (`onload="this.media='all'"`), 9 unhashed files (the 4 `CONTROL` and 5 `UNHASHED` of `scripts/deploy.sh`). `ng-version` `21.2.26` is in a `chunk-*.js`, not in `main-*.js` |
| K4 | `overrides` removed on a copy | `ERESOLVE`, exit 1: vitest against the root's `@types/node@12`. `@types/node` is the one entry |
| K7 | `node scripts/rehearse-update.mjs --from bf42c287`; `… error-report` | 3 passing: reload 40 s, open tab 302 s, reverse 302 s; `build a: bf42c287…`; error report 8 of 8 |
| K8 | the dated list against `bf42c287`'s lock | 160 entries added or changed (139 names), none published after 2026-11-30; the newest is `jose` 6.2.19, 2026-11-30T18:06Z |

2.77 MB replaces 2.74 MB as the number K3 reports against.

*Slice 2b* re-took every row at insgt-ops `d2f82017`, which slice 3 is re-cut from: *Baselines slice 3 reproduces (slice 2b)* below supersedes this table for slice 3.

*Slice 2a* (insgt-ops `86a498d7`, 2026-12-08) reproduced every row at its HEAD, with real-tree builds run as `CI=true npm run build:prod` (*Found, not fixed (slice 2a)*). Cypress was 495 of 496 with the race lost at `:147`, and its reading alone was accepted as an exception to K1 v10, not as the rule met (*Found, not fixed (slice 1)*, the race entry). The two lint rows carry its changes; it changed nothing else K1–K4 measure.

## What slice 2 changed in insgt-ops (lines at `edbac34a`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `scripts/rehearse-update.mjs:265–267` | `--skip-build` refused with `--from` or `--patch` (slice 1 review, finding 1) | `03332b8c` |
| `cypress/rehearsal/service-worker-update.cy.ts:24–25,76–78` | `expectAppBooted`: the sign-in page's `app-page-header` with "Sign in", after every swap (`:93`, `:108`, `:123`) (slice 1 review, finding 2) | `03332b8c` |
| `src/app/app.component.ts:47,52` | `@HostListener('window:resize')` and `('window:orientationchange')` without `['$event']`: Angular 21's host-binding type check fails the build on it (TS2554) | `4f25bcda` |
| `.eslintrc.json:69–73` | `prefer-control-flow` off until slice 10, with a comment citing D9 and D18 | `efd589a1` |
| `src/main.ts:1,11` | `provideZoneChangeDetection()` in `bootstrapModule`'s `applicationProviders`, by `bootstrap-options-migration`, formatting as written | `b852fc7b` |
| `tsconfig.json` | the `lib` block (`es2018`, `dom`) removed by `update-typescript-lib`; `target` ES2022 supplies the default | `b852fc7b` |
| `package.json` `overrides` | `@types/node` only; the `@angular/build` → `vitest` entry is gone (D21) | `57cdb98c` |
| `src/app/app.module.ts:6,69–74` | `OVERLAY_DEFAULT_CONFIG` with `usePopover: false`, with its comment (design §1.3) | `58c93644` |
| `cypress/e2e/listings/listing-suppression.cy.ts:111–114` | no `.cdk-overlay-popover` while the suppress dialog is open (B1) | `58c93644` |
| `angular.json:18,92,103`; `package.json:81` | `@angular/build:application`, `:dev-server`, `:extract-i18n`; `@angular/build` `^21.2.31` in `devDependencies`, `@angular-devkit/build-angular` gone; `package.json` has no final newline, as the migration wrote it | `f69e450a` |
| `package.json:8` | `start` without `--disable-host-check`. `/workspace/Procfile.dev:19` (untracked, hand-maintained) the same | `23e06d09` |
| `CLAUDE.md` Architecture, Trap 8 and the review trigger | Angular 21.2.26; the vitest entry gone and the builder package; "Angular 21 → 22" | `0dfbc6bc` |
| `vitest.config.mts:4–5` | names `@angular/build:application` (slice 2 review, round 1) | `edbac34a` |

## What slice 2a changed in insgt-ops (lines at `86a498d7`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `.eslintrc.json` | deleted | `d5b4201e` |
| `eslint.config.js:1–4` | the two plugins, the template parser and `@typescript-eslint/parser`, required by name; no package added (slice 2a's Q1). The fifth installed package, `@angular-eslint/builder`, is the lint target's builder | `d5b4201e` |
| `eslint.config.js:7–11` | global `ignores`: `projects/**/*` (the legacy `ignorePatterns`) and `**/.*` (the legacy default for dot-files and dot-directories), with a comment | `d5b4201e`, `bc90cc4f` |
| `eslint.config.js:12–18` | `linterOptions.reportUnusedDisableDirectives: 'off'`, with a comment naming the legacy file | `d5b4201e` |
| `eslint.config.js:19–50` | `**/*.ts`: `@typescript-eslint/parser`, `sourceType: 'module'`, both plugins (the template plugin, with a comment, from `ea8ed029`), the inline-template processor (`:31`), and the 12 recommended rules copied from `@angular-eslint/eslint-plugin` 21.4.0 under a comment naming the source (`:32–35`) | `d5b4201e`, `ea8ed029` |
| `eslint.config.js:51–98` | `**/*.ts`, local: `parserOptions.project`, the local rules, `prefer-inject` off (`:82–85`), the class-suffix note (`:86–96`, its second paragraph reworded twice) | `d5b4201e`, `97fbd890`, `86a498d7` |
| `eslint.config.js:99–118` | `**/*.html`: the template parser and plugin, and the 4 recommended rules copied from `@angular-eslint/eslint-plugin-template` 21.4.0 under a comment naming the source (`:107–111`) | `d5b4201e` |
| `eslint.config.js:119–128` | `**/*.html`, local: `no-negated-async`, and `prefer-control-flow` off (`:123–126`) | `d5b4201e` |
| `knip.jsonc:12` | `@typescript-eslint/parser` gone from `ignoreDependencies`, so `@angular-eslint/schematics` is the list's last entry: the config now loads the parser by name | `94efc1d5` |
| `CLAUDE.md:36` | names `eslint.config.js` | `b0e2a1bd` |
| `.claude/skills/insgt-ops-angular-developer/SKILL.md:207` | names `eslint.config.js` (approved at slice 2a's Q5). The platform's `angular-core` skill, `:390`, names each repo's config, platform `7b8082b` | `27e859e7` |

Slice 3 updates the two copied lists to angular-eslint 22.8.0's and adds `prefer-on-push-component-change-detection`'s `"off"` line among the local `.ts` rules (design D9, v12).

**How slice 3 compares the configs (slice 2a's review).** `rules` alone could not see two of the review's three findings. The comparison of the two `--print-config` outputs also reads `plugins`, as a set without flat config's own `@`, and `linterOptions`. Run on slice 2a's pre-fix output (`d5b4201e`), the `plugins` check fails for the `.ts` file: `["@angular-eslint"]` against the legacy `["@angular-eslint", "@angular-eslint/template"]`. Ignored files print in neither output, so the dot-file finding shows only in a planted run. On a copy, plant `src/app/.hidden.ts` and `.hidden.html`, `src/.scratch/example.html` and `src/.scratch/deeper/nested/example.ts` and `.html`: lint's count stays at 945 / 242, and without `'**/.*'` it rises to 947 / 245.

## Baselines slice 3 reproduces (slice 2b, insgt-ops `d2f82017`, 2026-12-11)

Angular 21.2.26, built by `@angular/build` 21.2.31, with `angular-calendar` 0.32.2 and `date-fns` 4.4.0. Node v22.24.0, npm 10.9.9 (the container was recreated on 2026-12-10; slice 2a ran on v22.23.5). Real-tree builds ran as `CI=true npm run build:prod` (*Found, not fixed (slice 2a)*). Evidence: `/tmp/slice-dependency-upgrade-slice-2b/evidence/F*`, backed up to `~/.claude/slice-backups/dependency-upgrade-slice-2b/`.

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npx ng lint --format json`, counted by extension | exit 0, **0 findings**, **949 `.ts`, 242 `.html`**: slice 2's 945 plus the four pin specs |
| Lint can fail | the planted trio on an rsync copy (*Baselines slice 3 reproduces (slice 2)*) | exit 1, `3 problems`, all three named: `68:13` and `7:159` `template/no-negated-async`, `25:10` `no-input-rename` |
| Unit | `npm run test` | 48 files, **683 tests**, exit 0: slice 2's 654 plus the 29 pins |
| Production build | `CI=true npm run build:prod` | exit 0; **initial total 2.75 MB raw**, 593.26 kB transfer; **10 warnings**, the same three budget and seven `is not ESM` warnings |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev` | exit 0, **69 specs, 505 tests**, all passing, 18 min 50 s: slice 2a's 68 and 500 plus `scheduler-calendar.cy.ts` (4) and B11 (1). The floor-plan race did not fire. At `fdd46ab9` the same run passed 504: the tooltip test lost to Cypress's scroll during the open-day slide, which `d2f82017` fixed (review record, *After round 2*) |
| K2 | `npm ls --all`; a non-forced reinstall; `npm ci` on an rsync copy | all exit 0, no `invalid` or `missing` (214 `UNMET OPTIONAL` lines, as before); the reinstall is "up to date" and the lock (`e464d444…`) is byte-identical after it and after `npm ci` on a copy (953 packages: the base's 954 less `@babel/runtime`) |
| K3 | `ls dist`, and the unhashed-file `command find` with `-regextype posix-basic` | unchanged: the four control files at the root, no `dist/browser/`, no inline `<script>`, one inline handler (`onload="this.media='all'"`), the same 9 unhashed files; `ng-version` `21.2.26` in a `chunk-*.js` |
| K4 | `overrides` removed on a copy | `ERESOLVE`, exit 1: `vitest@4.1.10` against the root's `@types/node@12.20.55`. `@types/node` is the one entry |
| K7 | `node scripts/rehearse-update.mjs --from f80db282`; `… error-report` | 3 passing: reload 33 s, open tab 302 s, reverse 302 s; `build a: f80db282…`; error report 8 of 8. The first run at `d2f82017` failed the reverse case (*Found, not fixed (slice 2b)*); the rerun is this row |
| K8 | the dated list against `4525d342`'s lock | 6 entries changed and `@babel/runtime` 7.29.2 removed (with the root's own entry). Install at about 22:02 UTC on 2026-12-09 with `--before=2026-12-02T10:00:00Z`; the youngest, `date-fns` 4.4.0, was 193.9 days old, the oldest, `angular-draggable-droppable` 9.0.1, 471.5 |

2.75 MB replaces 2.77 MB as the number K3 reports against.

## What slice 2b changed in insgt-ops (lines at `d2f82017`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `src/app/shared/misc.pipe.spec.ts` (7 tests), `src/app/shared/order.pipe.spec.ts` (14), `src/app/scheduler/map/scheduler-map.pipe.spec.ts` (4), `src/app/core/services/boiler-plate-parser.service.spec.ts` (4) | the date pins, B1–B9: every `date-fns` output staff read, in `America/Los_Angeles`, written on 2.30.0 and unchanged at 4.4.0. Each file sets the zone with `vi.stubEnv('TZ', …)` and restores it (`misc.pipe.spec.ts:11–12`, `order.pipe.spec.ts:29–30`, `scheduler-map.pipe.spec.ts:16–17`, `boiler-plate-parser.service.spec.ts:25–26`), and its first test asserts the 480-minute offset, so a run where the zone did not take fails | `8fa18f99` |
| `cypress/e2e/scheduler/scheduler-calendar.cy.ts` | 4 tests: the month view's tooltip on hover (slice 3's B2), the open-day panel opening and closing (B10), an empty month, a failed request. It reads the calendar's own classes, the library's contract; the app's templates gained no `data-cy` | `380da7e8` |
| `cypress/e2e/scheduler/scheduler-calendar.cy.ts:19–22` | `START_ON` and `SCHEDULED_AT`: the event at 10:00 on 2026-08-20 in the browser's zone, so it is on the day the page opens on wherever the spec runs (review round 1, C2) | `95cb2fa8` |
| `package.json:53–55,60`; `package-lock.json` | `angular-calendar ^0.32.2`, `angular-draggable-droppable ^9.0.1`, `angular-resizable-element ^8.0.3`, `date-fns ^4.4.0`. The lock (`e464d444…`) changes six entries (the four, `calendar-utils` 0.12.5, `positioning` 3.0.1) and the root, and drops `@babel/runtime` | `6d23b072` |
| `src/styles/_scheduler.css:238–243` | `.cal-resize-handle { touch-action: none; }`, with its comment: `angular-resizable-element` 8 no longer cancels a touch on a handle (review round 1, C1; design §6.6) | `fdd46ab9` |
| `cypress/e2e/schedules/schedule-dashboard.cy.ts:54–68` | a fourth test: both resize handles compute `touch-action: none` (B11) | `fdd46ab9` |
| `cypress/e2e/scheduler/scheduler-calendar.cy.ts:79–93` | the tooltip test's `mouseenter` (`:90`) and `mouseleave` (`:93`) pass `{ scrollBehavior: false }`, with the comment at `:79–83`. The tooltip is appended to the body and placed once, and 0.32.2's open-day panel is still sliding open after the hover, so Cypress's own scroll before `mouseleave` could move the chip under the tooltip (the full run at `fdd46ab9`; review record, *After round 2*). Cypress's visible and covered checks still run | `d2f82017` |

**The pins rely on Vitest's `forks` pool** (slice 2b's plan gate, condition 1). `vitest.config.mts` sets no pool, and Vitest 4.1.10 defaults it to `forks` (`node_modules/vitest/dist/chunks/coverage.DM_a_rWm.js:180`, `resolved.pool ??= "forks"`). A probe on the trial ran in a child process with `isMainThread` `true`. Under `forks` each file's `TZ` stub stays in its own process. Under `threads` it would be process-wide (the engineer's concern at the gate), so a pin file and any spec running beside it could see each other's zone. A Vitest upgrade that changes the default, or a config that sets `pool: 'threads'`, has to keep the pins in forks first, for example as a `projects` entry of their own with `pool: 'forks'`. Vitest 4.1.10 has `projects` (`dist/chunks/reporters.d.DtoKVV2s.d.ts:2859`) and no longer has `poolMatchGlobs` (`grep -rl poolMatchGlobs node_modules/vitest/dist` → nothing).

**`scheduler-calendar.component.html:205`'s `trackBy:trackByEventId` predates slice 2b** (its plan gate, condition 2). The line reads a member the component has never declared: `git grep -n trackByEventId -- 'src/app/scheduler/calendar/*.ts'` prints nothing, and `git log -S trackByEventId -- src/app/scheduler/calendar/` finds one commit, `77535264` (2019-05-16, "Scheduler map finished, scheduler calendar finished"), which wrote `:144`, `:147` and `:205`. Under 0.31.1 `:144`'s `let-trackByEventId` bound the calendar's helper and `:147` used it. Under 0.32.2, which no longer passes it, `:144` binds `undefined`. `:205` has read `undefined` since 2019. Both track by identity, as the helper did for events with no `id`. So `strictTemplates` (slice 3, OD5) will report `:205` against 2019's code, and `:144`/`:147` against 0.32.2's context, not against a change of 2b's.

## Baselines slice 4 reproduces (slice 3, insgt-ops `defc139e`, 2026-12-14)

Angular 22.3.2, built by `@angular/build` 22.3.0 with TypeScript 6.0.3. Node v22.24.0, npm 10.9.9. Real-tree builds ran as `CI=true npm run build:prod`. The checks that read `src` or `dist` ran at `defc139e`; those that read only the lock or the lint configuration ran at `99aa9ef4`, and neither file changed after it.

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npx ng lint --format json`, counted by extension | exit 0, **0 findings**, **949 `.ts`, 242 `.html`** |
| Lint can fail | the planted trio on a copy, at `99aa9ef4` | exit 1, `3 problems`: two `template/no-negated-async`, one `no-input-rename` |
| Lint with the three off rules on | on a copy, at `99aa9ef4` | 2142 findings: `prefer-on-push-component-change-detection` 201 in 201 files (the Eager components), `template/prefer-control-flow` 1102 in 152, `prefer-inject` 839 in 274 |
| Unit | `npm run test` | 48 files, **689 tests**, exit 0 (2b's 683 plus 9.73.1's 6) |
| Type check | `npx tsc -p src/tsconfig.app.json --noEmit`; the same for `cypress/tsconfig.json` | both exit 0 on TypeScript 6.0.3, with no `skipLibCheck` |
| Strict templates, if turned on | `strictTemplates: true` on a copy, `npx ngc -p src/tsconfig.app.json --noEmit` | exit 1, **98 errors in 50 files**: TS2339 54, TS2551 13, NG8002 11, TS2322 6, TS2345 5, TS2739 4, TS2554 3, TS2367 1, NG8007 1 |
| Production build | `CI=true npm run build:prod` | exit 0; **initial total 2.80 MB raw**, 603.77 kB transfer; **10 warnings**, the same three budget and seven `is not ESM` warnings |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops` | exit 0, **70 specs, 507 tests**, all passing, 19 min 34 s: 2b's 69 and 505 plus `account-merge.cy.ts` (2). The floor-plan race did not fire |
| K2 | `npm ls --all`; a non-forced reinstall with `--before`; `npm ci` on a copy | all exit 0, no `invalid` or `missing` (223 `UNMET OPTIONAL` lines); the lock (`baaf6b8b…`) is byte-identical after the reinstall. Straight after the forced `ng update` install, `npm ls --all` exits 1 on an `invalid` oxc binding until the non-forced reinstall has run: reinstall first, then `npm ls` |
| K3 | `ls dist`; the inline-script and handler greps; the unhashed-file `command find` | the four control files at the root, no `dist/browser/`; **one inline `<script>`**, Beasties' swap (design §6.0 pins its text); no inline handler; 4 unhashed files beside the 4 control files; **168 chunks, all `chunk-[A-Z0-9]{8}.js`**; no modulepreload link; `ng-version` 22.3.2 |
| K4 | `overrides` removed on a copy, at `99aa9ef4` | `ERESOLVE`, exit 1: `vitest@4.1.10` against the root's `@types/node@12.20.55` |
| K7 | `NG_BUILD_OPTIMIZE_CHUNKS=false node scripts/rehearse-update.mjs --from 0d290208`; `… error-report` | 3 passing: reload 33 s, open tab 302 s, reverse 302 s; error report 8 of 8; build B 168 chunks, none outside the pattern |
| K8 | the dated list against `0d290208`'s lock, at `99aa9ef4` | 388 install-path entries added or changed, none published after `2026-12-02T10:00:00Z`; the newest is `@angular/material` 22.3.2, 2026-12-02T09:53:45Z |

2.80 MB replaces 2.75 MB as the number K3 reports against.

## What slice 3 changed in insgt-ops (lines at `defc139e`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `tsconfig.json:13`; `cypress/tsconfig.json:7`; `src/tsconfig.app.json:9` | `strict: false`, `rootDir: ".."`, `strictTemplates: false`: each restates the default Angular 21 or TypeScript 5.9 applied | `603765cb` |
| `package.json`, `package-lock.json`; 201 component files; `src/app/app.module.ts:80`; 19 templates | the `ng update` to Angular 22 and its migrations: `ChangeDetectionStrategy.Eager`, `withXhr()`, the `$safeNavigationMigration` wrapper on 53 lines | `e2b4b8e6` |
| `tsconfig.json:4–8` | `ignoreDeprecations: "6.0"` for `baseUrl`, a hand edit in the update commit | `e2b4b8e6` |
| `package.json:17` | `build:prod` sets `NG_BUILD_OPTIMIZE_CHUNKS=false` | `365279ae` |
| `eslint.config.js:32–33`, `:111–112`; `:45`, `:89` | both lists copied from angular-eslint 22.8.0; `prefer-on-push-component-change-detection` is `'error'` in the list and `'off'` below it, with its comment | `8aea8dd6` |
| `CLAUDE.md` (Architecture; Traps 8 and 9) | Angular 22.3.2 and the Eager note; the `@angular/build` peers; the chunk-optimizer trap, which says that only `build:prod` sets the variable | `99aa9ef4`, `9eb45d75` |
| `DEPLOY.md:152` | the previous build's chunk names are read with `ls dist`, not from `index.html` | `f74d1776` |
| `angular.json:91–96` | the serve target has `builder` and `options` only; its production configuration is gone | `242b946a` |
| `src/app/accounts/merge/account-merge.page.html:168`, `:176`, `:187`, `:195`; `:170`, `:178`, `:189`, `:197` | four hand-written wrappers around `owner?.email` and `owner?.phoneNumberFormatted` in the highlight comparisons; four `data-cy` attributes, `account-merge-email-bogus`, `-email-destination`, `-phone-bogus`, `-phone-destination` | `defc139e` |
| `cypress/e2e/accounts/account-merge.cy.ts` | 2 tests (B3): a bogus team with no owner, and a destination team with no owner. The fixtures omit the `owner` key, as the API does (insgt-api `app/helpers/accounts_helper.rb:108`) | `defc139e` |

**Which `?.` results the migration leaves unwrapped, and how to audit them** (review round 1; design §6.7). The migration wraps a `?.` result only where it judges the consumer null-sensitive: a property binding, a call argument, a pipe, an `@let`, a `===` or `!==` against a literal `null` or `undefined`. It leaves it unwrapped in an interpolation, a class, style or attribute binding, `*ngIf`, `@if`, `@for` and an event handler, and there it also skips operators that do tell the two apart: `===` and `!==` against anything that is not a nullish literal, `<`, `<=`, `>=`, arithmetic, string concatenation, unary `+` and `-`, `typeof`, a template literal, and the right side of an assignment. To audit, parse every template with `@angular/compiler`'s `parseTemplate`, find each `SafePropertyRead`, `SafeKeyedRead` and `SafeCall` outside a wrapper, climb to the end of its access chain and through ternary branches and `&&`, and classify the operator that consumes the value. At `9eb45d75` that gave 35 sites, 32 strict comparisons and 3 `>`; the 31 that behave the same have a non-nullish literal, a saved record's id, the constant `headshotEventId` or a guard on the other side. The script, `safe-navigation-audit.mjs`, and its site table are in the slice's run record, backed up at `~/.claude/slice-backups/dependency-upgrade-slice-3/`; they are not in a repo.

**Hashed names move with `node_modules`' location** (design §6.7). A copy with its own `node_modules` builds the tree's names; a copy whose `node_modules` is a symlink into the tree does not, though the content is the same. Compare such builds with the hashed names normalized, never by name.

## Baselines slice 5 reproduces (slice 4, insgt-ops `1641796b`, 2026-12-15)

Angular 22.3.2 with zone.js 0.16.3 and ng2-charts 11.0.0, built by `@angular/build` 22.3.0 with TypeScript 6.0.3. Node v22.24.0, npm 10.9.9. Real-tree builds ran as `CI=true npm run build:prod`. Every check ran at `1641796b`.

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npx ng lint --format json`, counted by extension | exit 0, **0 findings**, **951 `.ts`, 242 `.html`** (slice 4 adds no linted file: the chart cases are in an existing spec) |
| Lint can fail | the planted trio on a copy, at `c9695e67` | exit 1, `3 problems`: two `template/no-negated-async`, one `no-input-rename` (`26:10`: the plant is on `localState`, line 26). The lint configuration is unchanged since |
| Unit | `npm run test` | 49 files, **698 tests**, exit 0 |
| Type check | `npx tsc -p src/tsconfig.app.json --noEmit`; the same for `cypress/tsconfig.json` | both exit 0, with no `skipLibCheck` and no `chart.js/dist/types/utils` `paths` entry |
| Production build | `CI=true npm run build:prod` | exit 0; **initial total 2.80 MB raw**, 604.08 kB transfer; **10 warnings**, the same three budget and seven `is not ESM` warnings; `polyfills-JM43HSLT.js` **35.88 kB** (34.59 kB at `c9695e67`) |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops` | exit 0, **70 specs, 512 tests**, all passing, 21 min 17 s: slice 3's 507 plus B1–B5. `floorplan-list.cy.ts` passed, read as K1 v17 reads it |
| K2 | `npm ls --all`; a non-forced reinstall with `--before=2026-12-08T15:00:00Z`; `npm ci` on a copy | all exit 0; the reinstall prints "up to date" and leaves the lock (`4000d3fd…`) byte-identical |
| K3 | `ls dist`; the inline-script and handler greps; the unhashed-file `command find` | the four control files at the root, no `dist/browser/`; one inline `<script>`, equal to the pinned text; no inline handler; no modulepreload link; 4 unhashed files beside the 4 control files; **168 chunks, all `chunk-[A-Z0-9]{8}.js`** |
| K4 | `overrides` removed on a copy | `ERESOLVE`, exit 1: `vitest@4.1.10` against the root's `@types/node@12.20.55` |
| K7 | `node scripts/rehearse-update.mjs --from c9695e67`; `… error-report`, both with no prefix | 3 passing: reload 34.3 s, open tab 302 s, reverse 302 s; error report 8 of 8; build B 168 chunks, none outside the pattern. Build A (`c9695e67`) has `polyfills-4CM4QRSW.js`, 34.59 kB; build B has `polyfills-CGED6F7O.js`, 35.88 kB, a different hash from the tree's `polyfills-JM43HSLT.js` because of the copy's `node_modules` symlink |
| K8 | the dated list against `c9695e67`'s lock | 3 entries with a new version: zone.js 0.16.3 (2026-09-02T21:25Z), ng2-charts 11.0.0 (2026-09-29T12:07Z), es-toolkit 1.53.2 (2026-11-06T09:29Z, added); none after the cutoff `2026-12-08T15:00:00Z` |

## What slice 4 changed in insgt-ops (lines at `1641796b`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `scripts/rehearse-update.mjs:226` | each copy builds with `npm run build:prod`, not a bare `ng build`; the `ng` constant that build used is gone | `230d3e77` |
| `cypress/e2e/account-metrics/account-metrics.cy.ts:66`, `:232`, `:249`, `:266`, `:280`, `:309`; helpers from `:342` | a second account (85) and its trend; B1 the trend drawn into the chart, B2 the legend below the plot, B3 the series painted, B4 a new chart for the second account, B5 the same chart updated in place; `TrendChart`, `AngularDevGlobal`, `AccountMetricsState`, `devGlobalOf`, `chartOn`, `withTrendChart`, `turnaroundData`, `expectPainted`, `expectSeriesDrawn` (`:406`, review round 1) and `expectMonthAxis` (`:426`, review round 2) | `41babfc1` |
| `package.json:72`; `package-lock.json` | `"zone.js": "~0.16.3"` | `737d2946` |
| `package.json:66`; `package-lock.json`; `tsconfig.json` | `"ng2-charts": "^11.0.0"`, with `es-toolkit` 1.53.2; the `chart.js/dist/types/utils` `paths` entry and its comment deleted | `7d935682` |
| `src/app/core/errors/honeybadger-error-handler.ts:40–47`; `cypress/rehearsal/error-report.cy.ts:141–145`, `:168–171` | comments cite zone.js 0.16.3's lines (*Error reporting*); no code changed | `1641796b` |

**The chart spec reads the chart through Angular's dev-mode global.** `chartOn` (`:368`) takes the `BaseChartDirective` from `window.ng.getDirectives(canvas)` and its `chart`; B5 sets the component's `state` signal through `window.ng.getComponent` and runs `window.ng.applyChanges`. Both exist only in a development build, which the dev server is; in a production build `window.ng` is undefined and every chart case fails.

## Baselines slice 7 reproduces (slice 6, insgt-ops `3512ad2e`, 2026-12-17)

Cypress 16.5.1 on Electron 150, Vitest 5.1.2, jsdom 31.0.1, `@types/node` 22.20.7, dotenv 18.0.10 and knip 6.55.0, on Angular 22.3.2, TypeScript 6.0.3 and ESLint 10.16.0. Node v22.24.0, npm 10.9.9. Real-tree builds ran as `CI=true npm run build:prod`. Every check ran at `3512ad2e`, whose build equals production's `9b0e1474` (D15 item 5: two `git archive` exports, 181 files each, both diffs empty).

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npx ng lint --format json`, counted by extension | exit 0, **0 findings**, **951 `.ts`, 242 `.html`**; `npm run lint` exit 0 |
| Unit | `npm run test` | 49 files, **698 tests**, exit 0; the names identical to `219e0038`'s |
| Type check | `npx tsc -p src/tsconfig.app.json --noEmit`; the same for `cypress/tsconfig.json`; the root `tsconfig.json`, which no script runs | 0 and 0; the root program exit 2 with **24 errors**, 0 in `cypress.config.ts`, `cypress.rehearsal.config.ts` and `vitest.config.mts` (42 at `219e0038`; the 18 that left were in `node_modules`, from types `@types/node` 12 lacked) |
| Production build | `CI=true npm run build:prod` | exit 0; **initial total 2.80 MB raw**, 604.16 kB transfer; **10 warnings** |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops`, restarted after every `npm ci` | exit 0, **70 specs, 512 tests**, all passing, 13 min 0 s, on `Electron 150 (headless) (deprecated)`; `floorplan-list.cy.ts` 5 of 5 (K1 v17) |
| Cypress log | the same run's output | **three expected lines, once each per run**: `Warning: The visibilityStrategy: 'legacy' option is deprecated. The legacy visibility algorithm will be removed in a future version of Cypress.` (with `Remove the visibilityStrategy option from your configuration to use the modern algorithm.`); `Warning: The Electron browser is deprecated as a test browser and will be removed in a future version of Cypress.`; dotenv 18's `◇ injected env (0) from .env`, on standard error, `.env` or not. The dotenv line holds a count and a file name, never a value |
| K7 | `node scripts/rehearse-update.mjs --from 9b0e1474`, then `error-report` | 3 passing; both builds 168 chunks, all in pattern; `error-report` 8 of 8. The rehearsal's Cypress prints the `'legacy'` warning as well (`cypress.rehearsal.config.ts:99`) |
| K2 | `npm ls --all`; a non-forced reinstall with `--before=2026-12-09T15:00:00Z`; `npm ci` on a copy, then `npx cypress verify` | all exit 0; the reinstall prints "up to date" and leaves the lock (`47a54dab…`) byte-identical |
| K3 | design K3's v21 commands | as at `219e0038`: one inline `<script>`, no inline handler, **168 chunks, all `chunk-[A-Z0-9]{8}.js`** |
| K4 | `npm install --before=…` on a copy with no lock and no `node_modules` | exit 0, 722 packages, `npm ls --all` exit 0, one `@types/node` 22.20.7. There is no `overrides` block to remove |
| K8 | the dated list against `219e0038`'s lock | 91 entries added or changed (16 added, 75 changed), none after the cutoff `2026-12-09T15:00:00Z`, the youngest `knip` 6.55.0 (2026-12-09T14:42Z); 47 removed; one with an install script, `cypress`, as at the base |
| Lock sources | every `packages` entry but the root | 1011 of 1017 under `https://registry.npmjs.org/` with `sha512-` integrity; the 6 others are the Font Awesome Pro packages from `https://npm.fontawesome.com/`, as at `219e0038` |
| knip | `npm run knip` | exit 1, `sha256` `1e9f69fd…`: Unused files 18, Unused exports 84, Unused exported types 5, Unused exported enum members 109, Configuration hints 5. Slice 6's plan G8 attributes every difference from `cce40c26…` to a knip version |
| npm audit | `npm audit`; `npm audit --omit=dev`; read only | **12 (6 moderate, 6 high, 0 critical)**; `--omit=dev` 6 (2 moderate, 4 high): `js-cookie`, `lodash`, `lodash-es`, `moment`, `nanoid`, `uuid`, as at `219e0038` |
| B3 | `tools/b3-scan.mjs` with `B3_TRACKED_REPO` over the slice's logs and evidence, with a planted value | 0 for each of the five users the specs read; `schedulerUser` and `processorUser` reported as values `cypress.config.ts` already tracks, not counted; the plant 1 |

**How a spec reads a credential.** `Cypress.env()` throws in Cypress 16. A spec or command reads a test user with `cy.env`, a command, and puts every step that needs the value inside its `.then`; Cypress queues what follows behind that callback:

```ts
cy.env<{ adminUser: Cypress.TestUserCredential }>(['adminUser']).then(({ adminUser }) => {
  signIn(adminUser.email, adminUser.password)
})
```

`Cypress.TestUserCredential` is declared in `cypress/support/commands.ts:49–53`. A credential never goes through `Cypress.expose()`, which is synchronous, visible to browser code and documented as not for sensitive data. `cypress.env.json` and the `ACCOUNT_PASSWORD` overlay still reach `cy.env`, by the same four routes and with the same precedence as under 15.19.0 (slice 6 plan G2, B1).

## What slice 6 changed in insgt-ops (lines at `3512ad2e`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `cypress/support/commands.ts:49–53, 94, 100, 106, 112, 124`; `cypress/e2e/sign-in-email.cy.ts:41`, `sales-person.cy.ts:13`, `marketing-sources/marketing-sources-list.cy.ts:9` | the 16 `Cypress.env()` reads become `cy.env` with the steps that use them inside its `.then`; `TestUserCredential` added to the global `Cypress` namespace | `b46bfad6` |
| `package.json:94`; `package-lock.json`; `cypress.config.ts:58–59`, `cypress.rehearsal.config.ts:98–99` | `"cypress": "^16.5.1"` (was `^15.19.0`); `visibilityStrategy: "legacy"` under a one-line comment in both configs; `chrome-remote-interface` 0.33.3 joins with its own `ws` 7.5.14 | `7656fadd` |
| `package.json:91`; `package-lock.json`; `CLAUDE.md:59–61`; `vitest.config.mts:15–17` | `"@types/node": "^22.20.7"` (was `^12.11.1`), the `overrides` block deleted; Trap 8 rewritten; the `import.meta.url` comment corrected | `967d19d9` |
| `package.json:97, 101`; `package-lock.json`; `CLAUDE.md:63` | `"jsdom": "^31.0.1"` (was `^27.1.0`), `"vitest": "^5.1.2"` (was `^4.0.8`); the hoisted `ws` 8.19.0 leaves with jsdom 27 | `982db859` |
| `package.json:95`; `package-lock.json` | `"dotenv": "^18.0.10"` (was `^16.4.5`) | `92056404` |
| `package.json:98`; `package-lock.json` | `"knip": "^6.55.0"` (was `^6.32.2`); `oxc-parser` 0.161.0 and `oxc-resolver` 11.25.0 | `299889e7` |
| `package-lock.json` | `cross-spawn` 7.0.6 → 7.1.2 and `tmp` 0.2.5 → 0.2.7, inside their ranges; `package.json` unchanged | `3512ad2e` |

`knip.jsonc`, `scripts/`, `cypress/rehearsal/` and every file under `src` are unchanged.

## Baselines slice 6 reproduces (slice 5, insgt-ops `02d722d4`, 2026-12-16)

ESLint 10.16.0 and `@typescript-eslint/parser` 8.75.0 on Angular 22.3.2, angular-eslint 22.8.0 and TypeScript 6.0.3. Node v22.24.0, npm 10.9.9. Real-tree builds ran as `CI=true npm run build:prod`. Every check ran at `02d722d4`, whose build equals production's `9b0e1474` (D15 item 5).

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npx ng lint --format json`, counted by extension; the counting method is unchanged under ESLint 10, whose json formatter lists every examined file | exit 0, **0 findings**, **951 `.ts`, 242 `.html`**; `npm run lint` exit 0 |
| Lint can fail | on a copy: the planted trio; a plant of one violation for each of the 15 rules at `error` (`src/app/planted-everything.{ts,html}`); the dot-file run | trio exit 1, `3 problems`, the base's messages compared whole; the plant 17 messages from 15 rules, 6 with `fix` and 4 with `suggestions`, byte-identical to the base's as whole json messages; dot-file run 951 / 242, and 953 / 245 without `'**/.*'` |
| Rule-on counts | on a copy, one rule set to `error`: `@angular-eslint/prefer-inject`; `@angular-eslint/prefer-on-push-component-change-detection`; `@angular-eslint/template/prefer-control-flow` | **839**, **201**, **1102**, each findings list identical to the base's by `diff` on `path:line:column rule` |
| Resolved config | `npx eslint --print-config` for `src/app/shared/go-back.component.ts`, its inline template's virtual path and `src/app/app.component.html` | 17, 4 and 4 rules; against `9b0e1474` the one line that differs is `"parser": "typescript-eslint/parser@8.75.0"` (8.68.0 there) |
| Unit | `npm run test` | 49 files, **698 tests**, exit 0 |
| Type check | `npx tsc -p src/tsconfig.app.json --noEmit`; the same for `cypress/tsconfig.json` | both exit 0 |
| Production build | `CI=true npm run build:prod` | exit 0; **initial total 2.80 MB raw**, 604.16 kB transfer (the same at `9b0e1474`; 604.08 kB at `1641796b`, before `Release 9.75.0`); **10 warnings**; `polyfills-JM43HSLT.js` 35.88 kB |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops`, restarted after the lock change | exit 0, **70 specs, 512 tests**, all passing, 20 min 13 s; `floorplan-list.cy.ts` 5 of 5 (K1 v17) |
| K2 | `npm ls --all`; a non-forced reinstall with `--before=2026-12-09T14:00:00Z`; `npm ci` on a copy | all exit 0; the reinstall prints "up to date" and leaves the lock (`5fba0d2f…`) byte-identical |
| K3 | `ls dist`; the inline-script and handler greps; the unhashed-file and chunk-name `find`s in design K3's v21 form | the four control files at the root, no `dist/browser/`; one inline `<script>`, equal to the pinned text; no inline handler; no modulepreload link; 4 unhashed files beside the 4 control files; **168 chunks, all `chunk-[A-Z0-9]{8}.js`** |
| K4 | `overrides` removed on a copy | `ERESOLVE`, exit 1 |
| K8 | the dated list against `9b0e1474`'s lock | 35 entries added or changed, none after the cutoff `2026-12-09T14:00:00Z`, the youngest `minimatch` 11.0.12 (2026-12-08T18:07Z); 26 removed; none with an install script |
| Lock sources | every `packages` entry but the root: `resolved` under `https://registry.npmjs.org/`, `integrity` `sha512-` | 1042 of 1048; the 6 others are the Font Awesome Pro packages from `https://npm.fontawesome.com/`, the same 6 as at `9b0e1474` (1058 of 1064) |
| knip | `npm run knip` | exit 1, output byte-identical to `9b0e1474`'s (`sha256` `cce40c26…`) |
| npm audit | `npm audit`; `npm audit --omit=dev`; read only | 19 (9 moderate, 9 high, 1 critical); `--omit=dev` 6 (2 moderate, 4 high). Design §6.9 lists the 19 |

## What slice 5 changed in insgt-ops (lines at `02d722d4`)

| Where | What | Commit |
| :-- | :-- | :-- |
| `package.json:99`; `package-lock.json` | `"eslint": "^10.16.0"` (was `^9.28.0`, 9.39.3 installed); `@eslint/eslintrc` and `@eslint/js` leave the lock | `b6d7f8d6` |
| `package.json:95`; `package-lock.json` | `"@typescript-eslint/parser": "^8.75.0"` (was `^8.33.1`, 8.68.0 installed), its six nested `@typescript-eslint` copies at 8.75.0; the hoisted `minimatch` 10.2.4 → 11.0.12, and the 11.0.9 copy under the hoisted `typescript-estree` 8.74.0 removed | `02d722d4` |

`eslint.config.js`, `knip.jsonc` and every file under `src` and `cypress` are unchanged. ESLint 10.16.0 loads `file-entry-cache` and 11 more modules of its cache subtree on every run, caching or not (`lib/eslint/eslint-helpers.js:23` → `lib/cli-engine/lint-result-cache.js:13`; slice 5 plan F5). That subtree is the keyv/cacheable family of the 2026-08-04 compromise. The reading, 2026-12-16:
- `npm view <pkg> time --json` dates the six bad releases to that morning: `file-entry-cache` 11.1.6, `flat-cache` 6.1.24, `cacheable` 2.5.1, `@cacheable/memory` 2.2.1, `@cacheable/utils` 2.5.1 and `keyv` 6.0.0.
- `npm view <pkg> versions --json` lists none of them.
- OSV MAL-2026-11970 (GHSA-qp89-2g43-jg8j, `file-entry-cache` 11.1.6) and MAL-2026-11971 (GHSA-8jxr-wprf-45g8, `flat-cache` 6.1.24) describe a `preinstall` hook and a credential stealer.
- The lock holds 11.1.5 and 6.1.23.

Design §6.9 has the times, the ranges and why the lock is clear of them.

## The control-flow migration's result (slice 2, for slice 10)

Slice 2's `ng update` ran `@angular/core`'s `control-flow-migration` (trial 2, and the real run on 2026-12-08), and the slice dropped its commit whole (design D18; slice 2 plan, F5). What it did, for slice 10:

- **162 files**: 148 `.html` and 14 `.ts`, +8283 −6587. The saved commit is not durable: it was `/tmp/slice-dependency-upgrade-slice-2/evidence/0001-angular-core-migration-control-flow-migration.patch`, 877068 bytes, from dropped commit `18e9cc39`.
- **1102 `prefer-control-flow` findings** with the rule on, at `efd589a1` and at the final HEAD, all that rule. A file count is not the same thing: one template can hold many findings.
- **Two errors**, verbatim (paths relative to the repo):
  - `src/app/scheduler/map/scheduler-map.component.html` — "parse: Error: The migration resulted in invalid HTML for src/app/scheduler/map/scheduler-map.component.ts. Please check the template for valid HTML structures and run the migration again."
  - `src/app/shared/ui/buttons/fab-button.component.html` — "template: Error: A duplicate ng-template name "#duoToneIcon" was found. The control flow migration requires unique ng-template names within a component."

## The lockfile (slice 0)

- `npm ci` refused the lock at `9e98c73e` (`EUSAGE`, not in sync): 38 entries missing and `brace-expansion@5.0.4` too old. The repair, `npm install --no-audit --no-fund --before=2026-11-24T00:00:00Z`, added the seven `@typescript-eslint/*@8.74.0` packages and their dependencies, `vitest/node_modules/esbuild@0.28.2` with 26 platform packages, raised `brace-expansion` to 5.1.0 and set the root version to 9.69.0. `package.json` was not touched. Commit `60bd2db0`.
- `@honeybadger-io/js` 6.17.4 (published 2026-11-21), installed with the same fixed cutoff: nine entries added, eight existing ones lose `"dev": true`. Commit `4360ee66`.
- K8 works with `--before`: `npm install @honeybadger-io/js@6.17.4 --before=2026-11-20` exits 1 with `ETARGET` and changes nothing. With no version named, `--before` quietly resolves to the newest release older than the cutoff.
- **The lock was pruned again on 2026-12-03, outside any slice.** At 15:40 UTC an npm command in insgt-ops left `package-lock.json` with 722 deletions. They undid `60bd2db0`: the `@typescript-eslint/*` entries, `vitest/node_modules/esbuild` with its platform packages, `@esbuild/openharmony-arm64` and `@isaacs/nonrecursive-glob-match`. The root version line moved to 9.70.0. `node_modules` lost `@typescript-eslint/utils`, so `ng lint` could not load its plugin. Restored on 2026-12-05 with `git checkout -- package-lock.json && npm ci --no-audit --no-fund`: `npm ci` exit 0, the lock byte-identical to `a0aee685`, `npm ls` exit 0 with nothing `invalid` or `missing`, `npm run lint` exit 0 ("All files pass linting"), and the tree clean afterwards. The pruned lock was saved to that session's scratchpad (`/tmp/claude-1000/s/229147657967/scratchpad/lock-restore/package-lock.pruned-2026-12-03.json`), which a container rebuild clears, so the entries it removed are listed below. The cause was container setup, not npm acting on its own (the last two sub-bullets).
  - *What the prune removed.* The `packages` keys of the saved lock were compared with those of `git show a0aee685:package-lock.json` on 2026-12-05 (a Python `json` set difference). The prune removed 38 entries, added none, and changed none except the root `""` entry's `version` (9.69.0 → 9.70.0). All 38 are `dev`; the 27 esbuild entries are also `optional`.
  - `node_modules/@typescript-eslint/`, 8.74.0: `project-service`, `scope-manager`, `tsconfig-utils`, `types`, `typescript-estree`, `utils`, `visitor-keys`; nested under them, `typescript-estree/node_modules/minimatch` 11.0.9, `typescript-estree/node_modules/semver` 7.8.6 and `visitor-keys/node_modules/eslint-visitor-keys` 5.0.1. That is 10 entries.
  - `node_modules/vitest/node_modules/esbuild` 0.28.2 and 25 platform packages under `node_modules/vitest/node_modules/@esbuild/`, all 0.28.2: `aix-ppc64`, `android-arm`, `android-arm64`, `android-x64`, `darwin-arm64`, `darwin-x64`, `freebsd-arm64`, `freebsd-x64`, `linux-arm`, `linux-arm64`, `linux-ia32`, `linux-loong64`, `linux-mips64el`, `linux-ppc64`, `linux-riscv64`, `linux-s390x`, `linux-x64`, `netbsd-arm64`, `netbsd-x64`, `openbsd-arm64`, `openbsd-x64`, `sunos-x64`, `win32-arm64`, `win32-ia32`, `win32-x64`. That is 26 entries.
  - `node_modules/@esbuild/openharmony-arm64` 0.28.2 and `node_modules/@isaacs/nonrecursive-glob-match` 1.1.0. That is 2 entries.
  - *Why: the engineer's test, 2026-12-05.* The test ran on an rsync copy of `a0aee685` (Node 22.23.5, npm 10.9.9).
    - `npm ci` then a plain `npm install` removes no entry; it rewrites only the root version line.
    - `npm ci` then `npm install --legacy-peer-deps` removes exactly these 38.
    - `legacy-peer-deps` is not set in npm's config, in the container or on the Mac.
    - The flag came from `.devcontainer/setup.sh`, which ran `npm install --legacy-peer-deps` in every Node app under `apps/insgt-*` and every `functions/insgt-*`, from `postCreateCommand` (`devcontainer.json:6`). Each container create or rebuild rewrote those locks without their peer-only entries and left insgt-ops' `node_modules` 13 packages short.
    - **npm does not prune this lock on its own.** The `git status --short package-lock.json` check after every npm command stays (design K2).
  - *Fixed* by platform commit `7a7928d` (2026-12-05, on `main` through `92c3a60`). Both loops (`setup.sh:42`, `:50`) now run `npm ci`. When `npm ci` refuses a lock, they fall back to `npm install --legacy-peer-deps --no-save`, which writes no lock. Today `npm ci` refuses the committed locks of insgt-app and insgt-photographers; repairing those two is out of scope. A container created before `7a7928d` may still hold the short `node_modules`, so a session starts with `npm ci`.
  - *Inference, not tested:* the 38 entries missing from the lock at `9e98c73e` (the first bullet of this section) are likely the same set, with the same cause.
- The package must be imported as `@honeybadger-io/js/dist/browser/honeybadger`. Its default typings pull in `@types/aws-lambda`, which imports `node:stream`, and `@types/node@12` (Trap 8) has no such module: `TS2307`.

## Error reporting (slice 0)

| Where | What |
| :-- | :-- |
| `src/app/app.module.ts:64` | `...errorReportingProviders` — the one line that installs the handler and both listeners (import at `:29`) |
| `src/app/core/errors/honeybadger-error-handler.ts:13–63` | ARCHITECTURE NOTES: production only, why `factory()`, why `super.handleError` last, what may never be sent |
| `src/app/core/errors/honeybadger-error-handler.ts:65–77` | `HoneybadgerErrorHandler`: report in `try/catch`, then `super.handleError(error)` |
| `src/app/core/errors/honeybadger-error-handler.ts:80` | `errorReportingProviders`: the `ErrorHandler` provider and the initializer that calls `listen()` |
| `src/app/core/errors/error-reporter.ts:24–67` | `ErrorReporter`: the client, the once-guard, `listen()` (`:43–51`) |
| `src/app/core/errors/error-reporter.ts:69–85` | `createClient()`: `Honeybadger.factory(options)` and `beforeNotify(scrubNotice)`; `null` in a build that does not report |
| `src/app/core/errors/honeybadger-report.ts:13` | `MAX_NOTICES_PER_PAGE_LOAD = 25` |
| `src/app/core/errors/honeybadger-report.ts:20` | `SECRET_ROUTE_PREFIXES` — `/sessions/reset-password`, the only route param that is a secret (`reset-password.module.ts:15`, `:resetToken`). A new secret-bearing route is added in the same commit as the route |
| `src/app/core/errors/honeybadger-report.ts:80` | `honeybadgerOptions`: key, `environment: 'production'`, `revision` (= `package.json` version), no breadcrumbs, `maxErrors`, a silent logger |
| `src/app/core/errors/honeybadger-report.ts:97` | `noticeFor`: the allow-list (`name`, `message`, `fingerprint`, `stack`) |
| `src/app/core/errors/honeybadger-report.ts:122` | `fingerprintFor`: `<class>: <message>`, hashed build-file names replaced |
| `src/app/core/errors/honeybadger-report.ts:131` | `scrubNotice`: deletes `cookies`, `params`, `session`, `context`, `headers`; blanks the referrer; strips both query strings |
| `src/app/core/errors/honeybadger-report.spec.ts` | B1–B9, B21, B22, B24, B26, B27, B29 |
| `src/environments/environment.prod.ts:61` / `environment.ts:67` | `honeybadger.apiKey`: the project's browser key / `''` |
| `docs/ops-reference.md:88` (insgt-ops) | the environment key |

Facts the code rests on, at the installed versions:

- **zone.js 0.16.3 hands `ErrorHandler` the original rejected value, not its `Uncaught (in promise)` wrapper.** It reads `__zone_symbol__DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` with `!== false` (`fesm2015/zone.js:1897`), so `throwOriginal` is set (`:2039–2041`) and the drain throws the original (`:1915–1920`). *Slice 4:* these are 0.16.3's lines; 0.15.1 had the same statements at `:2305`, `:2477–2481` and `:2324–2329` (slice 4 plan, F3). Nothing in `src/` or Angular sets the flag. If it is ever set to `false`, the wrapper — whose message holds the JSON of the rejected value — would be sent; the rehearsal's in-zone rejection case goes red if it is.
- **The `unhandledrejection` listener covers native promises only.** A zone-aware rejection inside Angular's zone goes to `ErrorHandler`. Outside it, zone.js logs `console.error(<value>)` and calls no `window` listener (0.16.3 `fesm2015/zone.js:1858–1876`, `:1911–1936`; 0.15.1 `:2263–2285`, `:2320–2346`; why the dispatch fails is unverified), so it is not reported. The rehearsal pins this as a `FLAGGED DEFECT` case.
- **Angular 19.2.19 runs app initializers and the root bootstrap inside `_callAndReportToErrorHandler`** (`core.mjs:35895–35927`, the function at `:35945–35962`). A failure while the bundle's modules load, or before the module injector can yield an `ErrorHandler`, is reported nowhere.
- **A notice never carries the referrer.** Honeybadger 6.17.4 adds `document.referrer` after every `beforeNotify` handler (`dist/browser/honeybadger.js:3362`) and merges `notice.cgiData` over it (`:3376`); `scrubNotice` sets `HTTP_REFERER` to `undefined`. Added after review round 1.
- **The library's logger is silent.** It defaults to `console` (`:1276`) and logs a refused request with `warn` (`:2124`) and a failed one with `error` (`:2136`). Added after review round 1.
- **A `SyntaxError` loses its quoted excerpt.** V8's `JSON.parse` quotes part of its input (`Unexpected token 'o', "token=abc123" is not valid JSON`), usually a response body, without escaping it, so everything from the first double quote to the last is replaced. Added after review round 1, widened in round 2.
- **No rule strips query strings from stack-frame URLs (the engineer, 2026-12-02).** This app's secrets are in the fragment, which no frame URL carries; the stack already passes through `redactSecretRoutes`; and a frame names the document URL only for inline or injected script, of which `dist/index.html` has none. Under Cypress the injected runner script does produce such frames, which is why the rehearsal's whole-notice check skips frames that ran in the document. K3 checks for inline script from v4 on, because slice 2 changes the builder that writes `index.html`.
- **Not redacted:** a crafted URL with matrix parameters (`/#/sessions;x=1/reset-password/…`) or a percent-encoded segment name. The app and the API never produce one, and such a URL carries its author's own token (review round 1, disagreed).
- **At most 25 notices per page load.** After 25 a tab sends nothing more until it reloads.
- **The listeners live as long as the page.** No teardown, like `AppUpdateService`'s streams; the app never bootstraps twice.
- **The key is compiled into a shared initial chunk, not `main`** (`chunk-RU74TIZN.js` at `3422d9a8`; the name changes with every build, and `index.html` does not name it — `main` imports it). Find it with `grep -l 'hbp_' dist/*.js`.
- **Angular 20 ships `provideBrowserGlobalErrorListeners()`,** which registers the same two listeners and calls `preventDefault()`. The 20 hop decides whether it replaces these.

## The K7 rehearsal (slice 0)

`node scripts/rehearse-update.mjs` builds HEAD (build A) and a copy whose `src/index.html` has one extra `<meta name="insgt-ops-rehearsal" content="second">` (build B), then runs `cypress/rehearsal/service-worker-update.cy.ts` through `cypress.rehearsal.config.ts`. `node scripts/rehearse-update.mjs error-report` (8 cases, all passing at `3422d9a8`) builds a copy whose `AppComponent` raises the error named by `?rehearsal=` and runs `cypress/rehearsal/error-report.cy.ts`. Builds go to `$TMPDIR/insgt-ops-rehearsal` unless `--work` names another directory outside the repo; `--patch <json>` applies `{ file, old, new }` edits to the copies (how a deliberate break is rehearsed); `--alias b=a` serves A where a spec asks for B. The tree must be clean in everything that can reach a build: all of it but `cypress/`, `scripts/`, `docs/` and Markdown. `--work` is refused if it resolves, through symlinks, to the repository or anywhere in it. Neither spec is in `npm run test:e2e`.

Results at `3422d9a8` (session, in the container; the same at `f0011856`):

- **Reload case:** worker in control on A, files swapped, one reload. Within 34 s the log gained `{"outcome":"reloading","trigger":"navigation","fromHash":"f1ca013a…","toHash":"145a148c…"}`, build B's marker was present, and nothing called `console.error`.
- **Open-tab case:** the same swap with no reload and no navigation. At the app's own 5-minute check (302 s) the log gained `trigger: "idle"`, with the same hashes.
- **Red:** with the swap left out, neither entry appears (60 s and 420 s).

How the Angular service worker 19.2.19 treats an open tab, which the open-tab case depends on:

- **Only tabs in the worker's client map are sent `VERSION_READY`** (`ngsw-worker.js:1837–1855`, `notifyClientsAboutVersionReady`; `VERSION_DETECTED` likewise, `:1823–1836`).
- **A tab is mapped by its first request through the worker, and a navigation counts** (`assignVersion`, `:1581–1624`, called from `handleFetch` at `:1490`).
- **An unmapped tab is a first visit in a browser profile:** the page loads everything before the worker takes control (registration waits up to 30 s), and a page that then sends no request is never mapped. The rehearsal reproduces this on every run, because each run uses a fresh origin; the open-tab case therefore sends one `fetch('/manifest.webmanifest')` first, standing in for the API traffic of a signed-in page.
- **A first-seen tab is mapped to the worker's latest version at that moment** (`:1621`). A first-visit tab whose first request comes after the worker has the new build is mapped to it without a notice, and keeps running the old code until it reloads.

What the rehearsal needs from Cypress, each learned from a failed run:

- `modifyObstructiveCode: false`. Otherwise Cypress rewrites JavaScript responses and the worker's hash check fails.
- A fresh origin per test, keyed by the test's title (`cypress.rehearsal.config.ts`, `openOrigin`). With no `baseUrl`, a first visit to a new origin makes Cypress re-run the test at that origin; a new port on every run loops until the renderer crashes.
- Waiting for `/ngsw/state` to show `Driver state: NORMAL` and an empty task queue before the swap. "Controlling the page" comes while the worker is still caching A; swapping then fails A's install half-way and leaves the worker believing the tab already runs B. **The spec parses the worker's debug text: if a later Angular changes that format, it fails with "the worker never settled" ("… on build A" before slice 1), not silently.**
- Chromium sends a POST again when its connection is reset before any response, so a dropped request reaches the proxy twice with the same body.

### Slice 1: `--from` and the reverse case (`f1e0f168`; lines at `77979767`)

- **`--from <commit>`** is parsed at `scripts/rehearse-update.mjs:131`. It is refused outside the update rehearsal, and resolved to a full SHA before anything is built (`:263–266`, `resolveCommit` at `:162`).
  - `buildFromCommit` (`:178`) exports the commit with `git archive` into `<work>/from-<sha>/`. It copies the repo's `.npmrc` in when the export has none: the file is gitignored, and the Font Awesome registry needs it. Then it runs `npm ci` and `npm run build:prod` there, from that commit's own lock, and copies its `dist/` to `<work>/a`. `build()` takes this path for the tree's variant (`:201–205`), and `--patch` never applies to it. The log prints `build a: <sha>`.
  - `--skip-build` reuses `<work>/a` and `<work>/b` as they are, whatever built them (slice 1 review, finding 1; design K7, v8).
- **The reverse case** (`cypress/rehearsal/service-worker-update.cy.ts:141`) opens on B (`openOnBuild`, `:73`), marks the window (`OPENING_PAGE`, `:37`), and sends the open-tab case's one request. Then it swaps the files to A and waits (`expectBuildA`, `:107`) for a page without the mark, a `reloading` entry with `trigger: 'idle'`, and no B marker. Its tab runs B's `AppUpdateService`, which neither forward case exercises. No case checks that the app boots after the swap (slice 1 review, finding 2).
- **Results at `77979767`**, with A built from `a0aee685` (production's Angular 19 build) and B from the tree: 3 passing: reload 33 s, open tab 302 s, reverse 302 s; `build a: a0aee685…`. The error report: 8 of 8.
- **Red, at `f1e0f168` on Angular 19:** `--alias b=a` turns the forward cases red (no `reloading` entry), and `--alias a=b` the reverse case (no page loaded within 7 min).
- **The worker at 20.3.35.** `handleFetch`'s `assignVersion` call is at `ngsw-worker.js:1841`, `assignVersion` at `:1938–1991`, `notifyClientsAboutVersionDetected` at `:2192–2205`, `notifyClientsAboutVersionReady` at `:2206–2225`, and `debugState` at `:2232`. The debug text is unchanged from 19.2.19 (slice 1 plan, F17). The spec's comment (`service-worker-update.cy.ts:128`) still cites 19.2.19's `:1825–1855`. The open-tab and reverse cases pass on 20's worker; the mapping rule above was not re-read at 20.3.35.

### Slice 2: the two review findings, and Angular 21 (`03332b8c`; lines at `edbac34a`)

- **`--skip-build` with `--from` or `--patch` is refused** (`scripts/rehearse-update.mjs:265–267`), so slice 1's finding 1 is closed. The bullet above describing the reuse is history.
- **Every case now shows that the app booted** after each swap (`expectAppBooted`, `cypress/rehearsal/service-worker-update.cy.ts:76`). It waits for the sign-in page's header, which the worker's `index.html` alone never renders. That closes slice 1's finding 2.
- **Proven on Angular 20 before any `ng update`.** Without the refusal, `--skip-build` with `--from` or `--patch` ran Cypress on whatever builds were there (exit 3). With it, the command exits 2 before Cypress starts. With `src/main.ts` broken by `--patch`, the forward cases go red at "Sign in" only, and the reverse case at "worker controlling the page", because B never registers a worker.
- **Results at slice 2's final HEAD `edbac34a`**, with A built from `bf42c287` (production's Angular 20 build): 3 passing (reload 40 s, open tab 302 s, reverse 302 s). The update log ran `85209616…` → `056d5d37…` (navigation, then idle) and back (idle). The error report: 8 of 8.
- **The worker at 21.2.26:** the spec's comment (`:138–140`) now names `handleFetch` and `assignVersion` in place of 19.2.19's line numbers. The rehearsal passes on 21's worker, so the debug text it parses still reads; it was not diffed against 20.3.35.

### Slice 4: the copy builds through `build:prod` (`230d3e77`; lines at `1641796b`)

- **Every build the script makes runs `npm run build:prod`:** `--from`'s build A (`scripts/rehearse-update.mjs:196`), the tree's build (`:212`) and each copy (`:226`). The unused `ng` constant is gone. So K7 and `error-report` run with no `NG_BUILD_OPTIMIZE_CHUNKS` prefix (design §6.0, v19).
- **The red, at `c9695e67`, without the prefix:** build B had 117 chunks, 114 of them outside `[A-Z0-9]{8}` (for example `chunk-B0Q_Osdq.js`), while the three cases still passed. The chunk-name condition is what catches it.
- **At `230d3e77`, no prefix:** 3 passing (reload 33.7 s, open tab 302 s, reverse 302 s); build B 168 chunks, none outside; `error-report` 8 of 8. At the final HEAD: 3 passing (reload 34.3 s, open tab 302 s, reverse 302 s), build B 168 chunks, none outside; `error-report` 8 of 8.
- **The copies still reach `node_modules` through a symlink,** so build B's hashed names differ from the tree's (design §6.7).

## Icons under angular-fontawesome 3 (slice 1)

- **A missing icon throws on every change detection.** `fa-icon` renders through `renderedIconHTML`, a `computed` (`node_modules/@fortawesome/angular-fontawesome/fesm2022/angular-fontawesome.mjs:293`, 3.0.0). An undefined icon throws inside it (`faWarnIfIconSpecMissing`, `:93`), and so does a name the library lacks (`findIconDefinition`, `:329`). The `computed` caches the error and rethrows it on every read, so the rest of the view stops updating. 1.0 threw once, in `ngOnChanges`. The undefined `faPen` behind `user-account-list.html:50` (from `b0522e77`, 2026-08-24, to slice 1's `beda84aa`) emptied the teams table this way.
- *Slice 2:* **angular-fontawesome 4.0.0 handles a missing icon the same way.** With Angular 21's `debugName` arguments set aside, its `fesm2022/angular-fontawesome.mjs` differs from 3.0.0's in two lines, both error strings in `fa-layers-counter` and `fa-layers-text`. `renderedIconHTML` (`:293`), `faWarnIfIconSpecMissing` (`:93`) and `findIconDefinition` (`:329`) are unchanged. Slice 2 changes no icon or template.
- **The library** is what `src/app/core/icons/icon.module.ts` registers: 312 names and aliases at `77979767`.
- **Where a name comes from**, each checked at `77979767` (slice 1 review; paths under `src/app/`):
  - literal arrays in templates, and the seven literal names inside template ternaries;
  - 21 literal arrays in `.ts` files;
  - `app-menu-button`: `icon` and `iconPrefix`, `fasr` by default (`shared/ui/buttons/menu-button.component.ts:12–20`); 22 uses, all static names;
  - `app-fab-button`: `setIcon()` (`fab-button.component.ts:129`) maps every `ButtonIcon` (`shared/models/button.model.ts:3`); 5 uses;
  - `app-copy`: `copy` by default, hidden by `"false"` (`shared/copy/copy.component.html:3,12`); 33 uses;
  - `processing/dashboard/daily-tasks-filter-bar.ts:34–50`: one option has no icon, and the template guards it (`.html:14`);
  - names from API data, each inside an `*ngIf` or `@if` on the value: `features/order-types/pages/order-types-list/order-types-list.html:55,124`, `services/dashboard/service-dashboard.page.html:22,80`, `scheduler/calendar/scheduler-calendar.component.html:323` (`@if` at `:320`). The forms offer only `orderIcons` (`shared/models/order.model.ts:446`, 29 names) at `order-types/form/order-type-form.component.html:75` and `services/form/service-form.component.html:58`;
  - the values stored in the dev database (a production restore) on 2026-12-07: `order_types.icon` 20 distinct names and 17 nulls, `services.icon` 19 names and 12 nulls. All are registered.
- **Width.** Font Awesome 7's `.svg-inline--fa` and `.fa-layers` read `--fa-width` (default 1.25em). `src/styles.css:23–27` sets `auto` on `:root`. `.fa-fw` sets 1.25em, stack items 1.25em and 2.5em, and `.fa-stack` is a fixed 2.5em. `src` has 6 `[fixedWidth]` and no `fa-layers`.

## The four smoke surfaces (slice 0)

| Surface | Spec | Template handles |
| :-- | :-- | :-- |
| Material dialog | existing `cypress/e2e/listings/listing-suppression.cy.ts:105–136` | — |
| Date picker | existing `cypress/e2e/scheduler/scheduler-release-date.cy.ts:88–106` | — |
| Schedules (`/#/schedules`) | `cypress/e2e/schedules/schedule-dashboard.cy.ts` (B13–B15) | `schedule-dashboard.page.html:1,4,33,43,79` (`schedule-dashboard`, `-grid`, `-photographer`, `-month`, `-event`) |
| Upload | `cypress/e2e/orders/order-photo-upload.cy.ts` (B16–B17), the live `app-photo-s3-upload` | `photo-s3-upload.component.html:16` (`photo-upload-input`) |

Each was broken on purpose and went red: the week view's `[events]` binding, `ng2FileSelect`, the suppression dialog, `[matDatepicker]`.

## Found, not fixed (slice 0)

- **The schedules screen stays loading after a failed request.** `ReadCollectionError` goes through `readResource` (`schedule.reducers.ts:64–67`), which sets a loading flag to `true` (`reducer.service.ts:34`). B15 asserts only that the page stays up and shows no schedule. Found by review round 1.
- **`OrderPhotoNewComponent` is declared and rendered nowhere** (`order-edit.module.ts:24,105`; no template uses `app-order-photo-new`). The live order-photo upload is `app-photo-s3-upload`.

## Found, not fixed (slice 1)

- **`[spin]="true"` on four `fa-icon`s does nothing** (`src/app/features/listings/components/listing-description/listing-description.html:32,133`, `src/app/shared/orders/order-status.component.html:2,7`). Neither angular-fontawesome 1.0 nor 3.0 has a `spin` input; `animation="spin"` is the input. Production's "Importing" cog and the listing description's sync icon have not spun since at least `a0aee685`. The build does not report the binding, because basic template type-checking skips embedded views. Found by slice 1's review.
- **`DEPLOY.md`'s unhashed-file `find` lists every file under GNU find 4.10**, whose default emacs regex has no `\{8\}` (182 files at slice 1). The Mac's BSD find, the shell's bfs and `-regextype posix-basic` give the nine. Design K3, v8.
- **Two rehearsal gaps** go to slice 2's plan (design K7, v8): `--from` with `--skip-build`, and no check that the app boots after the swap. *Slice 2:* both fixed in `03332b8c` (*The K7 rehearsal*).
- **`cypress/e2e/floorplan-list/floorplan-list.cy.ts` races the order page's layout.** Within about a second of opening the order, content above the floor-plan card grows by 227 px and pushes the card to 886–974 px, below the 720 px viewport of the page's `overflow-y: auto` container. Cypress counts an element outside a scrolling ancestor's bounds as hidden, so each `should('be.visible')` on the card (`:81`, `:134`, `:147`) passes only if it runs before the shift. Run alone, the spec failed in 4 of 8 runs on Angular 20 and 4 of 8 on an Angular 19 dev server from `a0aee685`, with the same settled layout on both. It is not an upgrade regression. Slice 1's full run lost the race once (`:147`); earlier full runs won it. Found by slice 1's final checks.
  - *How slice 1 measured it:* `xvfb-run -a npx cypress run --browser electron --spec cypress/e2e/floorplan-list/floorplan-list.cy.ts`, 8 times against `bin/dev` on port 4300, no retries. Cypress's text for a lost race: "Timed out retrying after 4000ms: expected '<div.app-card.ng-star-inserted>' to be 'visible'" / "This element `<div.app-card.ng-star-inserted>` is not visible because its content is being clipped by one of its parent elements, which has a CSS property of overflow: `hidden`, `clip`, `scroll` or `auto`".
  - *Slice 2, Angular 21 at `0dfbc6bc`:* the full run lost it at `:81`, and one re-run alone lost it at `:134`. Then, alone 8 times the same way: 4 passed. Runs 1 and 5 failed at `:134` and runs 2 and 4 at `:147`, each with that text. At the final HEAD `edbac34a`, the full run lost it at `:81` again; alone 8 times, 4 passed, and runs 1 and 4 failed at `:134`, run 2 at `:147` and run 7 at `:81`, each with that text. Design K1, v10, reads the race this way for later slices, and the floor-plan list joined slice 2's K6 list.
  - *Slice 2a, Angular 21 at `b0e2a1bd` and `86a498d7`, against the in-container `bin/dev api ops sidekiq`, whose ops dev server ran from 2026-12-08 15:09:30 UTC without a restart.* At `b0e2a1bd` the full run lost the race at `:147`. Alone 8 times, from 20:57 to 21:01 UTC (the dev server up 5 h 48 min), 5 passed: run 3 failed at `:134`, run 6 at `:81` and `:134`, run 8 at `:81`. At `86a498d7` the full run lost it at `:147` again. Alone 8 times, from 21:34 to 21:37 UTC (up 6 h 25 min), 1 passed, run 2: runs 1, 5 and 8 failed at `:147`, run 3 at `:81`, run 4 at `:134`, run 6 at `:134` and `:147`, run 7 at `:81` and `:134`. Every failure had the recorded text. Between the two commits only `eslint.config.js` changed, which neither the dev server nor Cypress reads.
    - *The second reading is a STOP under design K1, v10.* The engineer accepted it on 2026-12-08 as an exception to K1 v10, not as the rule met (slice 2a's Q5): the served app was the one that scored 5 of 8, every failure was at a recorded line with the recorded text, and the slice ships nothing (design D15 item 5). No fresh reading was taken. A dev server started with `CI=true`, the way slice 2a's builds kept clear of the cache, has prebundling off (`node_modules/@angular/build/src/builders/dev-server/options.js:99`: `prebundle: cacheOptions.enabled && !optimization.scripts && prebundle`), so its result could not be compared with the recorded ones.
    - The 16 logs and a one-line summary per reading: `reviews/2026-12-08-slice-2a-floorplan-race/` (`b0e2a1bd-run-1.log` to `-8.log`, `86a498d7-run-1.log` to `-8.log`).
  - *Cause and fix, 2026-12-15.* The block that grows is the embeddable media card, `app-order-urls` (`src/app/order-urls/list/order-urls.component.html:1–23`). Its header renders only once `collection$` emits, and its table is hidden while `loading$` is true. The spec stubs `GET /floorplans` but not `GET /order_urls`, so the floor-plan card renders first. When the real response returns the seed order's two ungrouped order urls, the card grows from 26 to 285 px, and the grid above the floor-plan card from 160 to 387 px. Holding the response back 2 s moved the shift from 832 ms to 2787 ms after load. The fix, spec only, is insgt-ops `07e4f805` on `fix/floorplan-list-race`, off `main` `0d290208`, not merged. It passed 8 of 8 alone, and the original passed 5 of 8 on the same server (design K1, v17). An earlier draft of the fix lost 2 of 12 runs in `signIn`'s `beforeEach`. The sign-in button stayed disabled (`[buttonDisabled]="!form.valid"`, `src/app/sessions/sign-in-email/sign-in-email.page.html:36`), so a field did not hold its value. That did not happen in the 8 original runs or the 8 final ones, and it is not explained. Logs, the layout diagnostic and a summary: `reviews/2026-12-15-floorplan-race-cause/`.

## Found, not fixed (slice 2)

- **insgt-api's `config/initializers/cors.rb:25–26` still allows two `.local` origins the ops dev server no longer answers**, `arboghast.local:4300` and `morrigan.local:4300` (`538bf1eb`, 2023-04-06). Since slice 2 the dev server runs on `@angular/build` with Vite's default host check, which answers only IP addresses, `localhost` and `*.localhost`; a request for either name gets 403. The engineer answered that neither needs to reach it.

## Found, not fixed (slice 2a)

- **`npm run build:prod` crashes in the Mac-mounted tree when it reads the persistent build cache.** On 2026-12-08 at `d601df21`, two runs exited 139 ("Segmentation fault") just after Tailwind's warnings, with `oom_kill 0` in `/sys/fs/cgroup/memory.events`. `CI=true npm run build:prod`, which turns the cache off (`node_modules/@angular/build/src/utils/normalize-cache.js:26–35`), succeeds, and so does the plain command in a scratch copy with no `.angular/`. `.angular/cache/21.2.31/insight-ops/angular-compiler.db` was created by the container at 14:24 UTC, and the Mac built from the same directory for the 18:30 deploy. *Inference, not shown:* the container's build and the Mac's do not share that cache safely. Slice 2a ran every real-tree build with `CI=true` and did not delete or write the cache (its Q4). `scripts/rehearse-update.mjs` builds from the tree, so K7 may meet the crash too.

## Found, not fixed (slice 2b)

- **`npm ci` under a running dev server breaks it until restart.** At 20:40 UTC on 2026-12-09 the session's baseline `npm ci` replaced `node_modules` under `bin/dev`'s `ng serve` (started 20:27). Every later rebuild failed with `Could not resolve "node_modules/jquery/dist/jquery.js"`, and Vite's error overlay covered the page, so Cypress's sign-in failed. The engineer's restart at 21:59 cleared it. Run `npm ci` on a copy, or stop `bin/dev` first.
- **Vite serves its pre-bundle of the old dependency until `bin/dev` restarts.** After the bump the dev server went on serving `angular-calendar` 0.31.1: it pre-bundles dependencies into `.angular/cache/21.2.31/insight-ops/vite/deps` and reads the lockfile's hash only at startup. After the restart at 22:13 the served bundle was 0.32.2 (its query hash changed, and 0.32.2's `cal-open-day-events-closing` class appeared). Any slice that changes the lock has to restart `bin/dev` and check what is served before a Cypress run counts.
- **A container recreate clears `/tmp` and can move Node.** On 2026-12-10 the engineer's shutdown recreated the container, which cleared `/tmp`, and with it the run record and evidence, and moved Node from v22.23.5 to v22.24.0. The record was rebuilt from the plan and `git log`, the red outputs were recovered from the transcript, and every check was re-run on the new Node. From then on the run directory was copied to `~/.claude/slice-backups/` before every pause.
- **insgt-api's dev server stalled sign-ins.** From about 18:43 UTC on 2026-12-10, `POST /sessions` took 15–56 s on some requests, against about 190 ms for the rest: 56,354 ms with 2.9 ms in ActiveRecord and 1.5 ms in views, so the time went outside the database. Redis, DNS and Postgres answered in milliseconds, and CPU and memory were idle. The slow requests were Cypress's own sign-ins, one run at a time. Every Cypress test signs in in `beforeEach`, so a stall fails the test at sign-in ("expected … to not include '/sessions/sign-in'"), not at what it tests. The engineer's restart of `bin/dev` cleared it: every sign-in on 2026-12-11 took 195 ms or less. The cause was not found. Before reading a Cypress failure, check `log/development.log`'s `POST /sessions` times.
- **K7's open-tab cases fail if the host sleeps during them.** The first K7 run at `d2f82017` (2026-12-11, 13:41–13:59 UTC) passed the reload and open-tab cases and failed the reverse case: "Timed out retrying after 420000ms: a page loaded since the tab opened", so the tab on B never reloaded to A. That case took 12 minutes of wall time where it takes 5, and its build B had the same hashed files as the build that passed 3 of 3 at `fdd46ab9`. The rerun at the same HEAD passed 3 of 3. *Inference, not verified:* the Mac slept during the run (the engineer shut down in that window; the container did not restart). The tab's own check is a 5-minute timer that a sleep pauses, while Cypress's 420-second wait counts wall time. Keep the host awake through K7, and rerun once before reading a failure of an open-tab case as a defect.

## Found, not fixed (slice 3)

- **Six type errors in spec files that nothing checks** (plan F20, Q13). `tsc -p tsconfig.json` reports `account.reducers.spec.ts:497,499`, `account-list-url.spec.ts:314`, `user-directory.reducer.spec.ts:66` and `daily-tasks-video.spec.ts:11,42`, on TypeScript 5.9 and 6.0 alike. No script type-checks that program, and Vitest does not type-check.
- **A stale comment in the error-report rehearsal.** `cypress/rehearsal/error-report.cy.ts:88–90` says `dist/index.html` has no inline script. From Angular 22 it has one, Beasties' stylesheet swap. The check filters frames by URL, so its 8 cases are unaffected.
- **The dev server purges older build caches.** `@angular/build` 22's `purgeStaleBuildCache` (`node_modules/@angular/build/src/utils/purge-cache.js`) deletes every `.angular/cache/<version>` directory but the running version's when the dev server starts. On 2026-12-11 that removed `.angular/cache/21.2.31`. A production build with `CI=true` neither reads nor deletes the cache.
- **An upload's type list lets an untyped file through** (review round 2, Codex; not a change of this slice). `ng2-file-upload` passes a file whose browser-reported type is empty whenever `allowedMimeType` is set: 10.0.0 did (`fesm2022` `_mimeTypeFilter`, `:495–497`) and 12.0.0 does unless `allowEmptyMimeType` is `false` (`:536–545`). `s3-upload.service.ts:110` and `video-upload.component.ts:73` set a list and not that option, so a file with no type passes the MP4-only list. 12.0.0 is the first version here that can refuse it.
- **The merge spec picks a team through the DOM's shape.** `cypress/e2e/accounts/account-merge.cy.ts` clicks the overlay before a team's edit link (`.parent().prev()`) and types into `#bogusTerm` and `#destinationTerm`, because slice 3's lift covered `data-cy` on the four rows alone. Two `data-cy` attributes on the overlays would replace both.
- **`.npmrc`-less copies resolve Font Awesome from the public registry.** A `git archive` copy of the repo lacks the untracked registry setting for the `@fortawesome` scope, so an install there writes `registry.npmjs.org` into `angular-fontawesome`'s `resolved` line, with the same integrity. A trial that will be compared with the real lock has to be an rsync copy.

## Found, not fixed (slice 4)

- **The account page's empty metrics card sits below the scrolling container** (the verification gate's spot check 5b). Once the page settles, with the card's top scrolled into view, the empty state's top is 908.75 px below the container's top in a 720 px container (scrollHeight 2104, scrollTop 1086), so a `be.visible` on it fails unless the element itself is scrolled into view. Measured settled on both builds, `c9695e67` and `3394f5a0`, three runs each: 621 elements, every top and height equal. The first reading had differed by 146.5 px because it sampled during load: the page's `scrollHeight` ran 2250 → 2104 in one `c9695e67` run and was 2104 from the first sample in the other five (`scrollHeight` series: `c9695e67` 2104 | 2104 | 2250 → 2104; `3394f5a0` 2104 | 2104 | 2104). The slice changes neither.
- **The landing page requests the processing queue before a hash navigation.** A run that signs in and then sets the hash records `GET /orders/outstanding_processing` from the default landing page first. In the settled comparison above it appeared in one `c9695e67` run, so that run saw 15 responses to the others' 14. Compare two builds' API responses from the account page's own requests, not from the sign-in onward.
- **`src` imports `lodash-es` in 48 files and `lodash/*` in none.** So `tsconfig.json`'s `lodash/*` `paths` entry (`:28–29`, mapping to `@types/lodash-es`) has no importer. `angular.json:55` lists `lodash` in `allowedCommonJsDependencies`. `lodash-es` stays a direct dependency (`^4.17.21`, resolving 4.17.23); ng2-charts 11 no longer uses it.

## Found, not fixed (slice 5)

- **`cross-spawn` 7.0.6 is `npm audit`'s critical**, at the base and at HEAD. Its three advisories (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) are command and argument injection on Windows. It comes in through `cypress` and `eslint`, development dependencies only, so `npm audit --omit=dev` does not list it. ESLint 9.39.3 and 10.16.0 both ask `^7.0.6`, and 7.1.1 (2026-11-28) is inside that range. Moving it is a lock change outside slice 5's two packages.
- **`DEPLOY.md:75`'s `find` lists every file in the container.** Under GNU find 4.10 the recorded K3 form lists 180 files of `02d722d4`'s `dist/` and counts 0 chunks in the pattern. It is right on the Mac, where BSD find reads it as written. Design K3 v21 has a form that runs unchanged in both places. `DEPLOY.md` was out of slice 5's scope.
- **ESLint 10.17.0 would split `eslint-scope`.** It asks `^9.1.3`, and `@angular-eslint/template-parser` 22.8.0 pins 9.1.2 exactly. A lock refresh past slice 5's `--before` cutoff puts two copies in the tree (design D9 v21).
- **The real tree's `node_modules` holds Linux bindings.** Slice 5 ran `npm ci` in the container on 2026-12-16, after the Mac's install for slice 4's deploy. The Mac runs `npm ci` before its next build, as D19's host block does before a deploy.
- **The August versions are kept out by the registry and the lock, not by the ranges.** `file-entry-cache` 11.1.5 asks `flat-cache ^6.1.23`, `flat-cache` 6.1.23 asks `cacheable ^2.5.0`, and `cacheable` 2.5.0 asks `@cacheable/memory ^2.2.0` and `@cacheable/utils ^2.5.0`. Each range admits that package's compromised release (6.1.24, 2.5.1, 2.2.1, 2.5.1) if the registry listed it again. Any lock change in this subtree repeats slice 5's cache-family check (design §6.9).

## Found, not fixed (slice 6)

- **npm 10 cannot install Vitest 4 without a lock.** Read from the registry under the cutoff `2026-12-09T15:00:00Z`: `vitest` 4.1.12 depends on `vite ^6.0.0 || ^7.0.0 || ^8.0.0` and peers on it; `vite` 8.4.2 lists `@vitejs/devtools ^0.7.1 || ^0.8.0 || ^0.9.0` as an optional peer; `@vitejs/devtools` 0.9.1 lists `@vitejs/devtools-vitest ^0.9.1` as an optional peer (its one `@vitejs` dependency is `@vitejs/devtools-kit`); and `@vitejs/devtools-vitest` 0.9.1 peers back on `vitest *`, optional. npm 10's peer-set loader fails on that loop with `Cannot read properties of null (reading 'edgesOut')` at `@npmcli/arborist` `build-ideal-tree.js:1289`, `#loadPeerSet`, after fetching the `@vitejs/devtools-*` manifests, `vitest@*` and `vitest@4.1.12`. `vitest@^4.1.10` alone in an empty project reproduces it under npm 10.9.9 and under 10.9.11, the newest 10.x (2026-12-17, with `--before`). npm 11.21.3 does not crash: an export of commit 3 (`967d19d9`) with no lock and no `node_modules` installs with exit 0 and no `ERESOLVE`, and `npm ls --all` exits 0. An install from a lock is unaffected: commit 3's lock holds `vite` 8.3.8, whose optional range stops at `^0.8.0`, and no `@vitejs/devtools` entry. So until commit 4, which moves to Vitest 5, no tree on slice 6's branch or on `main` installs without its lock under npm 10. `main` (`219e0038`, `vitest ^4.0.8`) and commit 3 were run and crash; commits 1 and 2 carry the same specifier and were not run. `insgt-ops/CLAUDE.md` Trap 8 says a resolve from scratch passes with no override entry; that holds from commit 4.
- **No spec checks the page after `setPerPage`.** `src/app/features/users/data-access/state/user-directory.reducer.ts:86` resets `page` to 1. With it changed to 2, `user-directory.reducer.spec.ts` passes 24 of 24 and the suite 698 of 698, at HEAD under Vitest 5.1.2 and at `219e0038` under Vitest 4.1.10. So the gap predates slice 6. Slice 6's reducer break moved to `setFilter`'s inner spread, which goes red. A spec for the reset is a change under `src`, outside slice 6's scope.
- **knip 6.55.0's four configuration hints.** The `ignoreDependencies` entries for `animate.css`, `jquery`, `js-cookie` and `blueimp-load-image` in `knip.jsonc` are no longer needed: from 6.45.0 knip credits the packages `angular.json`'s `styles` and `scripts` name (inference; slice 6 plan G8). Removing them is the engineer's call.
- **Three custom commands have no caller.** `login` (`cypress/support/commands.ts:92`), `loginAsPhotographer` (`:111`) and `closeNavigationMenu` (`:162`): `git grep -l -F <name> -- cypress/e2e` is empty for each (slice 6 plan F9). Slice 6 moved the first two to `cy.env` with the rest.
- **`ws` 7.5.14 has two possible placements.** Step by step, as slice 6 installed, it nests under `chrome-remote-interface` (`node_modules/chrome-remote-interface/node_modules/ws`), because jsdom 27's `ws` 8.19.0 still held the top level when Cypress 16 came in. One command naming all five installs hoists it to `node_modules/ws`. Whether the two behave the same was not tested; the step-by-step lock is the one in the tree.
- **npm installs musl bindings on glibc from a lock.** The lock holds no `libc` field, so `npm ci` installs `@oxc-parser/binding-linux-arm64-musl` 0.161.0 and `@oxc-resolver/binding-linux-arm64-musl` 11.25.0 beside the `-gnu` ones, while the install that resolved them from the registry skipped both. Nothing loads them on glibc. The base did the same at the older versions.

## The host port check (slice 5)

- **A TCP connection through `host.docker.internal` does not show a host server.** VS Code's port forwarder holds the Mac's 4300 and 3000, so a connect to either succeeds with no server behind it. On 2026-12-16 the engineer's `lsof -iTCP:4300 -sTCP:LISTEN` and `:3000` on the Mac showed only `Code Helper` (pid 91605). A port nothing forwards (59999) is refused. Slice 4's plan F1 and slice 5's read the open ports as servers running on the host; that was an inference this probe cannot support.
- **The check from slice 6 on.** The engineer's `lsof -nP -iTCP:4300 -sTCP:LISTEN` and `:3000` on the Mac is the evidence that no host server runs. The session's part is an HTTP request to each port through `host.docker.internal`, with its own servers stopped, expecting no answer. With bash's `/dev/tcp` (curl is declined here), a `GET /` gets no status line: 16:18Z and 18:39Z on 2026-12-16.

## Build comparisons and the shell (slice 2a)

- **Builds are compared on one filesystem.** A production build of one commit in the Mac-mounted tree and one on the container's own filesystem (the scratchpad) differ in `3rdpartylicenses.txt` alone: the second lacks the license text of `retry`, `p-retry`, `is-network-error` and `qrcode`, 49 lines. Every hashed file is the same. *Inference:* those packages' license files have lower-case names, which the Mac's case-insensitive mount finds and the container's filesystem does not. So D15 item 5's comparison is made between two exports on the container's filesystem, each with its own `npm ci` (design D15 item 5, v12). Three builds of one commit made there were identical file for file.
- **`find` is a shell function in Claude Code's Bash tool.** `type find` prints `find is a function`, and K3's unhashed-file check run through it lists every file in `dist/`, `-regextype posix-basic` included. `command find` gives the nine files. This is a second cause beside GNU find's default regex syntax (design K3, v8).
- **K3's portable form (slice 5).** `find dist -maxdepth 1 -type f | LC_ALL=C grep -v -E '[-.][A-Z0-9]{8}\.(js|css)$'` lists the unhashed files, and `find dist -maxdepth 1 -type f -name 'chunk-*.js' | LC_ALL=C grep -c -E '/chunk-[A-Z0-9]{8}\.js$'` counts the chunks in the pattern. Neither needs `-regextype`, which BSD find rejects. At `02d722d4`, run as a script: the recorded form lists 180 and counts 0; the `-regextype posix-basic` form lists 8 and counts 168; the portable form lists the same 8 and counts 168 (design K3 v21).
- **Tree copies use anchored excludes (slice 5).** `rsync --exclude dist` matches at every depth: slice 5's first real-tree copy lost every `node_modules/*/dist`, so its checks died on "Cannot find module …ajv/dist/ajv.js" and 29 evidence files were void. Write `--exclude /dist --exclude /.angular --exclude /node_modules`. Before a copy's first run, compare it with `git ls-files`: `cmp` each tracked file, and count `node_modules` files in both trees when it is kept.

## The baseline window (slice 0)

Starts at the first production hour the handler is live, and only once post-deploy check 3 has shown exactly one notice. The engineer records here the deploy's `release=<epoch>` line and that hour. The error classes seen from then until slice 1 deploys are the Angular 19 baseline (D15).

- **Deploy:** `release=1796233756` — 2026-12-02 17:49:16 UTC — `sha=a0aee685` on `main`: the slice's `3422d9a8` plus `chore: bump version`, which changes only `package.json`, to 9.70.0. Notices therefore carry `revision: 9.70.0`. The lock's root `version` still reads 9.69.0; `npm ci` accepts it (exit 0), and the next npm command in insgt-ops rewrites that one line.
- **The window starts:** 2026-12-02, the 17:00 UTC hour (12:00 EST), from 17:49:16 UTC.
- **Post-deploy checks:**
  - 1 — `ngsw.json` is `no-cache`;
  - 2 — production's `index.html` names this build's `main`, and the key is in the served chunk (`1`, `1`);
  - 3 — exactly one notice at 17:52 UTC: Honeybadger fault **135960390**, class `Error`, message `insgt-ops deploy check 2026-12-0X`, URL `https://ops.insightphotos.net/#/scheduler` with no query string, environment `production`, client 6.17.4, one `polyfills-BUUDEW7V.js` frame. On its Environment tab: CGI data holds `HTTP_USER_AGENT` only (no `HTTP_REFERER`, no `HTTP_COOKIE`); `revision` 9.70.0, `environment_name` production, `project_root` `https://ops.insightphotos.net`, `time` 17:52:43 GMT. Params, session, context and breadcrumbs were not looked at on the fault; the production rehearsal (B11) showed them empty;
  - 4 — passed: the update log's last entries are `reloading` with trigger `navigation` at 17:51:04 UTC, 108 s after go-live, from `1bee50e2…` to `1f9d33d7…`, equal to `/ngsw/state`'s latest manifest hash `1f9d33d74ba6ddb2554ee536ff215116415eeff7`; then, 4 ms later, `deferred` with reason `already-reloading` — a second navigation event while the reload was under way (`decideReload`, `app-update.helper.ts`), which the service already did before this slice;
  - 5 — waits for the first notice raised by app code: its frames should be minified `chunk-….js`.
- **Fault 135960390 is the deliberate deploy check, not a baseline error class.** Resolve or tag it, and leave it out of the D15 comparison.
- **Soak confirmed (D15), the engineer, 2026-12-05, just after 00:14 UTC** (Friday evening Eastern; two working days, Thursday and Friday, after a Wednesday deploy): no staff report; release `1796233756` still live, no rollback; no Honeybadger fault since 17:49 UTC on 2026-12-02 except 135960390. Post-deploy check 5 is still waiting: no notice raised by app code has arrived.
- **What fault 135960390 exercised (design OD17, 2026-12-05).** The engineer ran `setTimeout(() => { throw new Error('insgt-ops deploy check …') })` in DevTools (slice 0 plan, post-deploy check 3).
  - Code typed in the console runs outside Angular's zone, so the throw escaped as an uncaught error.
  - The path: the `window` `error` event, then `ErrorReporter.listen()`'s `error` listener (`src/app/core/errors/error-reporter.ts:48`), `reportErrorEvent` (`:53–57`), `noticeForErrorEvent` (`honeybadger-report.ts:113`) and `client.notify`, with `scrubNotice` (`honeybadger-report.ts:131`) as the `beforeNotify`.
  - What it did not touch: `HoneybadgerErrorHandler` (`honeybadger-error-handler.ts:65–77`), `report()` and `noticeFor` (`honeybadger-report.ts:97`), and the `unhandledrejection` listener (`error-reporter.ts:49`). No production notice has gone through those yet. The `error-report` rehearsal covers them on a local production build (*The K7 rehearsal*).
  - The notice's single `polyfills-BUUDEW7V.js` frame fits zone.js, which `src/polyfills.ts:48` imports and which invokes patched `setTimeout` callbacks. That is an inference: why the console's own frame is absent was not checked.
  - Line numbers are at `a0aee685`.
- **The window's faults so far: none.** At slice 1's start the Angular 19 baseline is still empty. The engineer checked on 2026-12-07 with no filter and found no fault in the window except the deploy check 135960390, which is resolved. The window stays open until slice 1 deploys. *Design v7:* what counts as an error class, and what a new one does, is D15 item 3 (OD17, answered 2026-12-05). This list is updated at each slice's start and handoff.
- **The Honeybadger plan (OD17 (e)), the engineer, 2026-12-07.**
  - The account is on the Team plan: 50,000 errors a month across all projects. 180 were reported in the past month, and 0% of December's quota is used.
  - The subscription page does not show retention; Team is listed at 90 days. So a fault from the window's first day, 2026-12-02, may leave Honeybadger in early March 2027.
  - This list therefore stays the durable record of the baseline.
- **At slice 1's handoff, 2026-12-07.** The session cannot read Honeybadger, so the list stands as the engineer left it the same day: no fault in the window except the deploy check 135960390. The engineer checks it again before deploying slice 1 (the handoff), and the faults seen up to that deploy are the Angular 19 baseline.
- **At slice 4's start and handoff, 2026-12-15.** The session cannot read Honeybadger, so the list stands as slice 3's post-deploy check 8 left it: no unresolved, unignored fault (*Slice 3's deploy*). Slice 3's soak is open. The engineer reads the list again before slice 4's merge and deploy, which wait on that soak (design D15 item 1).

## Slice 1's deploy

- **Deploy:** `release=1796677683` — 2026-12-07 21:08:03 UTC (16:08:03 EST) — `sha=bf42c287` on `main`: slice 1's `77979767` plus `Release 9.71.0` (committed 21:05:44 UTC), which changes only the `version` in `package.json` and `package-lock.json`. Notices therefore carry `revision: 9.71.0`.
  - The release's `RELEASE.txt` (`s3://insgt-apps/ops/releases/1796677683/RELEASE.txt`), as the engineer pasted it on 2026-12-08: `sha=bf42c287`, `branch=main`, `stamp=1796677683`, `date=2026-12-07T21:08:14Z`, `deployed_by=pangurbahn`.
  - The releases before it: `1796233756` (slice 0, the rollback target) and `1796128016`.
- **The baseline window is closed.** It ran from 2026-12-02 17:49:16 UTC to 2026-12-07 21:08:03 UTC. Its faults as last reported, by the engineer on 2026-12-07 before the deploy: none but the deploy check 135960390. *2026-12-08:* the engineer reports no Honeybadger error of any kind, and the project's faults list is empty (screenshot, after slice 2's deploy). So the Angular 19 baseline is empty but for 135960390, which is resolved. *2026-12-09:* the baseline gains `136135301`, the team-save `TypeError`, which the engineer recorded as pre-existing (*The 9.72.1 hotfix*).
- **Post-deploy checks (slice 1 plan, *Post-deploy verification*).** Planned: 1, `ng-version` `20.3.35` in a production tab; 2, the update log's `reloading` entry with `toHash` equal to `/ngsw/state`'s latest manifest hash; 3, `ngsw.json` `no-cache`; 4, the watch items exercised on purpose (icons on a menu button and the headshot dialog, map markers, a QR code dialog, the tag-photo ng-select, one upload); 5, Honeybadger, and whether a notice raised by app code has arrived. *Reported on 2026-12-08:* 2, in part: the engineer's tab logged `reloading`, trigger `visibility`, at 21:11:56 UTC, 233 s after go-live, from `1f9d33d7…` (slice 0's `/ngsw/state` hash, recorded above) to `f5e5c399…`; whether `f5e5c399…` was `/ngsw/state`'s latest was not reported. 5: no fault, and no notice raised by app code. 1, 3 and 4 were not reported separately.
- **Soak (design D15 item 3): accepted by the engineer on 2026-12-08**, before slice 2's deploy at 18:30 UTC (13:30 EST), partway through Tuesday, the first full working day. No staff report was mentioned, and Honeybadger shows no fault.
- **Production's commit for K7's `--from` is now `bf42c287`**, an Angular 20.3.35 build.
- **At slice 2's handoff, 2026-12-08:** the post-deploy checks, the closing fault list and the soak were still not recorded (slice 2's Q9). The engineer reported them later that day (above).

## Slice 2's deploy

- **Deploy:** `release=1796754608` — 2026-12-08 18:30:08 UTC (13:30:08 EST, a Tuesday) — `sha=de3a8014` on `main`: slice 2's `edbac34a`, then `9ccd2ffa` (`DEPLOY.md`, two lines), then `Release 9.72.0` (`npm version minor -m "Release %s"`, tag `v9.72.0`). The release commit changes the `version` in `package.json` and `package-lock.json`, and restores `package.json`'s final newline, which the builder migration had dropped (`f69e450a`). Notices carry `revision: 9.72.0`. The deploy log's invalidation is `I91T3IVLR5VD5FLASF2ZZU98Z9`.
  - The releases before it: `1796677683` (slice 1, the rollback target) and `1796233756`.
- **Post-deploy checks (slice 2 plan, *Post-deploy verification*), as the engineer reported them on 2026-12-08:**
  - 1 — `ng-version` `21.2.26` in a production tab. Passed.
  - 2 — the tab's update log ends with `reloading`, trigger `visibility`, at 18:32:09 UTC, 122 s after go-live, from `f5e5c399…` (slice 1's build, the previous entry's `toHash`) to `9bb62b7e7cd88347156e6b7cca4b9c3f3bc3f209`. `fromHash ≠ toHash`, and `/ngsw/state` gives `Latest manifest hash: 9bb62b7e7cd88347156e6b7cca4b9c3f3bc3f209`, with `Driver version: 21.2.26` and `Driver state: NORMAL`. Passed.
  - 3 — `curl -sI https://ops.insightphotos.net/ngsw.json | grep -i cache-control` → `cache-control: no-cache`. Passed.
  - 4 — `document.querySelectorAll('[popover]').length` → `0` (whether a dialog was open then was not reported). Screenshots, in production: the address suggestions ("powered by Google") above the Edit Order Property dialog; the date picker open inside the Edit order dialog; the Photo Alteration dialog with its altered and unaltered photos; the floor-plan list's card. Not shown: a select open inside a dialog, a snack bar over one, and the unaltered-photo viewer open above its dialog. Passed for what was shown.
  - 5 — Honeybadger: no fault of any kind. Passed.
- **Both production updates came by `visibility`,** slice 1's and slice 2's, a trigger the K7 rehearsal does not exercise (it covers `navigation` and `idle`). Both reached `reloading`.
- **Soak (design D15 item 3): open.** The first full working day is Wednesday 2026-12-09. A fault outside the baseline holds the next deploy. Slice 2a is expected to have nothing to deploy (D15 item 5). *2026-12-09:* a fault, `136135301`, was seen in the window and is fixed by 9.72.1. The engineer recorded it as pre-existing, so it does not hold the next deploy, and the soak was not restarted (*The 9.72.1 hotfix*). *2026-12-15:* passed, as the engineer recorded.
- **Production's commit for K7's `--from` is now `de3a8014`**, an Angular 21.2.26 build. *2026-12-09:* `f80db282` (*The 9.72.1 hotfix*).

## Slice 2a's deploy

- **None.** Slice 2a's build is identical to production's (design D15 item 5, §6.5): it is merged with no version bump, not deployed and not soaked, and it does not hold slice 3's deploy. Its commits reach production with slice 3.
- **Merged on 2026-12-09:** insgt-ops `4525d342` (13:19:04 UTC), which merges `27e859e7` into `f80db282` with no version bump, and platform `435f51c`. This was before slice 2's soak had passed, which D15 item 1 asks a merge to wait for. The engineer merged it then because slice 2a ships nothing. Slice 3 branches from `4525d342`.
- **Slice 2's soak at slice 2a's start and handoff, 2026-12-08: open.** The first full working day is Wednesday 2026-12-09. The session cannot read Honeybadger, so the fault list stands as the engineer last reported it (*Slice 2's deploy*, check 5: no fault of any kind). *2026-12-09:* it did not stand. The team-save `TypeError` had a notice at 21:43 UTC that day, before slice 2a's handoff commits at 21:51 UTC (*The 9.72.1 hotfix*).

## The 9.72.1 hotfix (outside the slices)

- **Deploy:** `release=1796768326` — 2026-12-08 22:18:46 UTC (17:18:46 EST, a Tuesday) — `sha=f80db282` on `main`: `d601df21`, then the fix `8a27b642`, its merge `87dd81f7`, and `Release 9.72.1` (tag `v9.72.1`, committed 22:18:16 UTC). The release commit changes only the `version` in `package.json` and `package-lock.json`, and notices carry `revision: 9.72.1`. No dependency moved, so production is still slice 2's Angular 21.2.26 build plus the fix. It went out 3 h 49 min after slice 2's deploy, inside slice 2's soak. Its CloudFront invalidation is `I752PYP3RWEL7K7HNS2E9B9QYD`, created at 22:19:26 UTC. No post-deploy check is recorded.
  - The release's `RELEASE.txt` (`s3://insgt-apps/ops/releases/1796768326/RELEASE.txt`), as the engineer pasted it on 2026-12-09: `sha=f80db282`, `branch=main`, `stamp=1796768326`, `date=2026-12-08T22:18:56Z`, `deployed_by=pangurbahn`.
  - Go-live: `ops/ngsw.json`'s `LastModified` is 2026-12-08 22:19:25 UTC, and no release follows `1796768326`.
  - The releases before it: `1796754608` (slice 2, the rollback target) and `1796677683`.
- **The fix.** `src/app/accounts/form/account-form.component.ts` closed the marketing source dialog on every `accountActions.UpdateSuccess`. That action follows every save on the team edit page, including the main form's. So a save made without opening the dialog threw `Cannot read properties of undefined (reading 'close')`. RxJS rethrew it on a timer, `ErrorHandler` caught it, and production reported it to Honeybadger. The save itself still landed. The form's own `Account updated!` toast is also gone: it replaced the page's `Team saved`. The new spec, `cypress/e2e/accounts/team-edit-save.cy.ts`, has 4 tests.
- **The code predates the upgrade.** The unguarded `this.dialogRef.close(true)` is at `a0aee685:src/app/accounts/form/account-form.component.ts:177`, slice 0's Angular 19 production build. The baseline window showed no fault except the deploy check (*The baseline window*), and slice 2's check 5 showed none. The fault's first occurrence is in slice 2's soak window (below).
- **The fault: Honeybadger `136135301`**, from the engineer's two screenshots of 2026-12-09.
  - What they show: `TypeError`, `Cannot read properties of undefined (reading 'close')`, environment `production`, status *Resolved*. The notice shown was sent at 2026-12-08 21:43:10 UTC (16:43 EST), with `revision: 9.72.0`, so from slice 2's build. It came from `https://ops.insightphotos.net/#/accounts/3273/edit`, on Chrome 116.0.0.0 on a Mac, with client `@honeybadger-io/js` 6.17.4 and no tags. The backtrace is `chunk-2BMU7Q54.js:1:10372` in `Object.next`.
  - The fault's history: *First occurrence* at 21:43 UTC on 2026-12-08, 3 h 13 min after slice 2's go-live. *Marked as resolved* by the engineer at 23:41 UTC (18:41 EST), 1 h 22 min after 9.72.1's go-live. Nothing follows the resolve.
  - That column is the `close` of `this.dialogRef.close(!0)` in the form's `UpdateSuccess` handler. The check was made in a chunk of the same name, from an Angular 21.2.26 build in slice 2's scratchpad. The chunk names are content hashes.
  - Not shown: the notice count.
- **The engineer's calls:**
  - (1) *Answered 2026-12-09: pre-existing*, and added to the baseline (design D15 item 3 (c)). No admin member had used the path before; when one did, the fault appeared. No reproduction on the Angular 19 build was run. The evidence is the code at `a0aee685:177` above. 9.72.1 fixes it.
  - (2) *Answered 2026-12-09: not a fix to N* (design D15 item 1), because the fault is pre-existing. Slice 2's soak is not restarted and still runs from slice 2's deploy. Slice 2a's handoff stands, with no rebase. D15 does not cover a deploy made outside the slices; this is the engineer's call for this one.
- **Slice 2a's D15 item 5 comparison was made against `de3a8014`**, which is no longer production's commit. Slice 2a's branch carries 9.72.0, and production is on 9.72.1. Slice 2a's diff (`d601df21..27e859e7`) and 9.72.1's (`d601df21..f80db282`) share no file, and slice 2a changes no build input. So its merge should build exactly as `f80db282` does. That is an inference; the comparison was not re-run.
- **Production's commit for K7's `--from` is now `f80db282`**, an Angular 21.2.26 build.
- **Slice 3's Cypress floor:** `main` has 68 specs and 500 tests: slice 2's 67 and 496, plus `team-edit-save.cy.ts`'s 4. Counted from the source, not run.

## Slice 2b's deploy

- **Deploy:** `release=1797003111` — 2026-12-11 15:31:51 UTC (10:31:51 EST, a Friday) — `sha=bf72340b` on `main`: slice 2b's `d2f82017` merged as `82ef002b` (15:28:42 UTC), then `Release 9.73.0` (`npm version minor -m "Release %s"`, tag `v9.73.0`), which changes only the `version` in `package.json` and `package-lock.json`. Notices carry `revision: 9.73.0`. The deploy log's invalidation is `I2010DSJSG3OMHLUK935Z5WJ60`. Platform `c5d28b7` merged 2b's docs.
  - The releases before it: `1796768326` (9.72.1, the rollback target) and `1796754608`.
- **Post-deploy checks (slice 2b plan, *Post-deploy verification*), as the engineer reported them on 2026-12-11:**
  - 1 — `ng-version` `21.2.26` in a production tab, from the console: `document.querySelector('[ng-version]').getAttribute('ng-version')`. Passed.
  - 2 to 5 — the update log, `ngsw.json`'s cache header, the watch items and the tablet's touch resize: not reported yet.
  - 6 — Honeybadger, read shortly after the deploy (unresolved and unignored, newest first): two production `TypeError`s, neither with a notice in the last hour, both last seen "1d" ago, so before the deploy. `e.userAccounts.data is not iterable`: 1 notice, first seen "1d" ago. `Cannot read properties of undefined (reading 'map')`: 13 notices, first seen "2d" ago. Honeybadger rounds its ages, and the fault ids were not given. Both came while production ran 9.72.1, inside slice 2's soak window, and neither is from 2b's build. Being worked through from 2026-12-11.
  - *Lead, not verified (no backtrace yet):* `RemoveUserSuccess` in `src/app/accounts/store/account.reducers.ts:344` spreads `state.userAccounts.data` unguarded (`5f1c31e7`, 2022-11-29), while `CreateUserAccountSuccess` at `:400` guards the same read, and `:232` fills `data` from `payload.accounts`. No upgrade slice changed this file.
- **Slice 2's soak at slice 2b's start (2026-12-09) and handoff (2026-12-11): open, as last recorded.** The session cannot read Honeybadger. The fault list stands as last reported: `136135301` (the team-save `TypeError`), recorded by the engineer as pre-existing and resolved by 9.72.1 (*The 9.72.1 hotfix*), and no other fault. Whether a full working day has since passed without a new fault is the engineer's to record. *2026-12-11:* it did not stand. The two faults above were in the window and are not on the list. Slice 2b was deployed with slice 2's soak not recorded as passed, which D15 item 1 asks a deploy to wait for. Whether either fault is pre-existing, as `136135301` was, is the engineer's to record once they are traced.
- **Soak (design D15 item 3): open.** One full working day of staff use on 9.73.0 after Friday's deploy, with no error class outside the baseline window. A notice of either fault above after 15:31:51 UTC counts against it unless the engineer records that fault as pre-existing. *2026-12-15:* passed, as the engineer recorded.
- **Production's commit for K7's `--from` is now `bf72340b`**, an Angular 21.2.26 build.
- **Slice 3 branches from `bf72340b`.** Slice 2b was merged before slice 3 started, so v13's one-off re-cut from 2b's HEAD no longer applies, and slice 3 branches from the merge as D15 item 1 says. Its branch was still at `4525d342` with no commits on 2026-12-11. Its trial lock and S1 hashes, taken on `4525d342`, are taken again. Its deploy waits for 2b's soak.

## Slice 3's deploy

- **Deploy:** `release=1797347172` — 2026-12-15 15:06:22 UTC (10:06:22 EST, a Tuesday) — `sha=c9695e67` on `main`, as its `RELEASE.txt` reads; tag `v9.74.0`. `Release 9.74.0` changes only the `version` in `package.json` and `package-lock.json`. The deploy's invalidation is `ICWIELSPJUXQGPBBW19TYVSM7L`, created 15:06:50 UTC, status `Completed`, paths `/manifest.webmanifest`, `/ngsw.json`, `/index.html` and `/ngsw-worker.js`.
  - The releases before it: `1797005234` (2026-12-11 16:07:14 UTC, the rollback target) and `1797003111` (9.73.0). `1797005234` is 9.73.1 by its time, 61 s after `0d290208`'s `Release 9.73.1` commit; its `RELEASE.txt` was not read.
  - Merged since 9.73.1, in order, each a merge commit on `main`:
    - `0482006f` — `fix/toast-null-error` (`2c4c8d0f`, "fix: show toasts whose error is null or a single string").
    - `a668bb61` — `fix/floorplan-list-race` (`07e4f805`, the v17 fix).
    - `e40c836b` — `fix/processing-dashboard-ng0100` (`4b3a318e`, `119f27f5`).
    - `702ce17d` — `chore/dependency-upgrade-slice-3` at `5e861774`: the reviewed `defc139e` plus `8343bf54` and `5e861774`, which change only `.claude/skills/insgt-ops-angular-developer/SKILL.md`.
  - None of the three fix branches went through slice 3's review or its K-checks at `defc139e`; they joined it at the merge.
- **Post-deploy checks (slice 3 plan, *Post-deploy verification*), as the engineer reported them on 2026-12-15, in a production tab unless stated:**
  - 1 — `document.querySelector('[ng-version]').getAttribute('ng-version')` → `'22.3.2'`. Passed.
  - 2 — `JSON.parse(localStorage.getItem('insgt-ops.app-update.log')).at(-1)` → `outcome: 'reloading'`, `trigger: 'visibility'`, `fromHash: '3ec023a2cd47d3f9a3436df52bdd3697701a8974'`, `toHash: '7c83d2720185a5e86fd9ab07838dab524638b16d'`, `at: 1797347249406` (15:07:29 UTC), `reason: null`. Passed.
  - 3 — `curl -sI https://ops.insightphotos.net/ngsw.json | grep -i cache-control` from the Mac → `cache-control: no-cache`. Passed.
  - 4 — the `styles-` stylesheet's `[media, hasAttribute('data-beasties-media')]` → `['all', false]`. Passed.
  - 5 — 86 `chunk-*.js` resource entries after visiting several lazy routes, none outside `/chunk-[A-Z0-9]{8}\.js$/`. Passed.
  - 6 — `xmlhttprequest` and `fetch` resource entries grouped by host: 41 `xmlhttprequest` to `api.insightphotos.net`, 3 to `maps.googleapis.com`, no `fetch`. Passed. The 403 toast was not exercised in production: no refused request can be raised there on demand. It rests on `cypress/e2e/http-errors/forbidden-toast.cy.ts`, which passed in the full run at `defc139e` (70 specs, 507 of 507).
  - 7 — the watch items (plan D-e), walked by the engineer: change detection on the processing queue's filters, a dialog form's validation and the scheduler's order panel; the scheduler calendar's month and week views and its tooltip; the tag-photo select's typeahead; an upload through ng2-file-upload and one through Uppy; a QR code dialog; the merge page's orders link and its rows for a team with no owner; the map. All passed. The 403 toast is under check 6.
  - 8 — Honeybadger, unresolved and unignored, newest first → "No Results". Neither of the two `TypeError`s recorded under *Slice 2b's deploy* is open there. Read once, soon after the deploy; it is not the soak.
  - 9 — `document.querySelectorAll('link[rel=modulepreload]').length` → `0`. Passed.
- **Soaks before this deploy:** slice 2's and slice 2b's passed, as the engineer recorded on 2026-12-15 (*Slice 2's deploy*, *Slice 2b's deploy*).
- **Soak (design D15 item 3): passed, as the engineer recorded on 2026-12-16.** 9.74.0 was live from 2026-12-15 15:06 UTC until slice 4's release at 2026-12-16 13:52:42 UTC (10:06 EST Tuesday to 08:52 EST Wednesday). With slice 4's deploy the engineer reported no Honeybadger error for insgt-ops in the past 24 hours, which covers that whole window.
- **Production's commit for K7's `--from` is now `c9695e67`**, an Angular 22.3.2 build. *Since slice 4's deploy:* `9b0e1474` (*Slice 4's deploy*).

## Slice 4's deploy

- **Deploy:** `release=1797429162` — 2026-12-16 13:52:42 UTC by its stamp (08:52:42 EST, a Wednesday) — `sha=9b0e1474` on `main`, as the deploy printed it; tag `v9.75.0`. `Release 9.75.0` changes only the `version` in `package.json` and `package-lock.json`. The deploy's invalidation is `IDJMX0FZX5B18YAW93KJX9G5OO`. On the Mac after the deploy, `ls dist | grep '^polyfills-'` → `polyfills-JM43HSLT.js`, the name the container's `build:prod` gave at `1641796b`.
  - Merged since 9.74.0: `8782d200` — `chore/dependency-upgrade-slice-4` at `1641796b`, the reviewed HEAD. The merge's tree equals `1641796b`'s, and nothing else is in the release.
  - The rollback target is `1797347172` (9.74.0, slice 3).
- **Post-deploy checks (slice 4 plan, *Post-deploy verification*), as the engineer reported them on 2026-12-16, in a production tab unless stated:**
  - 1 — `document.querySelector('[ng-version]').getAttribute('ng-version')` → `'22.3.2'`. Passed.
  - 2 — (a) `typeof Promise.try` → `'function'`. (b) `performance.getEntriesByType('resource').filter(e => /polyfills-/.test(e.name)).map(e => e.name)` → `['https://ops.insightphotos.net/polyfills-JM43HSLT.js']`, the name `ls dist` showed on the Mac. Passed: the tab runs zone.js 0.16.
  - 3 — `JSON.parse(localStorage.getItem('insgt-ops.app-update.log')).at(-1)` → `outcome: 'reloading'`, `trigger: 'navigation'`, `fromHash: '7c83d2720185a5e86fd9ab07838dab524638b16d'` (9.74.0's, the `toHash` of slice 3's check 2), `toHash: '12ed0f3e128506697ae0ec063c90bdf5bf349fbe'`, `at: 1797429334226` (13:55:34 UTC, 172 s after the release stamp), `reason: null`. Passed.
  - 4 — `curl -sI https://ops.insightphotos.net/ngsw.json | grep -i cache-control` from the Mac → `cache-control: no-cache`. Passed.
  - 5 — the trend chart on an account with completed orders (the account was not named): six lines with the legend below the plot, all six labels, and eleven monthly labels from 2026-01-01 to 2026-12-01, with no 2026-07-01. Passed in part: the tooltip and an account with no orders were not reported.
  - 6 — the K6 surfaces, with the upload and the Places suggestions exercised on purpose: not reported.
  - 7 — Honeybadger: the engineer reported no error for insgt-ops in the 24 hours before the deploy report, which came minutes after the deploy. That covers slice 3's window, not slice 4's; it is not the soak.
  - During check 2 a typo in DevTools, `erformance`, raised `Uncaught ReferenceError: erformance is not defined` at `VM326:1` in the console. Whether an error from code typed in the console reaches the reporter's `error` listener was not checked (slice 0's deploy check threw from a `setTimeout`, *The baseline window*). If Honeybadger shows that fault, it is the typo, not the app.
- **K6 smoke (A11), on the dev build before the deploy:** not recorded.
- **Soak (design D15 item 3): open.** One full working day of staff use on 9.75.0, with no error class outside the baseline window. The deploy came before the working day started, so the soak can be decided at the end of 2026-12-16. The watch items to exercise on purpose (D15 item 4) are the trend chart, an upload and the Places suggestions.
- **Production's commit for K7's `--from` is now `9b0e1474`**, a zone.js 0.16.3 build.

## Slice 5's deploy

- **None.** Slice 5's build is identical to production's (design D15 item 5, §6.9): it is merged with no version bump, not deployed and not soaked, and it does not hold the next slice's deploy. Its commits reach production with the next slice that deploys.
- **Merged on 2026-12-16:** insgt-ops `219e0038` (20:46:27 UTC), which merges `02d722d4` into `9b0e1474` with no version bump, and platform `4f08ec2`. The merge's tree equals `02d722d4`'s (`git rev-parse 219e0038^{tree} 02d722d4^{tree}` prints `71f48145…` twice), and `origin/main` is at `219e0038`. Slice 6 branches from `219e0038`.
- **Production is unchanged:** release `1797429162`, `9b0e1474`, 9.75.0. K7's `--from` commit stays `9b0e1474`, and the rollback target stays `1797347172`.
- **Slice 4's soak at slice 5's merge: open, as last recorded** (*Slice 4's deploy*). No result has been recorded since. The session cannot read Honeybadger.
- **The Mac's `node_modules`:** slice 5's `npm ci` ran in the container, so the Mac runs `npm ci` before its next insgt-ops build (*Found, not fixed (slice 5)*).

## Slice 6's deploy

- **None.** Slice 6's build is identical to production's (design D15 item 5, §6.10): it is merged with no version bump, not deployed and not soaked, and it does not hold the next slice's deploy. Its commits reach production with slice 5's, in the next slice that deploys.
- **Merged on 2026-12-17:** insgt-ops `002db889` (20:18:58 UTC), which merges `3512ad2e` into `219e0038` with no version bump, and platform `5169617`. The merge's tree equals `3512ad2e`'s (`git rev-parse 002db889^{tree} 3512ad2e^{tree}` prints `55eb49c0…` twice), and `origin/main` is at `002db889`. The next slice branches from `002db889`.
- **Production is unchanged:** release `1797429162`, `9b0e1474`, 9.75.0. K7's `--from` commit stays `9b0e1474`, and the rollback target stays `1797347172`.
- **Slice 4's soak at slice 6's merge: open, as last recorded** (*Slice 4's deploy*). No result has been recorded since. The session cannot read Honeybadger.
- **The real tree's `node_modules`:** the last install is a container `npm ci` at 2026-12-17 13:54:29 UTC (npm 10.9.9, exit 0, in `~/.npm/_logs`). It holds Linux bindings and no `darwin` package, so the Mac runs `npm ci` before its next insgt-ops build or Cypress run.
