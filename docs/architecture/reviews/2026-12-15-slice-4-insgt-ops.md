# Review record — dependency upgrade slice 4, insgt-ops

**Date:** 2026-12-15
**Branch:** `chore/dependency-upgrade-slice-4`, base `c9695e67` (`main`, release 9.74.0, which production runs). Round 1 reviewed `c9695e67...3394f5a0`; round 2 reviewed `c9695e67...5f0c98f9`. Final HEAD `1641796b`.
**Skill:** `predeploy-review-angular`, with the Codex step run on a `git archive` copy of each reviewed SHA
**Rounds:** two. Round 1 raised one finding, Codex's, which Claude had missed: the chart spec's painted-pixel check passed on the axes and legend alone, and the in-place update case could not see a skipped `update()`. It was verified and fixed in this slice, folded into the spec commit, with a plan change in the platform repo (`3679b2c`). Round 2 confirmed nothing new in the rest of the diff and raised one more finding against the same spec, again Codex's: B5 passed when Chart.js skipped the layout on update. It was verified and fixed after round 2, within the review process, by the same route (platform `5f563cd`). That fix was not read by a third round, which is the engineer's call. No finding is open.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `3394f5a0` (7 files) | `5f0c98f9` (7 files) |
| Claude | §2–§5 of the skill and the prompt's eight traps, finished before Codex's output was read | the fix against the whole diff |
| Model, effort | `gpt-6-astra`, `max`, as the session header printed it (`codex exec` 0.175.0) | the same |
| Sandbox | `danger-full-access` on a copy: `git archive` of the reviewed SHA, with `node_modules` hard-linked from a copy installed by `npm ci`, no `.git` and no untracked file. The base at `c9695e67` with its own `node_modules`, the diff, the commit list, the plan, the prompt, the design document and the codebase notes sat beside it. The brief told it to modify nothing and to run no build, install, test, git or network command | the same at `5f0c98f9`, with the diff since round 1 added and a request to test whether the fix can pass without the series drawn or the chart laid out again |
| Time | 19:34:18–19:39:42 UTC | 19:50:23–19:56:32 UTC |
| Tokens | 178,913 | 188,795 |
| Copy after | the 2,940 files outside `node_modules` unchanged (sha256 manifest before and after) | the same 2,940 files unchanged |
| Real tree after | HEAD `3394f5a0`, status empty | HEAD `5f0c98f9`, status empty |

The copy was a `git archive`, not a worktree, because the working tree holds untracked files that must not be sent to a reviewer: the registry setting (`.npmrc`) and the Cypress credentials (`cypress.env.json`).

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C1 | codex | should-fix | `cypress/e2e/account-metrics/account-metrics.cy.ts:379` (lines at `3394f5a0`): `expectPainted` counts any non-transparent pixel, axes and legend included, so a plugin returning `false` from `beforeDatasetsDraw` would leave B3 green with no series drawn. B5 (`:321`) cannot see a skipped `update()`: ng2-charts assigns the new configuration before calling it, so `chart.data` and the unchanged id still match and the old drawing satisfies `expectPainted` | **Agree; fixed in this slice.** Verified in the sources: Chart.js 4.5.1 skips the datasets when a `beforeDatasetsDraw` plugin returns `false` (`dist/chart.js:6117–6122`), and ng2-charts 11.0.0 writes data, plugins and options into `chart.config` (`fesm2022/ng2-charts.mjs:94–106`) before `update()` calls `chart.update` (`:126–130`). The fix adds `expectSeriesDrawn` (`:406`, lines at `1641796b`). It requires the turnaround dataset's laid-out point count (`getDatasetMeta(...).data`), which only `update()` refreshes, to equal the trend's length. At each point's centre, scaled by `currentDevicePixelRatio`, the pixel must be in colour: alpha above 0 and a channel spread above 40. Gridlines, axes and legend text are grey. B3 calls it with 6 points, and B4's second chart and B5 with 3. Every other metric in both fixtures is null, so only the turnaround line can colour those pixels. Folded into the spec commit by a cherry-pick rebuild (then `df0e2513`, now `41babfc1`); the rebuilt HEAD's tree equals the fixed tree, and commits 1, 3, 4 and 5 keep their patch-ids |

The fix's loop, each run on the full chart spec in Electron:

- Green at `3394f5a0` with the fix: 14 passing.
- Break (a), `withDefaultRegisterables({ id: 'slice4DeliberateBreak', beforeDatasetsDraw: () => false })` at `account-metrics.ts:207`: 11 passing and 3 failing (B3, B4 and B5), each at `turnaround point 0 drawn in colour (rgba 0, 0, 0, 49): expected false to equal true`. The painted check passed. Restored; `cmp` equal.
- Break (b), the first chart's `update` replaced with a no-op before B5 sets the state: 13 passing and 1 failing (B5), at `turnaround points laid out: expected [] to have a length of 3 but got 0`. Restored; `cmp` equal.
- Green on ng2-charts 6.0.1 and zone.js 0.15.1, with the `c9695e67` copy served and the fixed spec copied in: 14 passing.

Claude's nit, kept: B4's second account (85) loads its account page from the dev API, with only its two metrics endpoints stubbed. That follows the file's existing pattern for account 88.

## Round 2

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C2 | codex | should-fix | `cypress/e2e/account-metrics/account-metrics.cy.ts:404` (lines at `5f0c98f9`): B5 can still accept a stale layout. Chart.js builds the point array before `_updateLayout`, and goes on updating and drawing the datasets when a `beforeLayout` hook cancels the layout. A hook registered after the first render lets B5 draw its three new points against the previous six-month axis. The data, labels, point count and coloured pixels all pass while staff would see the points against the wrong months | **Agree; fixed in this slice, after round 2.** Verified in Chart.js 4.5.1: `update()` builds the elements (`dist/chart.js:5934`) before `_updateLayout` (`:5938`), which returns early when `beforeLayout` returns `false` (`:6001–6006`), and then updates the datasets (`:5944`) against scales that were not rebuilt. ng2-charts 11's in-place branch assigns its own empty plugin list over `chart.config.plugins` (`fesm2022/ng2-charts.mjs:100–102`), which keeps a pushed entry. The fix adds `expectMonthAxis` (`:426`, lines at `1641796b`): the x axis's tick labels deep-equal the three months, and its `[min, max]` is `[0, 2]`. B5 calls it. Folded into the spec commit (`41babfc1`) by a second cherry-pick rebuild; the tree equals the fixed tree, and commits 3, 4 and 5 keep their patch-ids. The skill allows fixing a clear in-scope finding within the review process; a third round to read the fix is the engineer's call |

The fix's loop:

- Green at `5f0c98f9` with the fix: 14 passing.
- Break (c), `{ id: 'slice4StaleLayout', beforeLayout: () => false }` pushed onto the first chart's `config.plugins` before B5 sets the state: 13 passing and 1 failing (B5), at `month axis labels: expected [ Array(6) ] to deeply equal [ Array(3) ]`. Every earlier B5 assertion passed, which is C2's claim shown. Restored; `cmp` equal.
- Green on ng2-charts 6.0.1 and zone.js 0.15.1, with the `c9695e67` copy served: 14 passing.

Claude on round 2: no finding. The series check reads the laid-out points, which only `update()` refreshes. Every metric but turnaround is null in both fixtures (`emptyRollup`, `:6–11`, spread at `:25–30` and `:70–72`), so only that line can colour the pixels at its points. Claude did not see C2.

## Checked and clean

- **Trap 1.** `src` changes only in `honeybadger-error-handler.ts`, and only in comment lines. `provideZoneChangeDetection()` and the polyfills import are unchanged, no zone flag is set, and no component's strategy changed.
- **Trap 2.** No `NgZone.run`, `detectChanges` or `setTimeout` is added anywhere in the diff.
- **Trap 3.** `error-report.cy.ts` changes in comment lines only; its 8 cases are unedited and passed 8 of 8 at every reading. K7 ran with `--from c9695e67`, no `--skip-build` and no prefix after commit 1.
- **Trap 4.** The rehearsal script's diff is the copy build's command (`:226`) and the removal of the `ng` constant it left unused. The handler changes only in its comment.
- **Trap 5.** `chart.js` 4.5.1; one `zone.js`; the lock differs from the base in four entries only: the root, `zone.js`, `ng2-charts` and the new `es-toolkit`. K8: 96.7, 70.1 and 32.2 days before the cutoff.
- **Trap 6.** No `skipLibCheck`, no new `paths` entry and no `declare module`. The old entry is deleted, and both `tsc` programs exit 0 without it.
- **Trap 7.** The spec commit precedes both bumps and passed on 6.0.1 before them. After each review fix it passed on 6.0.1 again; the fixes only add assertions. Nothing in the chart's options, colours or data changed: the call site is untouched.
- **Trap 8.** `angular.json` is untouched, so no budget moved; the build gives the base's 10 warnings.
- **State layer, compliance.** No state-layer file changed, so no Vitest spec was due. No alteration label, watermark or disclosure display is in the diff.

## Unverified

- Codex's runs executed no build and no test; the checks are the session's.
- That zone.js 0.16.3 behaves the same as 0.15.1 for the third-party callbacks the app relies on (Google Maps and Places, Uppy, ng2-file-upload, Stripe, the calendar's drag) rests on the full Cypress run and the CHANGELOG reading. The engineer's K6 smoke walks those surfaces (A11).

## Evidence

Run record and evidence: `/tmp/slice-dependency-upgrade-slice-4/`, backed up at `~/.claude/slice-backups/dependency-upgrade-slice-4/`. Codex's outputs are `evidence/codex-review-round-1.md` and `evidence/codex-review-round-2.md`. The fixes' runs are `evidence/c1-green-head.log`, `break-c1a-datasets-draw.log`, `break-c1b-skipped-update.log` and `c1-green-6.0.1.log` (C1), and `c2-green-head.log`, `break-c2-stale-layout.log` and `c2-green-6.0.1.log` (C2). The rebuilds' hashes are `rebuild-old-hashes.txt`, `rebuild-new-hashes.txt`, `rebuild2-old-hashes.txt` and `rebuild2-new-hashes.txt`.

At `1641796b` (`evidence/final-summary.log`): lint 0 findings (951 `.ts`, 242 `.html`); unit 698 in 49 files; both `tsc` runs exit 0; build 2.80 MB with 10 warnings; K3 as the design's §6.0 reads; K2: the reinstall is up to date, the lock byte-identical, and `npm ci` on a copy exits 0; K4 `ERESOLVE`; K7 `--from c9695e67` with no prefix 3 of 3, build B's 168 chunks all in the pattern; `error-report` 8 of 8; Cypress 70 specs, 512 of 512.
