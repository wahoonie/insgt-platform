# Dependency upgrade — slice 2b: angular-calendar 0.32 and date-fns 4, on Angular 21

**Prompt:** `docs/plans/dependency-upgrade-slice-2b-prompt.md` (platform `8ce69f4`, merged in `6024046`). **Contract:** `docs/architecture/dependency-upgrade.md` v13 and its codebase notes; the slice 3 plan's F5.
**Repos:** insgt-ops `chore/dependency-upgrade-slice-2b`, to be cut from `main` `4525d342`. Platform `docs/dependency-upgrade-slice-2b`, to be cut from `main` `6024046`. Both bases are recorded in the run record at the cut with their `git status --porcelain`.
**Gates:** after plan, after verification. **Slice character:** visible or computed values. No plan review: the gate table gives this row none, and the design behind it was reviewed.
**Status:** approved at the plan gate on 2026-12-09 as hashed (`a3b19086…`), with Q1–Q4 answered and two conditions (*Answers at the plan gate*). Changed on 2026-12-10 after review round 1, on the engineer's decision: the touch resize fix, B11 (*Plan change after review round 1*).

Evidence: `/tmp/slice-dependency-upgrade-slice-2b/evidence/` (the baselines, `00`–`08`) and the session scratchpad `/tmp/claude-1000/s/393205246618/scratchpad/`:
- `packs/`: the six tarballs at the frozen versions, unpacked (`npm pack`);
- `compare/`: `compare.cjs` (every date-fns call site under 2.30.0 and 4.4.0) with its output in UTC and in Pacific time, `geometry.cjs` and `geometry-break.cjs` (calendar layout under both trees), and the two read-only Rails runner scripts;
- `trial/`: an rsync copy of insgt-ops at `4525d342` (`ops/`), its base `package.json` and lock, the two install routes' results (`route1.*`, `route2.*`), and logs `t01`–`t12` plus the trial build's `t13` onward.

Cutoff `2026-12-02T10:00:00Z`, slice 3's.

## Scope and out of scope

As the prompt states them: Scope 1–5 and Out of scope 1–6. One collision with Scope 1: the single install command it names does not resolve (F3, Q1).

## Phase 0 — survey

### Prerequisites — checked

- **P1.** Design v13 is on the platform `main` (`6024046` merges `docs/dependency-upgrade-slice-3`). It has D7 in slice 2b, §3.2's corrected calendar row, row 2b in §6.1, and D15 item 1's 2b → 3 exception.
- **P2.** insgt-ops `main` is `4525d342`. The working tree is checked out on `chore/dependency-upgrade-slice-3`, which points at the same commit and carries no commit of its own; slice 3 is re-cut from 2b's HEAD later (D15 item 1, v13). The tree was clean. Production is on `f80db282` (9.72.1). Slice 2's soak is open (codebase notes, *Slice 2's deploy*); it gates this slice's deploy, not its start.
- **P3. Baselines, reproduced at `4525d342`** (`evidence/00`–`08`), node v22.23.5, npm 10.9.9:
  - `npm ci`: exit 0, lock `8ddc8894109b…` before and after.
  - Lint: exit 0, 0 findings over 945 `.ts` and 242 `.html` (`npx ng lint --format json`, counted by extension).
  - Unit: 654 tests in 44 files, exit 0.
  - `CI=true npm run build:prod`: exit 0, 2.77 MB initial, 10 warnings (3 budget, 7 `is not ESM`).
  - K3: the four control files at the root of `dist/`, no `dist/browser`, 0 inline scripts, one `onload="this.media='all'"`, 9 unhashed files; `ng-version` `21.2.26`.
  - Cypress: `xvfb-run -a npm run test:e2e` against the dev servers running in the container: exit 0, 68 specs, 500 of 500 passing, 20 min 0 s (`evidence/08`, 20:41:50–21:02:59 UTC). `floorplan-list.cy.ts` passed 5 of 5 in the full run, so K1 v10's 8-run reading was not needed.
- **P4.** No prerequisite is missing.

### Fresh facts the plan rests on

- **F1 — The frozen list, confirmed today.** `npm view <pkg> time` on 2026-12-09, newest release at or before the cutoff:

  | Package | Version | Published | Later releases |
  | :-- | :-- | :-- | :-- |
  | `angular-calendar` | 0.32.2 | 2026-04-08T15:18Z | none |
  | `date-fns` | 4.4.0 | 2026-05-29T23:23Z | none (5.0.0-alpha.0 is a prerelease) |
  | `angular-draggable-droppable` | 9.0.1 | 2025-08-25T10:39Z | none |
  | `angular-resizable-element` | 8.0.3 | 2026-03-12T16:21Z | 8.0.4, 2026-12-09T12:46Z, after the cutoff (§1.3 pickup) |
  | `calendar-utils` (transitive) | 0.12.5 | 2026-03-19T13:03Z | none |
  | `positioning` (transitive) | 3.0.1 | 2025-09-01T17:36Z | none |

  The prompt's Gap 1 list holds. `positioning` is the one entry it did not name: angular-calendar depends on it, 2.0.1 → 3.0.1.
- **F2 — The lock the trial writes** (`trial/route1.package-lock.json`, sha256 `e464d444dd5a8ac3eff40eabe84e8f32efb2b303c68d7bdd06b20aad6800eea0`). Against the base lock, by `packages` key:
  - changed: `angular-calendar` 0.31.1 → 0.32.2, `angular-draggable-droppable` 8.0.0 → 9.0.1, `angular-resizable-element` 7.0.2 → 8.0.3, `calendar-utils` 0.10.4 → 0.12.5, `date-fns` 2.30.0 → 4.4.0, `positioning` 2.0.1 → 3.0.1, and the root's `dependencies`;
  - removed: `@babel/runtime` 7.29.2. Only `date-fns` 2.30.0 depended on it (a scan of every lock entry's `dependencies`), so the removal is inside date-fns's tree.
  - Nothing else moves. `package.json` changes in four lines: `angular-calendar` `^0.31.0` → `^0.32.2`, `date-fns` `^2.27.0` → `^4.4.0`, and two added, `angular-draggable-droppable` `^9.0.1` and `angular-resizable-element` `^8.0.3` (D22's caret).
- **F3 — The one-command install does not resolve.** On the trial, from a clean `npm ci` at the base:
  - `npm install angular-calendar@0.32.2 date-fns@4.4.0 angular-draggable-droppable@9.0.1 angular-resizable-element@8.0.3 --before=<cutoff>` exits 1 with `ERESOLVE could not resolve`: "Found: angular-calendar@0.31.1 … Conflicting peer dependency: angular-draggable-droppable@9.0.1 … peer `^9.0.1` from angular-calendar@0.32.2" (`t02`). *Inference, not traced in npm's code:* the resolver reads the installed 0.31.1, whose own dependencies nest draggable 8.0.0, while it places 0.32.2's peer. The same error comes with the peers named first (`t03`), from a hand-edited `package.json` with `--before` (`t04`) and without it (`t05`).
  - Two non-forced routes of two commands each resolve, and they write the same `package.json` and the byte-identical lock `e464d444…` (`t07`, `t08`):
    - Route 1: `npm uninstall angular-calendar date-fns`, then the four-package install above.
    - Route 2: `npm install angular-draggable-droppable@9.0.1 angular-resizable-element@8.0.3 --before=<cutoff>`, then `npm install angular-calendar@0.32.2 date-fns@4.4.0 --before=<cutoff>`.
  - Neither uses `--force` or `--legacy-peer-deps` (D3). Which to run is Q1.
- **F4 — K2 on the trial tree.** `npm ls --all` exit 0, no `invalid` or `missing` (`t09`); a non-forced `npm install --before=<cutoff>` is "up to date" and leaves the lock byte-identical (`t10`); `npm ci` on an rsync copy exits 0, 953 packages (the base's 954 less `@babel/runtime`), lock unchanged (`t19`). Acceptance 1's command prints `angular-calendar@0.32.2`, `angular-draggable-droppable@9.0.1`, `angular-resizable-element@8.0.3`, `calendar-utils@0.12.5`, `date-fns@4.4.0`, `@angular/core@21.2.26`, `typescript@5.9.3`. There is one `date-fns`, 4.4.0 at the root, deduped under `angular-calendar` and `calendar-utils`; no dev tool nests its own (`t11`, `npm ls date-fns --all`).
- **F5 — The trial needs no code change.** On the trial tree at lock `e464d444…`, with `src` untouched:
  - `CI=true npm run build:prod`: exit 0; initial total 2.75 MB raw, 593.24 kB transfer (base 2.77 MB, 595.77 kB); 10 warnings, the same three budget and seven `is not ESM` warnings as the base once sizes are masked (`t13`).
  - K3: the four control files, no `dist/browser`, 0 inline scripts, the one `onload`, the same 9 unhashed files, `ng-version` `21.2.26`: identical to the base (`t18`).
  - `npm run test`: 654 of 654 existing tests pass on date-fns 4 (`t16`, run with the probe below as a 45th file).
  - `npx ng lint --format json`: exit 0, 0 findings, 945 `.ts` and 242 `.html` (`t17`). Lint examines `src/**/*.ts` (`angular.json`'s `lintFilePatterns`), the 44 existing `.spec.ts` files among them, and no Cypress file. So D-b's four specs make it 949 and 242.
  - No `strictTemplates` is set (`grep -n strictTemplates tsconfig.json src/tsconfig.app.json` → no output), so the template's reads of the removed `trackByEventId` compile (F10).
  - So the slice's `src` diff is the four pin specs, and nothing else unless Q2 (b) is chosen. (The plan change after review round 1 adds `src/styles/_scheduler.css`, B11; the trial needed no change to build or to pass.)
- **F6 — date-fns, call site by call site.** `compare/compare.cjs` runs each call site's expression, as written in the source, under 2.30.0 and 4.4.0 side by side, with `TZ=America/Los_Angeles` and `TZ=UTC` (`out-*.txt`). The table gives each argument's runtime type as it arrives and where it comes from.

  | Call site | Function | Argument as it arrives | Source of the argument | 2.30.0 vs 4.4.0 for inputs that arrive |
  | :-- | :-- | :-- | :-- | :-- |
  | `shared/misc.pipe.ts:46` `appUnixToDate` | `fromUnixTime`, `format` | integer (Unix seconds) | `Account.createdAt` (`account.model.ts:37`, "epoch"), at `account-merge.page.html:88`, `:151` | identical |
  | `shared/misc.pipe.ts:56` `appUnixToDateTime` | `fromUnixTime`, `format` | integer | `queueFiles[].createdAt` / `queueErrors[].createdAt` (`processing-grid-data.model.ts:66–67`), written only as `Time.now.to_i` by insgt-api's `OrderImageHandlerQueue`; `SiteExport.updatedAt` (`site-export.model.ts:4`) | identical |
  | `shared/order.pipe.ts:266–267` `appDateMedium` | `parse`, `format` | date-only string `yyyy-MM-dd`, or null/empty, which the pipe returns `''` for first (`:262`) | `releaseOn`, `matterport*On`, the matterport list's `*On` columns | identical, Pacific and UTC |
  | `shared/order.pipe.ts:278–279` `appDateBeforeToday` | `parse`, `isBefore` | the same | `releaseOn`, `expiresOn` | identical |
  | `shared/order.pipe.ts:306` `shootDuration` | `differenceInMinutes` | `Date`, built with `new Date(...)` and checked with `isNaN` first (`:303–305`) | `photographerArrivedAt`, `photographerLeftAt` (ISO strings on the wire) | identical |
  | `scheduler/map/scheduler-map.pipe.ts:56` (map marker label) | `format` | `Date`, from `new Date(date)` (`:54`), only when `scheduledAt` is truthy (`:72`) | `Order.scheduledAt` | identical |
  | `orders/shoot-times/shoot-times.dialog.ts:64–65` | `format` | `Date`, from `new Date(timeValue)` or `new Date()` | the order's time attribute | identical |
  | `core/services/boiler-plate-parser.service.ts:85,87` | `isToday`, `isTomorrow` | `Date`, from `new Date(order.scheduledAt)` (`:83`) | `Order.scheduledAt` | identical |
  | `scheduler/calendar/scheduler-calendar.component.ts:147,149` `dayClicked` | `isSameMonth`, `isSameDay` | `Date` (the month view's `day.date`; `viewDate`) | angular-calendar | identical |
  | `schedules/dashboard/schedule-dashboard.page.ts:88,90` `dayClicked` | `isSameMonth`, `isSameDay` | `Date` | none: the page's template binds no `(dayClicked)` (`git grep dayClicked -- src/app/schedules` lists only the `.ts`) | dead code |

  Where the two versions differ, the input never arrives:
  - `format(fromUnixTime(null))`: 2.30.0 throws `RangeError: Invalid time value`; 4.4.0 prints `December 31, 1969` (`appUnixToDate`) and `4:00 pm December 31, 1969` (`appUnixToDateTime`) in Pacific time. A null cannot reach either pipe on the data there is: on the dev database, a production restore, `accounts.created_at` is null in 0 of 4574 rows and `site_exports.updated_at` in 0 of 1, and the queue arrays hold no entries at all (16914 orders have both as empty arrays, 12939 have neither; the newest non-empty write is older than 2026-07-29). insgt-api writes `created_at` into a queue entry only as `Time.now.to_i`. `undefined`, which the optional model fields admit, throws in both versions. Whether to guard null anyway is Q4.
  - `fromUnixTime(1735689600.9)`: 2.30.0 truncates to the second, 4.4.0 keeps the 900 ms. Neither pipe's format shows seconds, and every source writes integers.
  - `parse(null, …)`: 2.30.0 returns an Invalid Date, 4.4.0 throws `TypeError`. Both pipes that call `parse` return early on a falsy value (`order.pipe.ts:262`, `:277`), so null never reaches it.
  - Raw `format`, `isBefore`, `isToday`, `isTomorrow`, `isSameDay`, `isSameMonth` and `differenceInMinutes` with a string or null (the prompt's list): 4.4.0 converts the string with `new Date(value)` where 2.30.0 returned an invalid date. No call site passes a raw string or null to any of them: every one wraps its value in `new Date(...)` or receives a `Date` from angular-calendar (table above).
  - The `TZ` makes no difference to any "identical" above: the UTC run agrees with the Pacific one line for line.
- **F7 — date-fns v3 and v4 release notes, per function used** (`packs/date-fns-4.4.0/package/CHANGELOG.md`):
  - All functions: v3.0.0 "all functions that accept date arguments now also accept strings"; "the arguments are not explicitly converted to the target types"; v3.0.5 "fixed internal `toDate` not processing string arguments properly"; v4.0.0 "the function arguments … now can be of different types … as well as primitives (strings and numbers)"; v4.1.0 "fixed internal `constructFrom` throwing an exception on `null` arguments … should rather return `Invalid Date` or `NaN`". This is the `toDate` change F6 tests; pinned by B4, B5, B6 and B9's null and string rows.
  - `format`, `parse`: v3.3.0 "fixed bugs when working with negative numbers caused by using `Math.floor` … instead of `Math.trunc`", naming `format` and `parse`. It acts on negative fractional values; none arrives. v3.3.0 also adds the alias `formatDate`. Pinned by B1–B3, B5, B8.
  - `differenceInMinutes`: v3.0.0 "all functions use `Math.trunc` rounding … configurable" (2.30.0 already truncated by default); v3.3.0 "made functions using rounding methods always return `0` instead of `-0`". The pipe prints `-0` and `0` alike (`(-0).toString()` is `"0"`). Pinned by B7.
  - `fromUnixTime`: keeps fractional seconds in 4.4.0 (F6, not in the notes). Pinned by B1–B3 at whole seconds.
  - `isBefore`, `isToday`, `isTomorrow`, `isSameDay`, `isSameMonth`: no entry beyond the argument changes above. Pinned by B6, B9, B10.
  - v4.0.0's two other breaking lines: type changes ("run the type checker", the build in F5) and ESM-first (Vitest and the builder both load ESM).
- **F8 — angular-calendar 0.32.0's breaking changes** (`packs/angular-calendar-0.32.2/package/CHANGELOG.md:24–47`; 0.32.1 and 0.32.2 list none):

  | Line | Applies? | Evidence |
  | :-- | :-- | :-- |
  | "date-fns v4 is now required" | applies | Scope 1; `app.module.ts:10` imports the date-fns adapter |
  | "angular 20.2.0 or higher is now required" | applies, met | `@angular/core` 21.2.26 |
  | "native Intl.PluralRules is now required" | applies, met | 0.32.2 `fesm2022/angular-calendar.mjs:148–151` pluralizes the event count in accessibility labels. `npx browserslist` on `.browserslistrc` lists Chrome 109, iOS Safari 18.5, UC 15.5, QQ 14.9 and KaiOS 3.0 as the oldest targets, each later than `Intl.PluralRules` (Chrome 63, Safari 13, Firefox 58; MDN, not run) |
  | "if extending any of the built in classes … no longer need to call `super()` with any injectables" | does not apply | `git grep -n -E "extends Calendar" -- src` → no output, exit 1 |
  | "… or using custom templates, all track by helper functions have been removed" | applies | `scheduler-calendar.component.html:144`, `:147`, `:205`; Gap 3 |
  | "the compiled .css is no longer auto prefixed" | applies to `angular.json:36` | Gap 3, F9 |
  | "angular-draggable-droppable and angular-resizable-element … should now be installed as dependencies" | applies | Scope 1 |
  | "angular 20 or higher is now required" | applies, met | as the 20.2.0 line |

- **F9 — The open-day panel's CSS.** 0.32.2's stylesheet (`css/angular-calendar.css:96–113`) gives `.cal-month-view .cal-open-day-events` `overflow: hidden` and `animation: cal-slide-down 150ms ease-in`, with a `-closing` variant and both turned off under `prefers-reduced-motion`. 0.31.1's (`:117–119`) gave padding only. The custom open-day template keeps that class on its panel (`scheduler-calendar.component.html:145`), so the panel will slide open over 150 ms where it now appears at once. It closes at once as before: the `-closing` class is set only by the library's own template. The component's override (`scheduler-calendar.component.css:74–78`) sets colour, background and shadow, not overflow or animation. Whether to keep the slide is Q2.
- **F10 — The trackBy helpers.** 0.31.1's helper is `(index, event) => event.id ? event.id : event` (`fesm2020/angular-calendar.mjs:710`). The scheduler's events carry no `id`: `castOrderToEvent` returns `active`, `title`, `start`, `end`, `order`, `draggable` (`core/scheduler.service.ts:44–51`), and the photographer-schedule events `title`, `start`, `end`, `schedule`, `draggable` (`scheduler-calendar.component.ts:113–119`). So the helper already returned the event itself, which is what `*ngFor` does with no `trackBy`. Under 0.32.2 the open-day context no longer passes `trackByEventId` (0 matches in `fesm2022/angular-calendar.mjs`), so `:144`'s `let-trackByEventId` binds `undefined` and `:147` tracks by identity: the same as today. `:205` declares no `let-trackByEventId`, so it reads a component member that does not exist (`git grep -n trackByEventId -- src/app/scheduler/calendar/*.ts` → no output) and has tracked by identity all along. `NgForOf` warns only for a non-null `trackBy` that is not a function (`@angular/common` 21.2.26, `fesm2022/_common_module-chunk.mjs:1694–1698`), so `undefined` is silent.
- **F11 — Calendar geometry.** `compare/geometry.cjs` lays out the month, week and day views with the scheduler's inputs (`dayStartHour` 8, `hourSegments` 4, `hourSegmentHeight` 15, week `dayEnd` 23:59, no `excludeDays`) through calendar-utils 0.10.4 with date-fns 2.30.0 and 0.12.5 with date-fns 4.4.0. Ten events include one across the spring-forward hour, overlapping orders, one starting before 08:00, one past midnight and a four-day schedule. Over the DST-start week (2026-03-08), the DST-end week (2026-11-01) and 2026-12-09, in Pacific time and in UTC: 9 of 9 views identical. A deliberate break (`minimumEventHeight` 31 on one side) shows the 3 day views red (`geometry-break.cjs`). calendar-utils' only behavioural commit in the range is 0.12.5's DST fix to `getWeekViewEventSpan` and `getExcludedSeconds` (#54, `03574f0`); 0.12.0 is "date-fns v4 is now required" (`d70490b`); 0.11.0 adds a Luxon adapter; 0.12.1–0.12.4 are package exports and peer ranges. The repository has no tags and no changelog: read from its commit history on GitHub, 2026-12-09.
- **F12 — `forRoot`.** 0.32.2's `CalendarModule.forRoot(dateAdapter, config)` (`fesm2022/angular-calendar.mjs:4783–4794`) returns the same five providers as 0.31.1's (`fesm2020/…:4722–4734`): the adapter, `CalendarEventTitleFormatter`, `CalendarDateFormatter`, `CalendarUtils`, `CalendarA11y`. `app.module.ts:48–51` passes the adapter only. It is deprecated in favour of `provideCalendar()`; standalone conversion is out of scope (Out of scope 3).
- **F13 — A11's drag.** Nothing on the scheduler can be dragged: orders are `draggable: false` (`scheduler.service.ts:50`, with the draggable rule commented out), and so are photographer schedules (`scheduler-calendar.component.ts:118`). The only interactive move is a resize: the schedules week view's events are `resizable` at both ends (`scheduler.service.ts:66–75`), handled by `schedule-dashboard.page.ts:182`. That is angular-resizable-element's path. Q3.
- **F14 — Write-back targets.** `insgt-ops/CLAUDE.md` names neither the calendar nor date-fns (`grep -n -i -E "calendar|date-fns" CLAUDE.md` → no output). The `insgt-ops-angular-developer` skill's *Date Handling* says not to introduce `date-fns`, which the app has used since before the upgrade; skill files are out of scope (Out of scope 6), so this is recorded, not changed.

### What the survey changes

- Scope 1's one command becomes two (F3, Q1).
- Gap 2 resolves with no visible change for any input that arrives (F6). The one visible change, null Unix timestamps, cannot arrive on the data there is (Q4).
- Gap 3's trackBy needs no change to keep today's behaviour (F10). The visible change is the open-day slide (F9, Q2).
- A11's drag does not exist; a resize stands in (F13, Q3).

## Phase 1 — plan

### Gaps pinned

- **Gap 1 — the versions (D22).** Frozen: `angular-calendar` 0.32.2, `date-fns` 4.4.0, `angular-draggable-droppable` 9.0.1, `angular-resizable-element` 8.0.3; transitively `calendar-utils` 0.12.5 and `positioning` 3.0.1. Written `^0.32.2`, `^4.4.0`, `^9.0.1`, `^8.0.3`. The caret on 0.32.2 admits only 0.32.x. Each was the newest release at the cutoff (F1), published at least seven days before today (K8).
- **Gap 2 — date-fns call by call.** F6 is the table the prompt asks for. Rule chosen: no guard, because no input that arrives prints differently; the pins cover every input that can arrive, including `undefined`, the empty string and null where a pipe guards it. The null Unix timestamp is named and left to Q4. Alternative rejected: a guard on every call site. It would change what 2.30.0 does for inputs that do not arrive (it throws today) and touch seven files a version bump does not need. **The pins run under `America/Los_Angeles`.** Each pin spec sets `TZ` itself with `vi.stubEnv('TZ', 'America/Los_Angeles')` before its first date and restores it after, and its first example asserts that 2026-12-09 12:00 UTC has an offset of 480 minutes, so a run where the zone did not take fails rather than passing in UTC. `vitest.config.mts` is not changed, so the existing 654 tests run as before. Proven on the trial with a throwaway probe (`t14`–`t16`, deleted after): with the stub, the guard passes and every pipe and the parser give their Pacific values under date-fns 4; with the stub removed, the guard fails (`expected +0 to be 480`) and so does B1's value (`'January 1, 2025'`); the full suite with the probe in it passes 656 of 656, so the stub does not leak into other files. Alternative rejected: `TZ` in `vitest.config.mts` or the `test` script. It would move all 654 existing tests to Pacific time, which this slice has no reason to touch. Also rejected: computing each expectation in whatever zone runs, as the reference spec does (`account-list-row.model.spec.ts:95` formats its expected date with `moment` at run time). That pins agreement between two libraries, not the text a scheduler in San Diego reads.
- **Gap 3 — angular-calendar 0.32.0 against this repo.** F8 lists every breaking line. Beyond them:
  - *trackBy:* no template change. Without the helpers the template tracks by identity at `:147` and `:205`, which is what it does today (F10). The smallest fix is therefore none. Alternative rejected: deleting the dead `let-trackByEventId` and the two `trackBy:` clauses. It changes no behaviour and edits a calendar template the prompt asks to leave alone (Trap 4); slice 10's `@for` conversion removes them with the rest of `*ngFor`. If the build rejects the template, this pin is reopened as a strike, not edited around.
  - *Subclasses calling `super()`:* none (F8).
  - *`collapseAnimation`:* not imported (`git grep -n -E "collapseAnimation|@collapse" -- src` → no output, exit 1). The custom open-day template never used `[@collapse]`. 0.31.1 put it on the library's own default template, which `[openDayEventsTemplate]` replaces. 0.32.2's `animate.leave` (`fesm2022/angular-calendar.mjs:1703`, `:1791`) sits in the same default template, so it does not run for the custom one either. What does reach the custom panel is the stylesheet's animation (F9, Q2).
  - *`Intl.PluralRules`:* used for accessibility labels only, and present in every browser the app targets (F8).
  - *0.32.1's DST fix:* no visible change; geometry is identical across both DST weeks (F11).
  - *`forRoot`:* still provides what `app.module.ts:48` asks for (F12).
  - *`angular.json:36` unprefixed:* nothing to do. 0.31.1's stylesheet shipped hand-written prefixes: `-ms-flex*` and `-webkit-box-*` (the 2012 flexbox syntax), `-webkit-box-shadow`, `-webkit-box-sizing`. 0.32.2's ships none. In the built `styles-*.css`, the trial has exactly those calendar prefixes fewer than the base, and no others changed (a sorted count of every prefixed declaration, base against trial). The builder adds none back because no target needs them: they served IE 10 and WebKit from before 2013, and the oldest targets are Chrome 109 and Safari 18.5 (F8).
- **Gap 4 — B2's event.** An intercepted calendar collection, following `schedule-dashboard.cy.ts` and `scheduler-release-date.cy.ts:111–116` (which already stubs the scheduler's collections empty). Rule chosen: the spec owns its data. Alternative rejected: a seeded order in the dev database. The dev database is a production restore (memory, *rails runner reaches the prod restore*), so a seeded row is real data to clean up, and a spec that depends on one fails on the next restore.
- **Gap 5 — K7's `--from`.** Production's commit on the day 2b deploys. Today that is `f80db282`. The rehearsal runs at the final HEAD with `--from f80db282`. The handoff states that if production moves before the deploy, K7 is re-run from the new commit before `deploy:prod`.

### Decisions beyond the gaps

- **D-a — The install route (Q1).** Route 2 (peers first, then the calendar and date-fns), unless the engineer picks route 1. Both are non-forced, both carry `--before=2026-12-02T10:00:00Z` and the exact versions, and both write lock `e464d444…`. Route 2 removes nothing on the way.
- **D-b — Where the pins live.** Colocated Vitest specs, one per file under test: `src/app/shared/misc.pipe.spec.ts`, `src/app/shared/order.pipe.spec.ts`, `src/app/scheduler/map/scheduler-map.pipe.spec.ts`, `src/app/core/services/boiler-plate-parser.service.spec.ts`. The pipes and the parser are `new`-able classes; the parser's three constructor arguments are stand-ins, since `renderTodayTomorrowValue` uses none (`angular-unit-testing` §1: fixtures, not machinery). "Today" is computed from the real clock in local time, not with fake timers (§1 rules those out), and every relative pin uses local-time constructors so the date can only be wrong across a midnight during the run.
- **D-c — The calendar spec.** One file, `cypress/e2e/scheduler/scheduler-calendar.cy.ts`, written on 0.31.1 (commit 2). The scheduler is opened at `/#/scheduler?startOn=<date>`, its collections stubbed as `scheduler-release-date.cy.ts` does, with one order in the calendar collection whose `scheduledAt` falls in the month. Tests: the month view renders the event and shows its `[mwlCalendarTooltip]` with the order's title on hover (S4); clicking the day opens the open-day panel listing the event and clicking it again closes it (B10); an empty collection renders the month with no event; a failed collection request leaves the page up with no event. Selectors: the calendar's own classes (`.cal-event`, `.cal-tooltip`, `.cal-open-day-events`) are the library's contract, so the spec reads them, as `schedule-dashboard.cy.ts` does; the app's templates gain no `data-cy`, so `src` changes stay inside Acceptance 10's list.
- **D-d — The shoot-times dialog.** Not pinned by a spec. Its `format` receives a `Date` only (F6), the case where 2.30.0 and 4.4.0 agree by construction, and the dialog is a component, which Vitest here does not render. It stays in K6 (A11).
- **D-e — No version bump in this slice.** `package.json`'s `version` is the engineer's (Out of scope 6). D15 item 5 does not apply: the build changes, so 2b is released, deployed and soaked like slice 2.

### Approach, one unit of work per commit

| Unit | Approach | Estimate |
| :-- | :-- | :-- |
| Date pins (B1–B9) | Vitest, plain `new` of each pipe and the parser, under a stubbed `TZ` | 4 spec files, about 45 examples; under a second of test time |
| Calendar spec (S4, B10) | Cypress, intercepts, hover and click on the library's classes | 4 tests, about 15 s |
| The move | Q1's route; no code change (F5); Q2 (b)'s CSS rule if chosen | initial bundle 2.77 → 2.75 MB, as the trial built it |
| Touch resize (B11), after review round 1 | one global rule, `.cal-resize-handle { touch-action: none; }`, in `src/styles/_scheduler.css`, which already styles the calendar's own classes; a Cypress test on the schedules week view | one rule in the global stylesheet; one test, about 3 s |

### Spec plan — boundary cases by name

All Vitest pins run under `America/Los_Angeles` (Gap 2) and are written and green on 2.30.0 in commit 1, then unchanged at HEAD (A5). Each has its deliberate break shown red before commit 1.

- **B1** — a Unix timestamp on the UTC/Pacific day boundary prints the Pacific day: `appUnixToDate` 1735689600 → `December 31, 2024`; 1765267200 → `December 9, 2025`.
- **B2** — `appUnixToDateTime` prints noon and midnight as words (the `bbb` token): 1765310400 → `12:00 noon December 9, 2025`; 1765267200 → `12:00 midnight December 9, 2025`; 1735689600 → `4:00 pm December 31, 2024`.
- **B3** — Unix timestamps on the DST days: 1772964900 (2026-03-08 10:15 UTC) → `3:15 am March 8, 2026`; 1793521800 and 1793525400 (both 1:30 am local on 2026-11-01, PDT then PST) → `1:30 am November 1, 2026`, each.
- **B4** — a missing Unix timestamp (`createdAt` is optional): `undefined` throws `RangeError` from both pipes, as 2.30.0 does. Null is not pinned (Q4).
- **B5** — a date-only string prints its own day, not the day before: `appDateMedium` `2026-12-09` → `Dec 09, 2026`; `2026-03-08` → `Mar 08, 2026`; `2026-11-01` → `Nov 01, 2026`; `2026-01-01` → `Jan 01, 2026`; `''`, `null` and `undefined` → `''`.
- **B6** — "before today" counts today (`daily-tasks.component.html:323–327`): `appDateBeforeToday` yesterday → `true`; today → `true`; tomorrow → `false`; `2099-06-20` → `false`; `null` → `false`.
- **B7** — shoot duration rounding: 30 minutes → `30 minutes`; 59 min 59.999 s → `59 minutes`; 60 → `1 hour`; 90 → `1.5 hours`; left 30 s before arrival → `0 minutes` (v3.3.0's `-0`); a missing time → `''`; an unparseable time → `''`.
- **B8** — the map marker's time label: scheduled 2026-12-09 18:30 UTC → `10:30am`; 20:00 UTC → `12pm`; 2026-12-10 08:00 UTC → `12am`; 2026-03-08 10:15 UTC → `3:15am`; no `scheduledAt` → no label.
- **B9** — "today" and "tomorrow" in a message follow the Pacific day: a shoot at 23:30 local today → `today` (already tomorrow in UTC); 00:30 local tomorrow → `tomorrow`; 23:59 local yesterday → `''`; `scheduledAt` `null` and `undefined` → `''`.
- **B10** — Cypress: clicking a day with an event in the month view opens the open-day panel listing it, and clicking the same day again closes it (`dayClicked`'s `isSameMonth` and `isSameDay`; the custom open-day template).
- **B11** — Cypress, added by the plan change after review round 1: on `/#/schedules`, both resize handles of a schedule in the week view (`.cal-resize-handle-before-start` and `.cal-resize-handle-after-end`) compute `touch-action: none`, so a touch drag that starts on a handle resizes the schedule and does not scroll the page. The spec pins the mechanism; how a resize behaves on a touch device is K6's and the post-deploy check's.

### Coverage table

The prompt has 5 Scope items and 11 Acceptance lines, and the spec plan names 11 boundary cases (B11 added by the plan change after review round 1): 27 items, 27 rows. "B2" in the prompt's Scope 4 and Acceptance 6 is slice 3's boundary case, the tooltip spec (row S4); this plan's own B1–B10 are numbered separately.

| Row | Requirement | Proof type | Proof |
| :-- | :-- | :-- | :-- |
| S1 | D7 at the frozen versions, two direct dependencies added, non-forced, `--before` | check | the two commands of Q1's route, each followed by `git status --short package-lock.json`; `package.json`'s diff is F2's four lines; the lock's sha256 is `e464d444…` (rule: the build and K2) |
| S2 | The code changes at every call site | check | `CI=true npm run build:prod` exit 0 at HEAD; `git diff --stat <base>..HEAD -- src` lists only what F5 names and B11's `src/styles/_scheduler.css` (rule: the build) |
| S3 | Date outputs pinned before the bump and unchanged after | spec | B1–B10 |
| S4 | Slice 3's B2: month view event and its tooltip | spec | `cypress/e2e/scheduler/scheduler-calendar.cy.ts`, "shows the event's tooltip on hover in the month view" |
| S5 | Write-back: `CLAUDE.md`; D7 recorded as done | document | F14's grep at HEAD (nothing to change); the design amendment (v14) and codebase notes commits (rule: write-back) |
| A1 | `npm ls` of the seven names prints the frozen versions; one `date-fns`; Angular and TypeScript unchanged | check | the prompt's command, pasted; `npm ls date-fns --all` |
| A2 | K2, three proofs | check | `npm ls --all` exit 0, no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy |
| A3 | K1 | check | lint exit 0, 0 findings, 949 `.ts` and 242 `.html` (F5); unit 654 plus the new examples in 48 files, none removed; `CI=true npm run build:prod` exit 0, warnings against 10; Cypress at 68 / 500 plus the new tests, under K1 v10 |
| A4 | K3, initial bundle against 2.77 MB | check | the K3 commands at HEAD |
| A5 | Pins pass on 2.30.0 and at HEAD, no expectation edited | spec | B1–B9 green at commit 1 and at HEAD; `git diff <commit 1>..HEAD -- '*.spec.ts'` prints nothing |
| A6 | Slice 3's B2 spec (S4) passes at HEAD; deliberate break red | spec | S4's test green at HEAD; red with `[mwlCalendarTooltip]` removed from `:210`, output pasted |
| A7 | K4 for `@types/node` | check | the override removed on an rsync copy of HEAD → `ERESOLVE` pasted |
| A8 | K7 at the final HEAD from production's commit | check | `node scripts/rehearse-update.mjs --from f80db282` (Gap 5): reload, open tab and reverse passing; `… error-report` 8 of 8 |
| A9 | K8: every added or changed lock entry dated, seven days or older | check | F1's table re-derived from the real lock's diff against the base lock |
| A10 | `git diff --stat <base>..HEAD -- src` lists only the named files | check | the command at HEAD against D-b's four specs, F5's list and B11's `src/styles/_scheduler.css` |
| A11 | K6 on the dev build | engineer | the list and URLs under *K6 for the engineer* below; open at the handoff (the prompt: the engineer's) |
| B1 | UTC/Pacific day boundary, Unix date | spec | `misc.pipe.spec.ts`, "prints the Pacific day for a timestamp on the UTC day boundary" |
| B2 | Noon and midnight words | spec | `misc.pipe.spec.ts`, "prints noon and midnight as words" |
| B3 | DST days, Unix date and time | spec | `misc.pipe.spec.ts`, "prints local time on both DST change days" |
| B4 | Missing Unix timestamp | spec | `misc.pipe.spec.ts`, "throws for a missing timestamp, as before" |
| B5 | Date-only string keeps its day | spec | `order.pipe.spec.ts`, "prints a date-only string as its own day" and "prints nothing for an empty date" |
| B6 | Before today counts today | spec | `order.pipe.spec.ts`, "treats today as before today" and its siblings |
| B7 | Shoot duration rounding | spec | `order.pipe.spec.ts`, the `shootDuration` block |
| B8 | Map marker time label | spec | `scheduler-map.pipe.spec.ts`, "labels the marker with the local scheduled time" |
| B9 | Today and tomorrow on the Pacific day | spec | `boiler-plate-parser.service.spec.ts`, "follows the Pacific day, not the UTC day" and its siblings |
| B10 | Month view open-day toggle | spec | `scheduler-calendar.cy.ts`, "opens and closes the day's event list" |
| B11 | A touch on a resize handle does not scroll the page | spec | `cypress/e2e/schedules/schedule-dashboard.cy.ts` (an existing spec; one test added, none changed), "keeps a touch drag on a resize handle from scrolling the page" |

### K6 for the engineer (A11)

On the dev build (`bin/dev api ops`, `http://localhost:4300`), each against a record whose date can be read before and after:
- `/#/scheduler`: month view with events; hover one (tooltip with the order's title); click a day (the panel lists its events and slides open, Q2 (a)); on a busy day, check that no event chip in the open-day panel is clipped (Q2's answer); week view and day view with events and the photographer schedules column; the date picker in the header.
- `/#/schedules`: the week view with a photographer's schedules; one resize of a schedule's end to a new time on a test photographer (Q3), then put it back. Then the same with touch (B11): in Chrome's device toolbar with a touch device selected, drag the end handle of a test photographer's schedule; the schedule resizes and the page does not scroll. Put it back.
- An order's shoot-times dialog (scheduler order panel, "arrived" or "left"): the time field shows the recorded time.
- An order's summary: the release date and shoot duration. `/#/matterports`: the added, expires, renewed and sent dates, and the red "expires" emphasis. A team merge page: the "Created:" dates. The processing queue's queue dialog: file times. `/#/utilities`: "Last published at". `/#/map`: the marker time labels.

### Commit sequence

insgt-ops, on `chore/dependency-upgrade-slice-2b`:
1. `test: pin the date outputs the date-fns upgrade must keep`: the four Vitest specs (B1–B9), on 2.30.0.
2. `test: cover the scheduler calendar's event tooltip`: `cypress/e2e/scheduler/scheduler-calendar.cy.ts` (S4, B10), on 0.31.1.
3. `build: move angular-calendar to 0.32 with date-fns 4`: `package.json`, `package-lock.json`, and only the code changes F5 names, so that every commit builds. Under Q2 (b), the open-day override in `scheduler-calendar.component.css` goes here too.
4. `test: keep the calendar spec's event on its day in any time zone`: review round 1's fix C2 to commit 2's spec, a fix commit rather than an amend because commit 3 had passed the verification gate and is slice 3's re-cut base.
5. `fix: keep a touch resize from scrolling the schedules page`: review round 1's fix C1, the rule in `src/styles/_scheduler.css` and B11's test in `schedule-dashboard.cy.ts`.
6. `test: keep the calendar tooltip spec from scrolling between hover and leave`: the tooltip test's two `trigger` calls take `{ scrollBehavior: false }`. The before-handoff full run at `fdd46ab9` failed it once: 0.32.2's open-day panel still grows `main`'s scroll range after the hover, so Cypress's scroll for `mouseleave` moved the chip under the tooltip, which is placed once against the body. The engineer approved the fix and a third review round (2026-12-10). S4's and B10's rows are unchanged.
7. `docs: …`: not expected (F14).

Platform, on `docs/dependency-upgrade-slice-2b`:
1. `docs: plan slice 2b of the dependency upgrade` (this file, after the gate).
2. The write-back: the design amendment (v14: D7 done, §3.2's row, §1.3's 8.0.4 pickup, the install route), the codebase notes (baselines slice 3 reproduces, what 2b changed, the fault list at start and handoff), and the review record, each its own commit.

### Post-deploy verification

After `npm run deploy:prod` from the host (D19), with expectations reasoned from the rules above:
1. `ng-version` in a production tab: `21.2.26`. Angular does not move in this slice.
2. The tab's `localStorage['insgt-ops.app-update.log']` ends with `reloading`, `fromHash ≠ toHash`, and `toHash` equal to `/ngsw/state`'s latest manifest hash (D15 item 2).
3. `curl -sI https://ops.insightphotos.net/ngsw.json | grep -i cache-control` → `cache-control: no-cache`.
4. The watch items exercised on purpose (D15 item 4), with the same records the engineer read before the deploy: the scheduler's month view tooltip and open-day panel, its week and day views, the schedules week view, the shoot-times dialog. Expected: every date and time reads as it did before the deploy, because every input that arrives formats identically (F6) and the layout is identical (F11). The one expected difference is Q2's slide, if accepted.
5. On a staff tablet, `/#/schedules`: drag the end handle of a test photographer's schedule to a new time. Expected: the schedule resizes and the page does not scroll (B11). Put it back.
6. Honeybadger: no new fault. In particular no `RangeError: Invalid time value`, no `TypeError` from `parse`, and no `NG0` error from the calendar's templates.

### Risks

- **R1 — Slice 3's re-cut.** Slice 3's trial lock (`ec37ad4a…`) and S1 hashes were taken on `4525d342`. Re-cut from 2b's HEAD they change; slice 3's plan already says the re-cut takes them again.
- **R2 — The open-day panel's `overflow: hidden`** could clip an event chip that the component's CSS positions outside the panel. None is positioned so in `scheduler-calendar.component.css`; K6 is the check.
- **R3 — The Cypress race** (`floorplan-list.cy.ts`) is read under K1 v10 only.
- **R4 — A stale skill.** `insgt-ops-angular-developer`'s *Date Handling* forbids date-fns while the app depends on it more firmly after this slice (F14). Out of scope 6 keeps it; the engineer may want it changed.
- **R5 — The dev database is a production restore.** B2's spec and the pins use no database rows (Gap 4). The K6 resize writes one schedule; Q3 asks for it to be put back.

### Questions for the gate

- **Q1 — The install route.** Scope 1's one command fails with `ERESOLVE` (F3). Route 2 (recommended): `npm install angular-draggable-droppable@9.0.1 angular-resizable-element@8.0.3 --before=2026-12-02T10:00:00Z`, then `npm install angular-calendar@0.32.2 date-fns@4.4.0 --before=2026-12-02T10:00:00Z`. Route 1: `npm uninstall angular-calendar date-fns`, then the four-package install. Same `package.json`, same lock `e464d444…`, neither forced.
- **Q2 — The open-day panel's slide.** 0.32.2's stylesheet makes the custom panel slide open over 150 ms and clip its overflow (F9). (a), recommended: keep it; it is the library's design and honours reduced motion. (b): turn it off with `animation: none; overflow: visible` in `scheduler-calendar.component.css`'s existing `::ng-deep` rule, so the panel opens as it does today.
- **Q3 — A11's drag.** Nothing on the scheduler is draggable (F13). Replace "one drag to a new time on a test order" with one resize of a photographer schedule's end on `/#/schedules`, put back afterwards?
- **Q4 — Null Unix timestamps.** 4.4.0 prints `December 31, 1969` where 2.30.0 threw, for a null `createdAt` or `updatedAt` (F6). No null exists or is written today. (a), recommended: no guard, nothing pinned for null. (b): a guard returning `''` in both pipes; that also changes 2.30.0's result (an error) and adds two call-site edits.

### Answers at the plan gate (2026-12-09)

The engineer approved the plan as hashed (`a3b190866cc2624f69531256bc9a2af07b389303785204dd1440a0fbe050488e`, committed unchanged as the branch's first commit) and answered:

- **Q1:** Route 2. D-a stands.
- **Q2:** (a), the slide is kept. K6 adds a busy day's open-day panel, checked for clipped chips (R2).
- **Q3:** yes. The resize is made on a test photographer and restored after.
- **Q4:** (a). No guard; null is not pinned.
- **Condition 1, before commit 1:** confirm Vitest's pool. If it were `threads`, the per-file `TZ` stub would be process-wide. It is `forks`: `vitest.config.mts` sets no pool, Vitest 4.1.10 defaults it in `resolveConfig$1` (`dist/chunks/coverage.DM_a_rWm.js:180`, `resolved.pool ??= "forks"`), and a probe spec on the trial ran with `isMainThread` `true` in a child process of the Vitest parent (`trial/t20`). So the stub stays inside its own fork and is restored after. The codebase notes record that the pins rely on the `forks` default.
- **Condition 2, at write-back:** the codebase notes record that `scheduler-calendar.component.html:205`'s read of `trackByEventId` predates this slice, so that slice 3's `strictTemplates` count does not attribute it to 2b.

### Plan change after review round 1 (2026-12-10)

Review round 1 (insgt-ops, reading `6d23b072`) raised C1 [codex], verified: angular-resizable-element 8.0.3 no longer calls `preventDefault` on touch events (`fesm2022/angular-resizable-element.mjs:292` and `:695` add `!isTouchEvent(event)`; 7.0.2's `fesm2020:276` and `:682` call it unguarded). Upstream made the change to keep touch listeners passive (PR #138, merged 2026-03-12) and set no `touch-action` in its place, and nothing sets one on `.cal-resize-handle`: `grep -rn touch-action node_modules/angular-calendar node_modules/angular-resizable-element` → no output, and in the app `git grep -n touch-action` lists only `listing-flyer-form.component.css:64` (`.draggable{ touch-action: none; }`, the app's precedent for this rule) and jQuery UI's vendored sortable handles. So on a touch device a drag on a schedule's resize handle on `/#/schedules` (`core/scheduler.service.ts:72–74`, resizable at both ends) can scroll the page instead of resizing, where 0.31.1 with 7.0.2 cancelled the scroll. The engineer decided to fix it in 2b, because the staff use `/#/schedules` on touch devices.

What changes: the spec plan gains B11 and the coverage table its row (27 rows); S2 and A10 admit `src/styles/_scheduler.css`; `cypress/e2e/schedules/schedule-dashboard.cy.ts` is an existing spec this slice modifies, by one added test; the approach table, K6, the commit sequence (commits 4 and 5) and the post-deploy checks (item 5) gain the touch resize. Rejected: a rule in `schedule-dashboard.page.css` through `::ng-deep`. The handles are the library's elements, which the global `_scheduler.css` already styles (`.cal-event.*`), and a global rule also covers any other view that makes an event resizable.

The same round's C2 (B10 and the tooltip test depended on the browser's time zone) was fixed inside the plan's rows, by commit 4: no row's requirement, proof type or expected value moved.

### Unverified

- That 0.32.2 runs in a browser on Angular 21: the trial built it, and nothing rendered it. S4's spec is the proof, first at commit 3.
- The open-day slide (F9) as it looks: read from the stylesheet, not seen.
- The DST fix's effect on an `excludeDays` view: the app sets none (`git grep -n excludeDays -- src` → no output), so it was not tested.
- Whether the host's `npm ci` on the Mac reproduces the container's tree. D19's command block checks it at the deploy.
- Slice 2's soak: open as of the codebase notes. The engineer reports it before 2b deploys.

### Next phase

On approval: cut both branches, write the run record, commit this plan on the platform branch, then commits 1–3 through the loop, the verification gate (selected), review, write-back and the handoff.
