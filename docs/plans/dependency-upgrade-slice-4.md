# Dependency upgrade — slice 4 plan: zone.js 0.16 and ng2-charts 11

**Prompt:** `docs/plans/dependency-upgrade-slice-4-prompt.md` (platform `446556c`). **Design:** `docs/architecture/dependency-upgrade.md` v18. **Plan day:** 2026-12-15.
**Repo:** insgt-ops, `chore/dependency-upgrade-slice-4`, to be cut from `main` at `c9695e67` (9.74.0, production's commit). Not cut yet: nothing in the real tree has been touched (F1, answer 1).
**Status:** approved at the plan gate on 2026-12-15 with five answers and seven conditions (*Answered at the plan gate*, below); this revision folds them in.
**Plan review:** none. The slice is *Visible or computed values*, not a foundation, and the design behind it is reviewed.

Every trial below ran on rsync copies of the tree in the session scratchpad, each with its own `npm ci` for linux, never in `/workspace/apps/insgt-ops`. Evidence files are in `/tmp/slice-dependency-upgrade-slice-4/evidence/`.

## Survey findings

- **F1 — The real tree cannot run the checks as it stands.** `node_modules` was installed from the Mac at 14:54 UTC today, for the deploy: `ls node_modules/@rolldown node_modules/@esbuild` lists `binding-darwin-arm64` and `darwin-arm64` only. Inside the container `localhost:4300` and `:3000` are closed, and `host.docker.internal:4300` and `:3000` are open, so servers are running on the host from that tree. The prompt's Prerequisite 2 starts with `npm ci`, which would replace the Mac's binaries under those servers. Not done before the gate; answer 1 settles it.
- **F2 — The base, on a copy.** `c9695e67`, lock `8f532153…`, identical to the tree's (`cmp`). Lint exit 0, 0 findings over **951 `.ts` and 242 `.html`**; unit **49 files, 698 tests**; both `tsc` programs exit 0; `CI=true npm run build:prod` exit 0, **2.80 MB** initial (603.71 kB transfer), **10 warnings**, the recorded three budget and seven `is not ESM` lines; 168 chunks, all `chunk-[A-Z0-9]{8}.js`; `polyfills-*.js` 34.59 kB. These match the prompt's Prerequisite 3. They are a copy's reading, not the real-tree baseline: Cypress, K4, the planted trio and K7 have not run (F1).
- **F3 — zone.js 0.15.1 → 0.16.3 changes neither error-reporting behaviour, by source.** `fesm2015/zone.js`, which `import 'zone.js'` resolves to in both versions:

  | What | 0.15.1 | 0.16.3 |
  | :-- | :-- | :-- |
  | `DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` read with `!== false` | `:2305` | `:1897` |
  | the drain throws the original when `throwOriginal` | `:2324–2329` | `:1915–1920` |
  | `throwOriginal` set | `:2477–2481` | `:2039–2041` |
  | `findPromiseRejectionHandler`, reading `findEventTasks(global, evtName)` | `:2263–2285` | `:1858–1876` |
  | `handleUnhandledRejection` | `:2337–2346` | `:1927–1936` |

  The code is the same statement for statement. One line differs in `onUnhandledError`: 0.16.3 prints the long `Unhandled Promise rejection:` form only when `e.zone && e.task` are set as well as `e.rejection` (`:1904`; 0.15.1 `:2312` tested `e.rejection` alone). With `throwOriginal` the value passed is the app's own rejection, which has none of the three, so both versions print `console.error(e)`: the one line the rehearsal's out-of-zone case counts. The rehearsal is the proof; this is the reading.
- **F4 — zone.js's CHANGELOG, 0.16.0 to 0.16.3, against this repo.**

  | Entry | Applies? |
  | :-- | :-- |
  | 0.16.0 BREAKING: IE and non-Chromium Edge no longer supported; "remove legacy browser support" | No flag is set. `git grep -n -E "zone-legacy\|zone-flags\|__Zone_" -- src` prints only `src/polyfills.ts:26–41`, inside a comment block. zone.js also reads flags as `__zone_symbol__<name>` (0.16.3 `:511`, `:1897`), and that grep is case-sensitive and does not match them: `git grep -n -i "__zone_symbol__" -- src` prints two lines, both comments, `src/app/core/errors/honeybadger-error-handler.ts:41` and `src/polyfills.ts:36` (condition 6). `.browserslistrc` is not read by zone.js |
  | 0.16.0 Jasmine 6, `waitForAsync`, auto-ticking `fakeAsync`, jest proxy-zone message, jasmine global-error patch | No. Vitest runs plain, with no `zone.js/testing` (`git grep -n "zone" -- vitest.config.mts` prints nothing) |
  | 0.16.1 `Promise.try` passthrough | Additive |
  | 0.16.2 Vitest patching in `zone.js/testing`; draining microtasks in `Promise.then` "through flag" | No: not imported; the flag is unset |
  | 0.16.3 "preserve accessor and non-enumerable event listener options" | Applies everywhere `addEventListener` takes an options object. A fix; K6 and the full Cypress run are the check |
  | 0.16.3 null handle in refreshable timers; Vitest `describe`/`it` currying; `__proto__` hardening; `__Zone_symbol_prefix` validation; "avoid type error on custom object rejection with rejection property" | The last is F3's one-line difference. The prefix is unset here. The rest do not apply |

  0.16.4 (2026-12-09T23:05Z) adds a `types` condition to subpath exports, punctuation in event names during node cleanup, and Node's async context in microtasks. It is past the cutoff (G1).
- **F5 — ng2-charts' release notes say nothing usable.** 7.0.0 "Angular 18 support"; 8.0.0 "Angular 19 support"; 9.0.0 "Added Angular 20 support,"; 10.0.0 "Migrate to es toolkit (#2025)", "Alex migrate to 21 (#2024)" and two README lines; 11.0.0 "migrated to angular v22 support". No line is marked breaking, and the repository has no CHANGELOG (dropped in 6.0.0, #1805). Read on GitHub's release pages on 2026-12-15. So the comparison is the two tarballs' `fesm2022/ng2-charts.mjs` and typings:
  - *Same:* the exports `BaseChartDirective`, `provideCharts`, `withDefaultRegisterables`, `ThemeService`, `NG_CHARTS_CONFIGURATION`; the selector `canvas[baseChart]`; the seven inputs and two outputs; `ngOnChanges`; `Chart` created and updated in `runOutsideAngular`. Not signal inputs, and nothing zoneless.
  - *Changed:* constructor injection became `inject()`. `ctx` is `CanvasRenderingContext2D | null` and `render()` may return `undefined` (SSR guards). A `[legend]` change now replaces `chart.options` and updates.
  - *Changed, with the same result here:* `merge` comes from `es-toolkit` 1.x, not `lodash-es`. 6.0.1 builds the options as `merge(handlers, themeOverrides, options, { plugins: { legend: { display: this.legend } } })` (`:128–147`), and 11.0.0 as `[handlers, themeOverrides ?? {}, options ?? {}, { plugins: { legend: { display: this.legend } } }].reduce(merge, {})` (`:153–177`). This repo never binds `[legend]`, so the last object carries `display: undefined`. Both libraries assign an undefined source value when the destination lacks the key: lodash in `lodash-es/_assignMergeValue.js:14–15`, es-toolkit in `dist/object/merge.mjs` (`else if (targetValue === void 0 || sourceValue !== void 0) target[key] = sourceValue`). So 6.0.1 already produces `plugins.legend = { position: 'bottom', display: undefined }`, and 11.0.0 produces the same. Run with the component's real options (`account-metrics.ts:92–109`): the two results are deep-equal, and so are the two `provideCharts` merges (`merge-compare.mjs` and `evidence/merge-compare.log`, `options deep-equal: true`). Chart.js 4.5.1 resolves an undefined option to the next scope's value (`dist/chunks/helpers.dataset.js:1939–1949`, `_resolve` skips `undefined`), so `display` is `true` on both. *The first version of this plan said lodash skips the undefined value; that was wrong (condition 1).*
  - *The `paths` entry:* 6.0.1's `lib/ng-charts.provider.d.ts:3` imports `DeepPartial` from `chart.js/dist/types/utils`. 11.0.0's `types/ng2-charts.d.ts` declares its own `DeepPartial` and imports only `chart.js` (`grep -rn "chart.js/dist"` over the tarball prints nothing).
  - *§3.2's v13 rule:* 11.0.0 is compiled with Angular 22.1.6 and imports nothing core 22 removed; the trial build is the proof. `@angular/cdk` is a peer it never imports.
- **F6 — The call site needs no change.** `account-metrics.ts:22`, `:206–207` and `account-metrics.html:127–132` compile unchanged on 11.0.0. The component is OnPush (`:205`), signal-driven, and builds a new `chartData` object per load (`:251–267`), which `ngOnChanges` sees as a changed `[data]`.
- **F7 — The trial (trial 1: one command; trial 2: the commit order).** Cutoff `2026-12-08T15:00:00Z`.
  - `npm install zone.js@0.16.3 --save-prefix='~' --before=…` then `npm install ng2-charts@11.0.0 --before=…`: both exit 0, unforced. `package.json` reads `"zone.js": "~0.16.3"` and `"ng2-charts": "^11.0.0"`. One command with `zone.js@~0.16.3` also resolves, but npm writes `^0.16.3`; the two locks differ in that one line.
  - The lock changes in four entries: the root, `node_modules/zone.js` (0.16.3), `node_modules/ng2-charts` (11.0.0) and a new `node_modules/es-toolkit` (1.53.2). `chart.js` stays 4.5.1 and `lodash-es` 4.17.23. A second, unforced install reports "up to date". `npm ls --all` exit 0, no `invalid` or `missing`.
  - After the zone.js install alone, `tsc -p src/tsconfig.app.json` exits 0, so commit 3 type-checks on its own.
  - At the end state, with the `paths` entry deleted: both `tsc` programs exit 0; unit 49 files, 698; lint exit 0; build exit 0, 2.80 MB (604.08 kB transfer), 10 warnings, 168 chunks all in the pattern, one inline script, the 4 control and 4 unhashed files. `polyfills-*.js` is 35.88 kB against 34.59 kB.
  - Trial locks: `trial2-after-zone-package-lock.json` `ed3575d8…`, `trial2-package-lock.json` `4000d3fd…`, in the run record's directory.
- **F8 — The rehearsal script.** `scripts/rehearse-update.mjs:227` is the only bare `ng build`. The tree's build (`:213`) and `--from`'s build A (`:197`) already run `npm run build:prod`. After the change the `ng` constant at `:52` has no user.

## Gaps pinned

- **G1 — Versions, frozen (D22, K8). Cutoff `2026-12-08T15:00:00Z`.**

  | Package | Taken | Published | Written as |
  | :-- | :-- | :-- | :-- |
  | `zone.js` | 0.16.3 | 2026-09-02T21:25Z | `~0.16.3` |
  | `ng2-charts` | 11.0.0 | 2026-09-29T12:07Z | `^11.0.0` |
  | `es-toolkit` (transitive, new) | 1.53.2 | 2026-11-06T09:29Z | — |

  zone.js keeps its tilde: the tilde range of D6's 0.16.3, newest release the cutoff admits. *Rejected:* waiting until 2026-12-16T23:05Z for 0.16.4 (the engineer's answer 2). §1.3 records 0.16.4 as a later pickup inside `~0.16.3` that is not free: its async-context fix changes `fesm2015/zone.js` on F3's path (the drain, `scheduleResolveOrReject`, and `microtaskDrainDone`, whose throw moves into `reportUncaughtPromiseError`, 0.16.4 `:1937`). Picking it up means F3's comparison redone and K7's error-report cases rerun. `es-toolkit` 1.54.0 (2026-12-11) is past the cutoff, and `--before` keeps it out.
- **G2 — zone.js against this repo:** F3 and F4. No code change. Both error-report cases are expected to pass unchanged, 8 of 8. If either goes red, that is a STOP for the engineer's decision, not an edit. The stale line citations move in commit 5 (answer 3b).
  *Zone-dependent surfaces for K6 (Acceptance 11):* the map (`/#/map`); the Google Places suggestions in the order-property dialog (`resource-property.component.ts:149`, `zone.run`); an ng2-file-upload upload (`s3-upload.service.ts:81`, `zone.run`): raw photos or a video; one Uppy floor-plan upload; a resize on `/#/schedules` and a drag on the scheduler calendar; the silent update check (`app-update.service.ts:148`), which K7 covers.
- **G3 — ng2-charts against the call site:** F5 and F6. No `src` change but the `tsconfig.json` entry, which is deleted with its comment (Scope 4).
- **G4 — The rehearsal.** `:227` becomes `run('npm', ['run', 'build:prod'], copy)`, and the unused `ng` constant goes. The copy has `package.json` and the symlinked `node_modules`, so the script resolves. `--from`'s build A already goes through `build:prod`. The symlink stays; K7's comparison is unchanged. All three cases run. The ban lifts for this commit alone (answer 3a).
  *Its red (condition 5).* No recorded run shows K7 failing at the base without the prefix: slice 3's record is of the optimizer's names on a tree build (its plan, F6) and of the script's bare `ng build` being read (its *Plan change after approval*), not of a rehearsal run. So before commit 1, at the base, `node scripts/rehearse-update.mjs --from c9695e67` runs once with no prefix, and build B must then hold chunk names outside `[A-Z0-9]{8}`. If every name matches there, commit 1 is unproven: STOP.
- **G5 — What proves the chart draws.** The spec reads the directive through Angular's dev-mode global, `win.ng.getDirectives(canvas)`, and takes its public `chart` property, which 6.0.1 and 11.0.0 both declare. The dev server is a development build, so the global exists. *Rejected:* `Chart.getChart`, because the app does not expose `Chart` on `window`; pixels alone, because they cannot tell a legend from a line. If `ng.getDirectives` is not reachable under Cypress, the fallback is pixels alone, and B1, B2, B4 and B5 return to the gate.
- **G6 — The deploy.** Runtime code ships: bumped, deployed and soaked. Post-deploy below.

## Approach and commits

**Before anything in the real tree (answer 1):** `host.docker.internal:4300` and `:3000` are probed and must both be closed; if either is open, STOP. Then `npm ci`, `bin/dev api ops` in the container, and Prerequisite 3's baselines, with condition 5's red run among them.

On insgt-ops `chore/dependency-upgrade-slice-4`, cut from `main` at `c9695e67`:

1. `build: run the rehearsal's copy builds through build:prod` — G4. Red at the base first (condition 5); proven at this commit by K7 with no prefix (A5).
2. `test: pin the account metrics trend chart's drawing` — B1–B5 in `cypress/e2e/account-metrics/account-metrics.cy.ts`, on 6.0.1, each with its deliberate break.
3. `build: move zone.js to 0.16` — F7's first command; `package.json` and the lock.
4. `build: move ng2-charts to 11` — F7's second command, with the `tsconfig.json` entry and comment deleted.
5. `docs: cite zone.js 0.16.3 in the error-reporting comments` — answer 3b. Comment lines only, in `src/app/core/errors/honeybadger-error-handler.ts` (`:40–43`) and `cypress/rehearsal/error-report.cy.ts` (`:141–142`, `:167–168`), each citation naming zone.js 0.16.3 with F3's lines. It is the last commit on the branch, and its diff goes into the verification report in full.

Platform `docs/dependency-upgrade-slice-4`, cut from `446556c` after `git merge-base --is-ancestor 2066cea 446556c` exits 0 (answer 4; it did on 2026-12-15, and it is run again at the cut; a failure is a STOP): this plan as its first commit, then the write-back: design v19 (§6.0 K7 without the prefix; §1.3's rehearsal row closed and 0.16.4 added as G1 words it; a §6.8), the codebase notes (*Error reporting*'s two zone.js entries at 0.16.3's lines; baselines for the next slice; *What slice 4 changed*), and the review record. Neither document carries the claim that lodash skips an undefined source value (condition 1).

**Contract impact:** none. **Model spend:** none.

## Spec plan

Existing specs change nowhere but `account-metrics.cy.ts`, which gains tests and loses none. Every case reads the directive as G5 says.

- **B1 — the chart holds the trend.** Six datasets labelled as `METRIC_CONFIGS` (`account-metrics.ts:69–76`), six labels `2025-06-01` … `2025-11-01`, and the turnaround dataset's data `[100, 120, 140, 180, 160, 200]` divided by 60. *Break:* the fixture's first month changed to 101.
- **B2 — the legend is shown, below the plot** (condition 2). `chart.legend.options.display` is `true` and `position` is `'bottom'`; `chart.legend.height > 0`; `chart.legend.top >= chart.chartArea.bottom`. `legendItems` is not asserted as the guard: Chart.js builds the labels before it looks at `display` (`dist/chart.js:8334–8335`), so there are 6 with the legend off too. *Break:* `[legend]="false"` bound on the canvas, which the `display` and `height` assertions each see. *(Plan change after the plan gate: this line first said `top` sees it too. It does not: with the legend off, Chart.js still lays out an empty legend box below the plot, so `top >= chartArea.bottom` holds (evidence `break-B2-top.log`, 14 passing). `top` guards placement instead, and a second break shows it: `position: 'top'` in the component's options, with the `position` assertion removed, fails at `top`, `expected 0 to be at least 259.6` (`break-B2-top-moved.log`).)* B2 is the legend pin across the merge change, which F5 shows is no change. A red B2 on ng2-charts 11 is a STOP with the cause found first (answer 5); no fallback is pre-approved.
- **B3 — the canvas is painted** (condition 3). The canvas has a non-zero backing size and `getImageData` over it holds a non-transparent pixel; a canvas of zero width or height counts as unpainted and is not passed to `getImageData`. *What it catches that B1 does not:* B1 reads the Chart instance's configuration, which is complete whether or not Chart.js drew anything. B3 fails when the instance holds its data and the canvas shows nothing: a zero-sized canvas, a context that was never obtained (11.0.0's `ctx` can be `null`), or a chart that was configured and never drawn. *Break:* a Chart.js plugin registered through the component's own provider, `withDefaultRegisterables({ id: 'slice4DeliberateBreak', beforeDraw: () => false })` (`account-metrics.ts:207`), which cancels every draw. The canvas stays in the DOM at full size and B1 stays green, because the datasets are unchanged; B3 fails at `painted pixels on the canvas: expected 0 to be above 0` (`break-B3-nodraw.log`). *(Plan change after the plan gate: the break first named here, the wrapper's `style="height: 320px;"` (`account-metrics.html:126`) set to `height: 0`, left B3 green, strike 1 on step 3. The wrapper keeps its 32 px of padding, and with its content height at 0 Chart.js falls back to its default 2:1 aspect ratio and draws a 1191×595 canvas below it (`b3-diagnostic.json`). The assertion is unchanged; the break changed.)* The earlier break, every `avg` null, is withdrawn: with a non-empty `monthlyTrend` the axes and legend still paint. If the zero-height break leaves B3 green, that is a strike on step 3, not a reason to loosen the assertion. *(Plan change after review round 1, Codex C1: painted pixels include the axes, gridlines and legend, so a chart that draws everything but its datasets passed B3. Chart.js skips the datasets when a `beforeDatasetsDraw` plugin returns `false` (`dist/chart.js:6117–6122`). B3 now also asserts that the series is drawn. The turnaround dataset has 6 laid-out points (`getDatasetMeta(...).data`), and at the centre of each point, scaled by `currentDevicePixelRatio`, the pixel is in colour: alpha above 0 and a channel spread above 40. Gridlines, axes and legend text are grey. The helper is `expectSeriesDrawn`. Second break: `withDefaultRegisterables({ id: 'slice4DeliberateBreak', beforeDatasetsDraw: () => false })` turns B3, B4 and B5 red at `turnaround point 0 drawn in colour (rgba 0, 0, 0, 49): expected false to equal true`, while the painted check passes (`break-c1a-datasets-draw.log`). The strengthened spec is green on 11.0.0 (`c1-green-head.log`) and on 6.0.1 (`c1-green-6.0.1.log`).)*
- **B4 — a second account's chart is a new chart, drawn from the second trend** (condition 4). From account 88's page the hash changes to a second account whose stubbed trend differs. `load()` first sets `loading: true` (`account-metrics.ts:278`), so the view model leaves `data` mode, `@if (vm.chartData)` removes the canvas, and the next response creates another. The spec asserts what that implies: the chart holds the second trend, and `chart.id` differs from the first chart's. So B4 pins `render()` on first change, twice, and the destroy between; it does not pin the update branch. If `chart.id` is unchanged, the canvas was not re-created, the reading above is wrong, and the plan is corrected before going on. *Break:* the second stub returning the first trend. *(Plan change after review round 1, Codex C1: the second chart also takes B3's series check, with 3 points.)*
- **B5 — a `[data]` change in place updates the same chart** (condition 4). This is the branch of `ngOnChanges` that changed (6.0.1 `:66–87`, 11.0.0 `:75–109`), and nothing in the app's own flow reaches it, since every load passes through `loading`. The spec sets the component's `state` signal to `{ loading: false, data: <second trend>, summary: null }` through `win.ng.getComponent`, then `win.ng.applyChanges`, so Angular's own change detection delivers the new `[data]` to the directive. It asserts `chart.id` unchanged, the datasets replaced by the second trend, and B3's painted check. `state` is `private` in TypeScript and reachable at run time. *Break:* the second state carrying the first trend. If the signal cannot be reached this way, B5 returns to the gate; it is not dropped. *(Plan change after review round 1, Codex C1: B5 could not see a skipped `update()`. ng2-charts assigns the new data into `chart.config` before it calls `update()` (11.0.0 `:94–106`, `:126–130`), so `chart.data` holds the second trend whether or not the chart was laid out again. B5 now also takes B3's series check with 3 points, which reads the laid-out points rather than the data. Second break: the first chart's `update` replaced with a no-op before the state is set. B5 goes red at `turnaround points laid out: expected [] to have a length of 3 but got 0` (`break-c1b-skipped-update.log`).)* *(Plan change after review round 2, Codex C2: B5 still accepted a stale axis. Chart.js builds the new points before it lays out the chart (`dist/chart.js:5934`, `:5938`). `_updateLayout` returns early when a `beforeLayout` plugin returns `false` (`:6001–6006`), and the datasets are then updated and drawn against the old scales (`:5944`). The new data, the point count and the coloured pixels all pass while the line sits on the previous trend's months. B5 now also asserts the month axis: its tick labels are the three months and its range is `[0, 2]` (`expectMonthAxis`). Third break: a `beforeLayout: () => false` plugin pushed onto the first chart's `config.plugins` before the state is set. ng2-charts' in-place branch assigns its own empty plugin list over that array, which keeps the pushed entry. B5 goes red at `month axis labels: expected [ Array(6) ] to deeply equal [ Array(3) ]`, with every earlier B5 assertion passing (`break-c2-stale-layout.log`). The spec is green on 11.0.0 (`c2-green-head.log`) and on 6.0.1 (`c2-green-6.0.1.log`).)*
- **Existing, unchanged:** the no-data cases (`:106`, `:195`), where the canvas does not exist.

## Coverage table

| Row | Requirement | Proof | Type |
| :-- | :-- | :-- | :-- |
| S1 | Copy builds through `build:prod` | K7 with no prefix: at the base, build B holds names outside the pattern (the red, condition 5); at commit 1, 3 passing and build B's chunks all in the pattern | check — §1.3, K7 |
| S2 | zone.js 0.16.3 | `npm ls zone.js`; K1 | check — the build |
| S3 | ng2-charts 11.0.0 | `npm ls ng2-charts`; B1–B5 at HEAD | check — the build |
| S4 | `paths` entry deleted | `git grep -n "chart.js/dist" -- tsconfig.json` empty; A7 | check — the build |
| S5 | The chart spec | B1–B5 | spec |
| S6 | Write-back | design v19 and the notes, by commit | document |
| A1 | Frozen versions | `npm ls …` prints G1's, one `zone.js`, `chart.js` 4.5.1 | check — D22 |
| A2 | K2 | `npm ls --all`; reinstall leaves the lock byte-identical; `npm ci` on a copy | check — K2 |
| A3 | K1 | lint 0 over 951 / 242; unit ≥ 698; build exit 0, 10 warnings; Cypress 70 specs, 507 plus B1–B5's tests | check — K1 |
| A4 | K3, 2.80 MB, polyfills size | the K3 commands at HEAD | check — K3 |
| A5 | K7 `--from c9695e67`, no prefix, at commit 1 and at HEAD; error report 8 of 8 | the two commands, twice | check — K7 |
| A6 | Chart spec green on 6.0.1 and at HEAD, unedited between | `git log` over the spec; both runs | spec |
| A7 | Both `tsc` programs exit 0, no `skipLibCheck` | the commands | check — the build |
| A8 | K4 | `overrides` removed on a copy → `ERESOLVE` | check — K4 |
| A9 | K8 | G1's table against the final lock diff | check — K8 |
| A10 | Diff scope | `git diff --stat <base>..HEAD` lists `package.json`, `package-lock.json`, `tsconfig.json`, `scripts/rehearse-update.mjs`, `cypress/e2e/account-metrics/account-metrics.cy.ts`, and commit 5's two files, `src/app/core/errors/honeybadger-error-handler.ts` and `cypress/rehearsal/error-report.cy.ts` (answer 3b) | check — the prompt |
| A11 | K6 smoke | G2's list with URLs | engineer |
| B1–B5 | as the spec plan | `account-metrics.cy.ts`, by description | spec |

11 Acceptance lines, 6 Scope items and 5 boundary cases: 22 rows.

## Post-deploy verification

Reasoned before the code exists. In a production tab unless stated:

1. `document.querySelector('[ng-version]').getAttribute('ng-version')` → `'22.3.2'`.
2. zone.js 0.16, two ways (condition 7). (a) In a current Chrome, `typeof Promise.try` → `'function'`. zone.js 0.16.1 and later pass the native method through to its own `Promise` (0.16.3 `:2323–2325`); 0.15.1 has no such line (`grep -n -F '"try"' fesm2015/zone.js` prints nothing), so there it is `'undefined'`. (b) `performance.getEntriesByType('resource').filter(e => /polyfills-/.test(e.name))` names one file, and its name is the one `ls dist` showed on the Mac before the deploy. The handoff gives that name.
3. The update log's last entry is `reloading` with `fromHash ≠ toHash`.
4. `curl -sI https://ops.insightphotos.net/ngsw.json | grep -i cache-control` → `no-cache`.
5. The trend chart on an account with completed orders: six lines, the legend below, the tooltip in hours and minutes; then an account with none: no chart.
6. G2's surfaces, the upload and the Places suggestions on purpose (D15 item 4).
7. Honeybadger: no fault outside the baseline list.

## Risks

- The three fix branches in 9.74.0 have never had a full Cypress run on Angular 22 in this container. The real-tree baseline is their first; a failure there is a STOP that is not this slice's doing.
- F3 is a source reading. Timing differences in 0.16 that no changelog line names would show first in Cypress or K7.
- The legend is not a risk of the merge change: F5's run shows the two versions build deep-equal options. B2 still pins it, and a red B2 on 11 is a STOP with the cause found first, because by F5 it would mean something this plan has not read.
- B4 and B5 reach the directive and the component through Angular's dev-mode global. They hold only against a development build, which the dev server is.

## Answered at the plan gate (2026-12-15)

The first version of this plan asked five questions. The engineer approved it with these answers and seven conditions.

- **Answer 1 — the real tree's `node_modules`: as proposed.** The host's ops and API servers are stopped. Before `npm ci`, `host.docker.internal:4300` and `:3000` are confirmed closed; if either is open, STOP.
- **Answer 2 — zone.js 0.16.3, written `~0.16.3`.** §1.3 records 0.16.4 as G1 words it.
- **Answer 3 — (a)** the ban lifts for commit 1 alone. **(b)** Commit 5 is allowed: comment lines only, last on the branch, each citation naming zone.js 0.16.3; its diff in full in the verification report; A10's list gains the two files.
- **Answer 4 —** `docs/dependency-upgrade-slice-4` is cut from `446556c`, after the ancestor check.
- **Answer 5 — no fallback.** A red B2 on ng2-charts 11 is a STOP, with the cause found first.

| Condition | Where it is met |
| :-- | :-- |
| 1 — F5 was wrong about lodash | F5 corrected, with the run; Risks; B2; *Unverified*; the write-back line under *Approach and commits* |
| 2 — B2's assertions | B2 |
| 3 — B3's break, and what B3 catches | B3 |
| 4 — which path B4 pins; an in-place case | B4 and the new B5 |
| 5 — S1's red | G4; S1's row |
| 6 — the `__zone_symbol__` grep | F4's first row |
| 7 — `Promise.try` | Post-deploy check 2 |

## Open questions for the engineer

None.

## Unverified

- Cypress, K4, the planted trio and K7 at the base (F1).
- G4's script change: read, not run.
- `win.ng.getDirectives`, `getComponent` and `applyChanges` under Cypress (G5, B5).
- That the zero-height break turns B3 red and leaves B1 green (B3), and that the component's `state` signal can be set through the dev-mode global (B5). Both are shown, or stopped on, in commit 2's loop.
- Chart.js's handling of `display: undefined` is read in its source (`helpers.dataset.js:1939–1949`) and not run in a browser; it is the same input on both versions (F5), and B2 runs it.
