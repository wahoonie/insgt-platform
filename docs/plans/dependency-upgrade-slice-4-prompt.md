# Dependency upgrade — slice 4: zone.js 0.16 and ng2-charts 11

**Repo:** `insgt-ops`. No implementation changes elsewhere. The plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Branches:** insgt-ops `chore/dependency-upgrade-slice-4`, cut from `main` (`c9695e67` or a descendant). Platform `docs/dependency-upgrade-slice-4`, cut from `main` once the engineer has merged `docs/dependency-upgrade-slice-3-deploy`, which carries design v18 and this prompt. Each base is the `main` commit at the cut, recorded in the run record with its empty `git status --porcelain`.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo) v18 or later: §1.2; §1.3, the v16 table's first row above all; §3.1's zone.js column; §3.2's `ng2-charts` row and its v13 rule for "fits"; D3's rule against forced installs; D6; D8; D15; D19; D22; §6.0 K1–K4 and K6–K8 (K1 as v17 reads, K3 and K7 as v16 read); §6.1's row 4; §6.2's `moduleResolution` note; §6.7; §8's `UNVERIFIED` line for ng2-charts 7–11 and zone.js 0.16. Also `docs/architecture/dependency-upgrade-codebase-notes.md`: *Baselines slice 4 reproduces*, *What slice 3 changed*, *Error reporting*, *The K7 rehearsal*, *Found, not fixed (slice 3)* and *Slice 3's deploy*. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`. Read these at the versions taken, not from memory: zone.js's CHANGELOG from 0.15.1, and ng2-charts' release notes for 7.0.0 to 11.0.0.

## Scope

1. §1.3's rehearsal item, which is due before this slice's K7: `scripts/rehearse-update.mjs:227` builds each copy through `npm run build:prod`, not a bare `ng build`. It is the first commit, before any install, and it is proven at the base: K7 run without the `NG_BUILD_OPTIMIZE_CHUNKS=false` prefix, with every chunk name of build B matching `[A-Z0-9]{8}`.
2. D6 as a floor (D22): `zone.js` to 0.16.x, with the code changes that version needs. `rxjs` stays.
3. D8 as a floor (D22): `ng2-charts` to 11.x, with the code changes it needs at its one call site, `src/app/features/accounts/components/account-metrics/account-metrics.ts:22`, `:206–207` and `account-metrics.html:127–132`.
4. §6.2's `paths` entry for `chart.js/dist/types/utils` (`tsconfig.json:31–37`): deleted if ng2-charts 11's typings no longer need it, or kept with its comment brought up to date and the reason shown.
5. A spec that fails when the trend chart does not draw, written on ng2-charts 6.0.1 before the bump (Gap 5).
6. Write-back beyond the skill's own: the codebase notes' two zone.js entries under *Error reporting*, re-read against the version taken, with their line numbers; §6.0's K7 command without the prefix, once Scope 1 has landed.

## Out of scope — do not touch

1. `chart.js` (stays 4.5.1 in the lock; slice 8), `lodash-es`, Angular, Material, CDK, TypeScript, `rxjs`, and every package another slice owns: ESLint and the parser (slice 5); Cypress, Vitest, jsdom, `@types/node` (slice 6); Tailwind (slice 7); slices 8 and 9's packages.
2. Zoneless: `provideZoneChangeDetection()` (`src/main.ts:11`) and `import 'zone.js'` (`src/polyfills.ts:48`) stay. OnPush adoption, standalone conversion and signals (§1.2 non-goal 2). The chart component's view model and options, beyond what ng2-charts 11's API requires.
3. Every item of §1.3 but the rehearsal's copy builds. The chunk optimizer stays off, and the `node_modules` symlink in the rehearsal's copies stays (Gap 4).
4. The codebase notes' *Found, not fixed* lists. Slice 0's `ErrorHandler`, and `scripts/rehearse-update.mjs` with its specs, outside Scope 1's commit and whatever the engineer allows at the plan gate (Gaps 2 and 4).
5. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, any `overrides` change beyond K4's.
6. Hash routing, `ngsw-config.json`, the deploy scripts, `DEPLOY.md`, the `version` in `package.json` (the release is the engineer's), the platform `CLAUDE.md`, and any skill file.

## Prerequisites

1. Slice 3 merged and deployed: insgt-ops `main` at `c9695e67` (9.74.0, release `1797347172`) or a descendant, and `npm ls @angular/core` printing 22.3.2. Slice 3's soak is open. It gates this slice's merge and deploy, not its start (D15 item 1), and the handoff says whether it has passed.
2. A clean tree, `package-lock.json` included. Start with `npm ci`. Run `git status --short package-lock.json` after every npm command (K2). A changed lock is restored with `git checkout -- package-lock.json && npm ci`, never repaired. Every real-tree production build runs as `CI=true npm run build:prod`.
3. The baselines reproduced at the base before the first change. *Baselines slice 4 reproduces* was recorded at `defc139e`; `main` has since gained three fix branches that were never under the K-checks (*Slice 3's deploy*), so this run is their first full reading:
   - Lint: 0 findings over 951 `.ts` and 242 `.html`: the recorded 949 plus `toast-message.helper.ts` and its spec. The planted trio still fails on an rsync copy.
   - Unit: 49 files and 698 tests: the recorded 689 plus that spec's 9, counted from the source.
   - Build: exit 0 at 2.80 MB initial, with 10 warnings.
   - K2, K3 and K4 as recorded.
   - Cypress: 70 specs and 507 tests. The tree contains `07e4f805`, so K1's v10 reading has ended: any failure in `floorplan-list.cy.ts` is a failure (K1 v17).
   - K7, as §6.0 reads today, with `--from c9695e67`: 3 passing, and `error-report` 8 of 8.

   A different result is a STOP.

## Acceptance

1. `npm ls zone.js ng2-charts chart.js es-toolkit lodash-es @angular/core @angular/cdk rxjs typescript` prints the versions frozen at the plan gate. There is one `zone.js`. `chart.js`, `lodash-es`, Angular, `rxjs` and TypeScript are unchanged.
2. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1: lint exit 0 with 0 findings, the counts adjusted for files the slice adds; unit tests at the baseline or more, none removed; `CI=true npm run build:prod` exit 0, warnings compared with 10; Cypress at 70 specs and 507 tests plus the new ones, every one passing.
4. §6.0 K3 at the final HEAD as v16 reads, with the initial bundle reported against 2.80 MB and the size of the polyfills file given beside the base's.
5. Scope 1: `node scripts/rehearse-update.mjs --from c9695e67` with no environment prefix, at the commit that changes the script and again at the final HEAD: the reload, open-tab and reverse cases pass, and every chunk name in build B matches `[A-Z0-9]{8}`. `node scripts/rehearse-update.mjs error-report` gives 8 of 8 at both, or the count Gap 2's answer names.
6. Scope 5's spec passes on ng2-charts 6.0.1 and at HEAD with no expectation edited in between, and its deliberate break is shown red.
7. `npx tsc -p src/tsconfig.app.json --noEmit` and the same for `cypress/tsconfig.json` exit 0, with no `skipLibCheck`, and with Scope 4's entry as the plan pinned it.
8. §6.0 K4 for `@types/node`.
9. §6.0 K8: every lock entry the slice adds or changes, dated, each seven days or older at install, or covered by an override the engineer gave in chat.
10. `git diff --stat <base>..HEAD` lists only `package.json`, `package-lock.json`, `tsconfig.json`, the rehearsal script, the chart's call site, specs, and files a gap answer names.
11. Engineer's: §6.0 K6 on the dev build. The map; row 4's watch item, the account metrics trend chart, with data, with no data, and after switching accounts; and the zone-dependent surfaces the plan lists from Gap 2. The session prepares the list and the URLs; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **D22: the versions, frozen at the plan gate with a cutoff.** From `npm view <pkg> time` on 2026-12-15, to confirm on the plan day:
   - `zone.js` 0.16.3, published 2026-09-02; 0.16.4, 2026-12-09T23:05Z, which K8 admits from 2026-12-16T23:05Z. `package.json` writes zone.js with a tilde, and D22 names a tilde range for TypeScript alone. Proposed: the tilde range of D6's 0.16.3, so the newest 0.16.x the cutoff admits. Angular 22.3.2 peers `~0.15.0 || ~0.16.0`.
   - `ng2-charts` 11.0.0, 2026-09-29, the latest. It peers `@angular/core`, `common`, `platform-browser` and, new since 6, `@angular/cdk`, all `>=22.0.0`, and `chart.js ^3.4.0 || ^4.0.0`. It depends on `es-toolkit ^1.39.7` where 6.0.1 depended on `lodash-es`; the plan dates the `es-toolkit` it resolves.
   - `chart.js` 4.6.3 exists inside `^4.4.0`. The plan shows the install leaves 4.5.1 in place. `lodash-es` stays a direct dependency, imported in 48 files.
   - Whether one non-forced `npm install --before=<cutoff>` takes both packages, or two do, as slice 2b needed.
2. **zone.js 0.15.1 → 0.16.x, against what this repo relies on.** The plan lists every breaking-change and behaviour line of the CHANGELOG between the two versions and marks each *applies* or *does not apply*, with its grep. Besides those lines:
   - The two behaviours *Error reporting* records, re-read in the new source: the original rejected value reaching `ErrorHandler` (`__zone_symbol__DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION`), and no `window` `unhandledrejection` dispatch for a zone-aware rejection outside Angular's zone. The cases at `cypress/rehearsal/error-report.cy.ts:140` and `:166` pin them, and the second says it goes red if a later zone.js starts dispatching.
   - If either changes, the error report changes with it, and what replaces the pin is the engineer's decision at the plan gate. The plan brings the new behaviour, what Honeybadger would then receive, and the smallest change to the spec or the handler.
   - The comments that cite zone.js 0.15.1 by line (`src/app/core/errors/honeybadger-error-handler.ts:40–43`, `error-report.cy.ts:141–142`, `:167–168`) are stale after the bump either way. Proposed: one comment-only commit, if the engineer lifts the ban for it.
   - Which third-party callbacks run through zone patches the app depends on for change detection: Google Maps, Uppy, Stripe, the calendar's drag and resize. They make Acceptance 11's list.
   - Whether Vitest or Cypress load zone.js on their own path (`cypress/e2e/app/error-reporting.cy.ts:52`).
3. **ng2-charts 6.0.1 → 11.0.0, five majors, against one call site.** The plan lists every breaking-change line of 7.0.0 to 11.0.0 and marks each, with its grep. Besides those lines:
   - Whether `BaseChartDirective`, `provideCharts` and `withDefaultRegisterables` keep their names and signatures, and whether `[type]`, `[data]` and `[options]` are still the inputs.
   - How 11 detects a changed `[data]`. The component builds a new `chartData` object for each view model (`account-metrics.ts:251–267`) and is one of the Eager or OnPush components slice 3 left as they were; the plan says which.
   - What the directive's compiled output needs from Angular 22 and the CDK (§3.2's v13 rule).
   - Scope 4: 6.0.1's `lib/ng-charts.provider.d.ts` imports `chart.js/dist/types/utils`. The plan shows whether 11's typings still do, from the tarball.
4. **The rehearsal.**
   - How the copy build calls `build:prod`, and that `--from`'s build A does too.
   - §1.3 dates the fix, and the script is under slice 0's ban: the engineer confirms at the plan gate that the ban lifts for Scope 1's commit alone.
   - The copies' `node_modules` symlink still changes every hashed name (§6.7). Proposed: left as it is, with K7's comparison by normalized names unchanged.
   - OD16 names slices 1–3 for `--from` and the reverse case, and v18 gives this slice's `--from`. Proposed: all three cases run, because zone.js ships in the polyfills file and reaches staff only through a worker update.
5. **What proves the chart draws.** `cypress/e2e/account-metrics/account-metrics.cy.ts:87` asserts the canvas is visible, which a blank canvas passes. The plan pins the assertion: the Chart.js instance's datasets read through `Chart.getChart`, or painted pixels on the canvas. It also says whether a second case covers a redraw after the data changes.
6. **The deploy.** Both packages ship in the bundle, so D15 item 5 does not apply: the slice is bumped, deployed and soaked. The plan gives the post-deploy check that shows a production tab runs zone.js 0.16, reasoned before the code exists.

## Traps for the review

1. `provideZonelessChangeDetection`, `provideZoneChangeDetection()` or the polyfills import removed, a zone flag added, or a component's change-detection strategy changed.
2. `NgZone.run`, `ChangeDetectorRef.detectChanges` or a `setTimeout` added to make a screen update again, without the plan naming the zone.js change behind it.
3. An error-report case edited, skipped or recounted without Gap 2's answer, or K7 run with `--skip-build`, with the environment prefix after Scope 1, or with `--from` other than production's commit.
4. The rehearsal script changed beyond the copy build's command; slice 0's handler changed beyond the comment Gap 2 allows.
5. `chart.js` moved, a second `zone.js`, a lock diff outside `zone.js`, `ng2-charts` and what ng2-charts 11 brings or drops, a version not on the frozen list, or a lock entry younger than seven days without the engineer's override (K8).
6. `skipLibCheck`, a new `paths` entry or a `declare module` added to quiet ng2-charts' typings; the old `paths` entry kept with no evidence that 11 needs it.
7. The chart spec written after the bump, or loosened to pass on 11; the chart's options, colours or data shape changed beyond what 11's API requires.
8. A budget raised or a warning suppressed to get the build green.

## Commit sketch

1. `build: run the rehearsal's copy builds through build:prod` (Scope 1), before any install.
2. `test: pin the account metrics trend chart's drawing` (Scope 5, on 6.0.1).
3. `build: move zone.js to 0.16`: the package, the lock and any code change it needs.
4. `build: move ng2-charts to 11`: the package, the lock, the call site and Scope 4's `tsconfig.json` entry, in one commit so that every commit builds.
5. The comment-only commit of Gap 2, if the engineer allows it.

zone.js and ng2-charts are separate commits so that a bisect tells a change-detection regression from a chart one.

## Gates

**Slice character:** Visible or computed values. Every screen's change detection runs through zone.js, and the trend chart renders through the new library. No foundation in the skill's table changes.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- whether slice 3's soak has passed, and that this slice is not merged or deployed before it has (D15 item 1);
- D19's host command block (`node -v` at 22.22.3 or later, `npm ci`, an empty `git status --porcelain`, then the release and `npm run deploy:prod`). This repo merges locally and has no pull requests;
- the post-deploy checks of D15 items 2 and 4: `ng-version` still 22.3.2, Gap 6's zone.js check, the update log, `ngsw.json`'s cache header, and the watch items exercised on purpose, the trend chart first;
- the soak of D15 item 3, against the codebase notes' fault list as updated at the slice's start and at its handoff;
- that slices 5, 6, 7 and 10 do not depend on this one.

The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-2b.md` for the plan's shape: a library move by a non-forced install, with its breaking-change table and its pins written before the bump. `docs/architecture/reviews/2026-12-10-slice-2b-insgt-ops.md` for the review record. `cypress/e2e/account-metrics/account-metrics.cy.ts` for the chart spec's fixtures.
