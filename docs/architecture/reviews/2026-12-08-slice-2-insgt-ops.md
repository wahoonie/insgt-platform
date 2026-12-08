# Review record — dependency upgrade slice 2, insgt-ops

**Date:** 2026-12-08
**Branch:** `chore/dependency-upgrade-slice-2`, base `bf42c287` (`main`, production's commit), final `edbac34a`. Round 1 reviewed `bf42c287...0dfbc6bc`; round 2 reviewed `bf42c287...edbac34a`.
**Skill:** `predeploy-review-angular`, with the Codex step run in a detached worktree at each reviewed SHA
**Rounds:** two. Round 1 raised one finding in scope, a stale comment, fixed in `edbac34a`. Round 2 read the whole diff again and raised nothing. No finding is open. The final Cypress run's one failure is the recorded race, read under the engineer's reading of 2026-12-08 (*Evidence*).

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `0dfbc6bc` | `edbac34a` |
| Claude | §2–§5 of the skill, finished before Codex's output was read | the same, over the whole diff; the only change since round 1 is `edbac34a` |
| Model, effort | `gpt-6-astra`, `high`. Not `max`: a regression here is undone by a one-command rollback of a static build (D15), and no stored data or API changes | the same |
| Sandbox | `danger-full-access` in a detached worktree at `0dfbc6bc` (bubblewrap cannot run in this container; the probe chose worktree mode). The brief told it to write nothing and gave it the diff, a package-by-package lock summary, the plan, the design, the codebase notes and the prompt's ten traps | the same, at `edbac34a` |
| Time (UTC) | 17:07 → 17:11 | 17:12 → 17:16 |
| Tokens, commands | 154,483; 31 | 183,078; 37 |
| Worktree and real tree after | worktree at `0dfbc6bc`, status empty; the real tree's branch and HEAD unchanged, status empty; `tar -d` against a backup taken before the run: no difference. Worktree removed | the same, at `edbac34a`. Worktree removed |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | claude | nit | `vitest.config.mts:4–5` says `ng build` uses the `@angular-devkit/build-angular:application` builder. `f69e450a` removed that package, so the comment names a builder the repo no longer has | **Fixed** in `edbac34a`, a commit of its own after the builder move, because a hand edit inside the migration's commit is the prompt's trap 1. The comment's other claims were checked against `@angular/build` 21.2.31: the dev server still starts Vite with `configFile: false` (`src/builders/dev-server/vite/server.js:143`), and `angular.json` has no test target. Lint 0, unit 654, build 2.77 MB with 10 warnings at `edbac34a` |
| 2 | claude | nit | `src/main.ts:11` reads `{ applicationProviders: [provideZoneChangeDetection()], }`, with a stray trailing comma and space | **Already intentional.** It is `bootstrap-options-migration`'s output, which Scope 1 keeps as the schematic wrote it; trap 1 forbids a hand edit in that commit, and `src/main.ts` matches trial 2's hash. Lint passes it |
| 3 | claude | nit | `package.json` has no final newline | **Already intentional.** `use-application-builder` wrote it that way, and the file's sha256 is the one the plan pinned (condition 2). Recorded in design D17, v10 |

Codex: "No actionable findings survived the requested standard." Its remaining uncertainty: live Google Places behaviour inside the dialog, QR-code scanning, disclosure and Fair Housing rendering, and the production soak. None is a finding. The first two are on the engineer's K6 list (A10). The slice changes no template, so no disclosure or Fair Housing display changes. The soak is slice 1's, reported by the engineer (Q9).

## Round 2

No finding. Claude read the whole diff again; the only change since round 1 is `edbac34a`'s comment, and its other claims were checked (round 1, finding 1). Codex: "No actionable findings survived the review standard." Its remaining uncertainty: live Google Places behaviour inside dialogs, cross-browser overlay rendering, and the production soak. These are the engineer's K6 list (A10), D15 item 2's production check, and slice 1's soak (Q9). None is a finding.

## Checked and clean

- **The prompt's ten traps.**
  1. No hand edit inside a schematic's commit. `b852fc7b` holds the hop's lock, `package.json`, `tsconfig.json` and `src/main.ts`, each equal to trial 2's sha256. `f69e450a` holds the migration's three files, with the lock equal to the plan's `674859946f…`. The hand edits that follow each one are commits of their own (`57cdb98c`, `23e06d09`, `edbac34a`). The control-flow migration's commit was dropped whole (trap 10).
  2. `outputPath` stays flat. K3 at the final HEAD gives the 4 `CONTROL` and 5 `UNHASHED` files, no `dist/browser/`, no inline `<script>` and one `onload`. `ngsw-worker.js` is not patched.
  3. `provideZoneChangeDetection()`, not zoneless. `src/polyfills.ts` and `angular.json`'s polyfills are unchanged, and zone.js stays 0.15.1 under `~0.15.0`.
  4. `OVERLAY_DEFAULT_CONFIG` with `usePopover: false` is Gap 4's answer (a), as the engineer chose it (Q2). No z-index or other overlay change.
  5. Only `prefer-control-flow` is turned off, with its comment citing D9 and D18. No spec is skipped or loosened. The two touched specs gain assertions, and no `.only`, `.skip` or `xit` is added. No budget changes (`angular.json`'s diff is the three builder names). The Cypress failure is read under the engineer's reading of 2026-12-08, not passed as the race on sight.
  6. Every version is on the frozen list (A1). K8: 160 lock entries added or changed, none published after 2026-11-30T18:06Z. The lock's change is 41 added, 119 changed and 375 removed entries. The removals are led by the old builder's tree: `@angular-devkit/build-angular`, `build-webpack`, webpack, `webpack-dev-server` and the Babel plugins. At both commits that write it, the lock is the plan's trial lock, which the engineer approved at the gate.
  7. One forced install for the hop and one for the builder migration (Q5). `@angular/google-maps` is on the one command line at 21.2.14.
  8. The rehearsal script and spec change in `03332b8c` only, under the ban the engineer lifted for that commit (Q3). Every K7 run since that commit built afresh, with `--from bf42c287` and without `--skip-build`.
  9. **angular-fontawesome 4.0.0 handles a missing icon exactly as 3.0.0 does.** With Angular 21's `debugName` arguments set aside, the two `fesm2022/angular-fontawesome.mjs` files differ in two lines. Both are error strings in `fa-layers-counter` and `fa-layers-text`. `renderedIconHTML` is still a `computed` (`:293`), and it still throws for an undefined icon (`:93`) and for a name the library lacks (`:329`). The slice changes no icon, template or `icon.module.ts`, so slice 1's trace of every name still holds.
  10. No `.html` file changes, and no inline template gains an `@if`, `@for` or `@switch` (A9). The control-flow migration's commit was dropped whole, by `git reset --soft` and `git apply -R --index` of the saved patch, and the four files were checked against the trial's hashes.
- **Out of the diff.** No NgRx, state-layer, API-model, lazy-route, OnPush or signals change, so no Vitest change was needed. No AB 723 or Fair Housing display change. `@HostListener` loses `['$event']` on two handlers that take no argument (`app.component.ts:47,52`), which Angular 21's host-binding type check rejects.

## Evidence

The reviewed SHA is the final insgt-ops HEAD: the write-back changes only the platform repo. Every check ran at `edbac34a`, against `bin/dev api ops sidekiq` serving the tree (`/tmp/slice-dependency-upgrade-slice-2/evidence/final2/`):

- lint exit 0, 0 findings, 945 `.ts` and 242 `.html`; the planted pair exits 1 with both named; with `prefer-control-flow` on, 1102 findings, all that rule;
- 44 files and 654 unit tests; `build:prod` exit 0, 2.77 MB, 10 warnings;
- `npm ls --all` exit 0; a non-forced reinstall and `npm ci` on a copy, each exit 0 with the lock `674859946f…` unchanged;
- A1 at the frozen versions; K3 as at slice 1, with the unhashed-file `find` run under `-regextype posix-basic`; K4 `ERESOLVE`, exit 1; K8: 160 entries, none younger than seven days;
- the update rehearsal from `bf42c287`, 3/3 (reload 40 s, open tab 302 s, reverse 302 s), and the error-report rehearsal 8/8, each built afresh;
- Cypress: 67 specs, 496 tests, 495 passing; Cypress exit 1, `xvfb-run` exit 0. The failure is `floorplan-list.cy.ts:81`. Run alone 8 times: 4 passed (runs 3, 5, 6, 8); runs 1 and 4 failed at `:134`, run 2 at `:147` and run 7 at `:81`, each with the recorded text.

**The one Cypress failure is the recorded race.** At `0dfbc6bc` the full run also failed at `floorplan-list.cy.ts:81`: the floor-plan card is not visible, "clipped by one of its parent elements". The prompt's one-re-run rule took a STOP on it, because the spec failed again alone, at `:134`. The engineer then replaced that rule (2026-12-08): run the spec alone 8 times, and read it as the race if at least 2 pass and every failure is at `:81`, `:134` or `:147` with the recorded text. At `0dfbc6bc`, 4 of 8 passed: runs 1 and 5 failed at `:134` and runs 2 and 4 at `:147`, each with the recorded text. At `edbac34a`, 4 of 8 again, as above. Design K1, v10, makes the reading the rule for later slices until the race is fixed.

Logs are under `/tmp/slice-dependency-upgrade-slice-2/evidence/final/` (`0dfbc6bc`: `35-cypress.log`, `38-floorplan-rerun.log`, `39-floorplan-alone-1.log` to `-8.log`), `…/evidence/final2/` (`edbac34a`, the same names without `38`) and `/tmp/slice-dependency-upgrade-slice-2/review/` (both Codex runs, their briefs and the lock summary).
