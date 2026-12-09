# Dependency upgrade — slice 2b: angular-calendar 0.32 and date-fns 4, on Angular 21

**Repo:** `insgt-ops`. No implementation changes elsewhere. The plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Branches:** insgt-ops `chore/dependency-upgrade-slice-2b`, cut from `main` (`4525d342` or a descendant). Platform `docs/dependency-upgrade-slice-2b`, cut from `main` once the engineer has merged `docs/dependency-upgrade-slice-3`, which carries design v13 and this prompt. Each base is the `main` commit at the cut, recorded in the run record with its empty `git status --porcelain`, as slice 3's plan records its own.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo) v13 or later, which moves D7 into this slice. The sections: §1.2; §3.2's `angular-calendar` row; §3.3's last row; D3's rule against forced installs; D7; D15; D19; D22; §6.0 K1–K4 and K6–K8; §6.1's row 2b; §7.5 OD17. Also `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 and K7 compare against, and the slice 3 plan's F5 (`docs/plans/dependency-upgrade-slice-3.md`), the finding that moved D7 here. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`. Read these at the versions taken, not from memory: angular-calendar's CHANGELOG from 0.31.1; date-fns's v3 and v4 release notes; and calendar-utils' release notes from 0.10.4 to 0.12.5, on its repository, because its tarball ships no changelog.

## Scope

1. D7 as floors (D22): `angular-calendar` 0.32.x and `date-fns` 4.x. `angular-draggable-droppable` 9.x and `angular-resizable-element` 8.x are added as direct dependencies, as 0.32.0's notes require. The install is one non-forced `npm install --before=<cutoff>`, and each package is named at the exact version taken.
2. The code changes those versions need at every call site. date-fns is imported in 7 files, 8 counting `app.module.ts:10`'s date-fns adapter. angular-calendar is imported in 5 files, and its custom templates are in `scheduler-calendar.component.html`.
3. The date outputs that a human reads, pinned before the bump and unchanged after it. Pure call sites are pinned with Vitest (the pipes and `boiler-plate-parser.service.ts`). The rest are covered by Cypress, where a spec can reach them.
4. Slice 3's B2: a Cypress spec in which the scheduler calendar's month view renders an event and shows its `[mwlCalendarTooltip]` on hover (`scheduler-calendar.component.html:210`). Slice 3 relies on it to prove F5 is gone on Angular 22.
5. Write-back beyond the skill's own: whatever `insgt-ops/CLAUDE.md` says about the calendar or date-fns. The design amendment records D7 as done.

## Out of scope — do not touch

1. Angular, Material, CDK, TypeScript, every package D3 moves, and angular-eslint (slice 3); zone.js and ng2-charts (slice 4); ESLint and the parser (slice 5); Cypress, Vitest, `@types/node` (slice 6); Tailwind (slice 7); slices 8 and 9's packages.
2. `moment` and `@angular/material-moment-adapter`: they are the Material date picker's adapter, not the calendar's.
3. Standalone conversion, including the calendar's deprecated NgModules (`app.module.ts:48`, `scheduler-dashboard.module.ts:56`, `schedule-dashboard.module.ts:25`), unless 0.32 removes them; OnPush; signals; `*ngFor` → `@for` beyond what Gap 3 needs (slice 10).
4. The codebase notes' *Found, not fixed* lists, the floorplan race included. Slice 0's `ErrorHandler`, and `scripts/rehearse-update.mjs` with its specs.
5. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, and any `overrides` change beyond K4's.
6. Hash routing, `ngsw-config.json`, the deploy scripts, `DEPLOY.md`, the `version` in `package.json` (the release is the engineer's), the platform `CLAUDE.md`, and any skill file.

## Prerequisites

1. Design v13 on the platform `main`: D7 in slice 2b, §3.2's calendar row corrected, row 2b in §6.1, and D15 item 1's exception for 2b → 3.
2. insgt-ops `main` at `4525d342` or a descendant, and the branches cut as **Branches** says. Production is on `f80db282` (9.72.1) unless a later release has shipped. Slice 2's soak gates this slice's deploy, not its start (D15 item 1).
3. A clean tree, `package-lock.json` included. Start with `npm ci`. Run `git status --short package-lock.json` after every npm command (K2). Every real-tree production build runs with `CI=true`, and nothing deletes or writes `.angular/cache`.
4. The baselines reproduced before the first change, as slice 3's P3 reproduced them on 2026-12-09: lint 0 findings over 945 `.ts` / 242 `.html`; unit 654 in 44 files; `build:prod` exit 0 at 2.77 MB with 10 warnings; K2 and K3 as recorded; Cypress 68 specs and 500 tests, the race read under K1 v10. A different result is a STOP.

## Acceptance

1. `npm ls angular-calendar date-fns angular-draggable-droppable angular-resizable-element calendar-utils @angular/core typescript` prints the versions frozen at the plan gate. There is one `date-fns`, the one the app resolves. If a dev tool nests a copy of its own, the plan names that tool and this line reads accordingly. Angular and TypeScript are unchanged.
2. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1: lint exit 0 with 0 findings, counts adjusted for added files; unit tests at 654 plus the new ones, none removed; `CI=true npm run build:prod` exit 0, warnings compared with 10; Cypress at 68 specs and 500 tests plus the new ones, read under K1 v10.
4. §6.0 K3 unchanged from the codebase notes' record (Angular 21's output), with the initial bundle reported against 2.77 MB.
5. Scope 3's pinned outputs pass on 2.30.0 before the bump and at HEAD, with no expectation edited in between.
6. B2's spec passes at HEAD, and its deliberate break is shown red.
7. §6.0 K4 for `@types/node`.
8. §6.0 K7 at the final HEAD, `--from` the commit production runs at this slice's deploy: the reload, open-tab and reverse cases, and `node scripts/rehearse-update.mjs error-report` 8 of 8.
9. §6.0 K8: every lock entry the slice adds or changes, dated, each seven days or older at install.
10. `git diff --stat <base>..HEAD -- src` lists only the call sites the plan names, the module files, and specs.
11. Engineer's: §6.0 K6 on the dev build. It covers the scheduler calendar's month, week and day views with events, a tooltip, and one drag to a new time on a test order. It also covers the schedules week view, the shoot-times dialog, and the order and map pipes' dates. The session prepares the list and the URLs; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **D22: the versions, frozen at the plan gate. The cutoff is slice 3's, `2026-12-02T10:00:00Z`.** At that cutoff, `npm view <pkg> time` on 2026-12-09 gave:
   - `angular-calendar` 0.32.2, published 2026-04-08;
   - `date-fns` 4.4.0, 2026-05-29;
   - `angular-draggable-droppable` 9.0.1, 2025-08-25;
   - `angular-resizable-element` 8.0.3, 2026-03-12. 8.0.4 was published after the cutoff (2026-12-09T12:46Z), so it needs no special case. §1.3 records it as a later pickup;
   - the transitive `calendar-utils` 0.12.5 (from 0.10.4), 2026-03-19.

   A caret on 0.32.2 admits only 0.32.x (D22). The plan confirms the list on its own day.
2. **date-fns 2.30.0 → 4.x, call site by call site:** `format`, `parse`, `fromUnixTime`, `differenceInMinutes`, `isBefore`, `isToday`, `isTomorrow`, `isSameDay`, `isSameMonth`.
   - For each call site, the plan states the runtime type of every date argument as it arrives: `Date`, number, ISO string, date-only string, or null. The model or API field it comes from is the evidence.
   - Why: 4.x's `toDate` passes any value to `new Date(value)` (4.4.0 `toDate.js`, `constructFrom.js`). 2.30.0 returned an invalid date for anything but a `Date` or a number (`toDate/index.js`). So:
     - `format(null, …)` goes from a RangeError to `12/31/1969` in Pacific time;
     - a date-only string prints the previous day in Pacific time;
     - `isBefore`, `isToday`, `isSameDay`, `isSameMonth` and `differenceInMinutes` stop returning `false` or `NaN` for null and string input.
   - Scope 3's pins include the null and string cases wherever they can arrive.
   - Where 4.x changes what a human sees, the plan names the change and proposes the guard that keeps 2.30.0's result. The engineer decides at the plan gate.
   - The plan states the `TZ` the pins run under. The business runs on America/Los_Angeles. The container runs in UTC with `TZ` unset, and `vitest.config.mts` sets none.
   - Beyond `toDate`, the plan gives what v3 and v4 change for each function, from their release notes, and which spec pins it.
3. **angular-calendar 0.32.0's breaking changes against this repo.** The plan lists every breaking-change line of 0.32.0's CHANGELOG and marks each *applies* or *does not apply*, with its grep, as slice 3's K5 did. Besides those lines, it covers:
   - The removed trackBy helpers. The custom month-cell and open-day templates take `let-trackByEventId` and use `trackBy: trackByEventId` (`scheduler-calendar.component.html:144`, `:147`, `:205`). The plan states what the template does without them, and the smallest fix.
   - Subclasses that call `super()` with injectables.
   - The removed `collapseAnimation` export. 0.31.1 exports it (`fesm2020/angular-calendar.mjs:1612`), and 0.32.2's exports have none. The open-day panel moved from `[@collapse]` to CSS (`animate.leave`, 0.32.2 `fesm2022/angular-calendar.mjs:1703`, `:1791`). The plan checks both against the custom open-day template.
   - `Intl.PluralRules` (0.32.2 `:151`).
   - 0.32.1's calendar-utils DST fix, as a visible change on daylight-saving days.
   - `CalendarModule.forRoot` still exists, deprecated in favour of `provideCalendar()` (0.32.2 `:4763`, `:4784`; `:1304` is `CalendarCommonModule.forRoot`). The plan shows it still provides what `app.module.ts:48` asks for.
   - Whether `angular.json:36`'s stylesheet, no longer auto-prefixed, needs anything.
4. **Where B2's event comes from:** a seeded order in the dev database, or an intercepted calendar collection, following `schedule-dashboard.cy.ts`.
5. **K7's `--from`:** production's commit on the day 2b deploys.

## Traps for the review

1. A pinned date output edited to match the new version, or any date a human reads changed without the plan naming it.
2. A lock diff outside the calendar's tree and `date-fns`; a second `date-fns` that Acceptance 1 does not name; a version not on the frozen list; a lock entry younger than seven days without the engineer's override (K8).
3. `skipLibCheck`, `CUSTOM_ELEMENTS_SCHEMA` or `NO_ERRORS_SCHEMA` added to quiet a template.
4. The scheduler or schedules screens reworked beyond what the API changes need; a calendar template reformatted.
5. `moment`, the Material date adapter, or a time-zone behaviour changed. date-fns 4's time-zone support is not adopted.
6. B2's spec skipped or loosened, or a Cypress failure passed as "the race" outside K1 v10.

## Commit sketch

1. `test: pin the date outputs the date-fns upgrade must keep` (Vitest, on 2.30.0).
2. `test: cover the scheduler calendar's event tooltip` (Cypress, on 0.31.1).
3. `build: move angular-calendar to 0.32 with date-fns 4`: the packages, the lock, and the code changes they need, in one commit so that every commit builds.
4. `docs: …`, only if Scope 5 finds something to change.

## Gates

**Slice character:** Visible or computed values. The scheduler and schedules screens, and the dates the pipes print, render through the new libraries. No foundation in the skill's table changes.
**Pause at:** After plan and after verification. The verification report also says whether slice 3 can be re-cut from this HEAD (D15 item 1's v13 exception: slice 3 re-cuts once 2b passes this gate, without waiting for the merge).
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- whether slice 2's soak has passed, and that this slice is not deployed before it has (D15 item 1);
- D19's host command block (`node -v`, `npm ci`, an empty `git status --porcelain`, then the release and `npm run deploy:prod`). This repo merges locally and has no pull requests;
- the post-deploy checks of D15 items 2 and 4: `ng-version` still 21.2.26, the update log, `ngsw.json`'s cache header, and the scheduler watch items exercised on purpose;
- the soak of D15 item 3, against the codebase notes' fault list as updated at the slice's start and at its handoff;
- whether this branch moved after its verification gate, so that slice 3 rebases (D15 item 1, v13).

The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`cypress/e2e/schedules/schedule-dashboard.cy.ts` for the calendar spec. `src/app/features/accounts/pages/account-list/account-list-row.model.spec.ts` for a Vitest spec that pins a formatted date. `docs/plans/dependency-upgrade-slice-2.md` for the plan's shape.
