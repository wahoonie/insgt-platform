# Review record — dependency upgrade slice 2b, insgt-ops

**Date:** 2026-12-10 (rounds 1 and 2), 2026-12-11 (round 3)
**Branch:** `chore/dependency-upgrade-slice-2b`, base `4525d342` (`main`: production's `f80db282` with slice 2a merged), reviewed HEADs `6d23b072`, `fdd46ab9` and `d2f82017`, final `d2f82017`. Every round reviewed `4525d342...HEAD`: round 1 at `6d23b072`, round 2 at `fdd46ab9`, round 3 at `d2f82017`.
**Skill:** `predeploy-review-angular`, with the Codex step run in a detached worktree at each reviewed SHA
**Rounds:** three. Round 1 raised two findings of Codex's, one of which Claude had raised as a nit, and one nit of Claude's alone. Both should-fix findings were verified and fixed: the time-zone finding in `95cb2fa8`, and the touch finding in `fdd46ab9` after the engineer's decision and a plan change (platform `48ea5ad`). Round 2 read the whole diff again and raised nothing. The before-handoff full Cypress run at `fdd46ab9` then failed the tooltip test once (a check finding, below). The engineer approved a spec fix, `d2f82017`, and a third round, which raised nothing. No finding is open.

## Run configuration

| | Round 1 | Round 2 | Round 3 |
| :-- | :-- | :-- | :-- |
| Reviewed | `6d23b072` | `fdd46ab9` | `d2f82017` |
| Claude | §2–§5 of the skill and the prompt's six traps, finished before Codex's output was read | the same, over the whole diff; the changes since round 1 are the two fix commits | the same; the change since round 2 is the spec fix, read against the library's source and Cypress's actionability rules |
| Model, effort | `gpt-6-astra`, `high`, as the session header printed it. Not `max`: the slice moves two libraries and changes no data, API contract, auth or payment path | the same | the same |
| Sandbox | `danger-full-access` in a detached worktree at `6d23b072` (bubblewrap cannot create a namespace in this container; the probe chose worktree mode). The brief told it to modify nothing and run no build or test, pointed it at the installed `node_modules` read only, and named the plan and the design | the same, at `fdd46ab9`, with the two fix commits named and the browsers staff use | the same, at `d2f82017`, with the spec fix and its diagnosis named |
| Time (UTC) | 15:57:26 → 16:00:46 | 16:56:51 → 16:59:53 | 13:19:55 → 13:23:32 (2026-12-11) |
| Tokens, commands | 107,409; 24 | 117,344; 16 | 115,541; 27 |
| Worktree and real tree after | worktree at `6d23b072`, status empty; the real tree's HEAD and status unchanged (empty). Worktree removed | the same, at `fdd46ab9`. Worktree removed | the same, at `d2f82017`. Worktree removed |

`codex exec` 0.175.0 printed a warning that the thread asks a human for approval and that `exec` rejects such requests. Every command any run made was a read (`cat`, `sed`, `rg`, `git diff` and `git show`, inline Python over files and over the npm cache's tarballs), and the verification above found nothing written.

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C1 | codex | should-fix | `package.json:55`: `angular-resizable-element` 8.0.3 no longer calls `preventDefault` on touch events (`fesm2022/angular-resizable-element.mjs:292`, `:695` add `!isTouchEvent(event)`; 7.0.2's `fesm2020:276`, `:682` call it unguarded), and nothing sets `touch-action` on `.cal-resize-handle`. On a touch device a drag on a schedule's resize handle on `/#/schedules` (`core/scheduler.service.ts:72–74`) can scroll the page instead of resizing | **Verified, then the engineer's decision**: the remedy is a `src` change outside Acceptance 10's list. Upstream made the change to keep touch listeners passive (PR #138, merged 2026-03-12) and set no `touch-action` in its place. The engineer chose to fix it in 2b, because staff use `/#/schedules` on touch devices. Plan change in platform `48ea5ad` (B11; S2, A10, K6, the commit sequence and post-deploy check 5). **Fixed** in `fdd46ab9`: `.cal-resize-handle { touch-action: none; }` at the end of `src/styles/_scheduler.css`, with a comment, and a fourth test in `cypress/e2e/schedules/schedule-dashboard.cy.ts`. Codex suggested scoping the rule to the schedules calendar. It is global because the handles are the library's elements, which `_scheduler.css` already styles, and the only resizable events are the schedules page's: `castScheduleToEvent` (`core/scheduler.service.ts:54`) is used only at `schedule-dashboard.page.ts:135` |
| C2 | claude+codex | should-fix (Claude's N1, raised as a nit, re-graded) | `cypress/e2e/scheduler/scheduler-calendar.cy.ts:33`: the event's `scheduledAt` was `2026-08-20T17:00:00Z` while the page opens on local 2026-08-20, so east of UTC+7 the event falls on 2026-08-21 | **Fixed** in `95cb2fa8`: the time is built as 10:00 on 2026-08-20 in the browser's own zone (`new Date(2026, 7, 20, 10, 0).toISOString()`), as `schedule-dashboard.cy.ts` builds its fixture. Red before the fix with `TZ=Asia/Tokyo`: B10 failed, and so did the tooltip test, whose tooltip covered the chip so `mouseleave` failed. Green 4 of 4 after it in Tokyo, Los Angeles and UTC. A fix commit, not an amend: `6d23b072` had passed the verification gate and is the base slice 3 was to be re-cut from |
| N2 | claude | nit | `src/app/core/services/boiler-plate-parser.service.spec.ts`: the "today" and "tomorrow" pins read the real clock, so a run that straddles local midnight can fail | **Not changed.** `order.pipe.spec.ts` documents the same real-clock limit for "before today"; the window is seconds wide, and a frozen clock would need fake timers, which `angular-unit-testing` §1 keeps out of scope |

Codex's remaining uncertainty: the touch regression's behaviour in a browser was not exercised. B11's spec pins the mechanism, and K6 and post-deploy check 5 cover the gesture.

## Round 2

No finding. Claude read both fix commits against the whole diff: the rule reaches only `/#/schedules` (above), the spec asserts each handle's count before its computed style so it cannot pass on an empty set, the 4 px handle height is the library's (`angular-calendar.css:386–391`) and unchanged by this slice, and the C2 fixture builds the same local day the page opens on. Codex: "No actionable findings survived this review." Its uncertainty: native touch resizing on iPad/iPhone Safari and Android Chrome is unverified, since the assertion checks the computed `touch-action` and performs no drag. That is K6's touch resize and post-deploy check 5, both the engineer's.

## After round 2: the tooltip test (a check finding)

The before-handoff full Cypress run at `fdd46ab9` (2026-12-10, 17:01–17:20 UTC) passed 504 of 505. The failure was `scheduler-calendar.cy.ts`'s "shows the event's tooltip on hover in the month view": `cy.trigger()` on `mouseleave` failed because the chip "is being covered by another element: `<div class="cal-tooltip-inner">`". This is not the floor-plan race K1 v10 records, and it was not counted as one. Alone, the spec passed 8 of 8.

**Cause.** `CalendarTooltipDirective` appends the tooltip to the body and positions it once, in a `requestAnimationFrame` (0.32.2, `fesm2022/angular-calendar.mjs:597–615`), against where the chip is when it opens. 0.32.2's open-day panel is still sliding open after the hover (`cal-slide-down 150ms`, `css/angular-calendar.css:99`), which grows `main`'s scroll range below the chip. Cypress's default scroll into view before `mouseleave` then moved the chip up, and a move of about 5–54 px put it under the tooltip. A test-only harness, removed before the commit, let the page settle and set `main`'s scroll to its maximum before the hover; it reproduced the failure.

**Fix** (`d2f82017`; the engineer's approval after round 2; plan, commit sequence item 6, platform `fe88b7e`). Both triggers pass `{ scrollBehavior: false }`, with a comment: a pointer does not scroll between hover and leave. Only Cypress's scroll is skipped. Its visible, disabled, animating and covered checks still run before each trigger (Cypress docs, *Interacting with Elements*, Actionability: `.trigger()` "follows all the rules of Actionability"). The assertions are unchanged. Under the harness the committed spec failed with the covered error, the fix passed, and taking the option off `mouseleave` failed again with the same error. Without the harness the scheduler and schedules specs pass 28 of 28 and the calendar spec alone passes 8 of 8 runs. Several harness runs failed at sign-in instead, while insgt-api's dev server stalled (codebase notes, *Found, not fixed (slice 2b)*); none of them is counted.

## Round 3

No finding. Claude read `d2f82017` against the library's source (above) and Cypress's actionability rules: the test still fails if the tooltip does not appear, shows the wrong title or stays after the leave, and both triggers still require the chip to be visible and uncovered. A user's pointer is not affected, since nothing scrolls the page between hover and leave. Codex: "No actionable findings survived the review of `4525d342...HEAD`, including `d2f82017`." Its uncertainty: without running the spec it could not confirm the failure's exact timing or rule out another intermittent layout race. The calendar spec alone 8 of 8 and the full run at `d2f82017` (Evidence) are the record there.

## Checked and clean

- **The prompt's six traps.**
  1. No pinned date output edited: `git diff 8fa18f99..HEAD -- '*.spec.ts'` is empty, and B1–B9 pass unchanged on 4.4.0, so no date a human reads changed. The one visible change the plan names is the open-day panel's slide (Q2 (a)), which is not a date.
  2. The lock diff is the calendar's tree and `date-fns` only: six entries changed and `@babel/runtime` removed. One `date-fns`, 4.4.0. Every version is on the frozen list, and every entry was 194–472 days old at the install.
  3. No `skipLibCheck`, `CUSTOM_ELEMENTS_SCHEMA` or `NO_ERRORS_SCHEMA`: no added line of `git diff 4525d342..d2f82017` matches any of them, or `date-fns-tz`, `@date-fns/tz` or `TZDate` (grep exit 1).
  4. No calendar template changed or reformatted. `src`'s diff is the four pin specs and the one stylesheet rule the plan change admits.
  5. `moment`, the Material date adapter and time-zone behaviour are untouched, and date-fns 4's time-zone support is not adopted.
  6. B2's spec (`scheduler-calendar.cy.ts`) is neither skipped nor loosened. C2 changed its fixture's time, not an assertion, and `d2f82017` changed how the two triggers fire, not what they assert; Cypress's actionability checks still run. The full run's one-off reading on 2026-12-09 is the floor-plan race recorded under K1 v10. The tooltip failure at `fdd46ab9` was not passed off as that race; it was diagnosed and fixed (above).
- **Out of the diff.** No NgRx, state-layer, API-model, lazy-route or PWA change. No AB 723 or Fair Housing display change. `CLAUDE.md` needs nothing (plan F14).

## Evidence

The before-handoff checks, at insgt-ops `d2f82017` with the tree clean, on 2026-12-11 (Node v22.24.0, npm 10.9.9). Files under `/tmp/slice-dependency-upgrade-slice-2b/evidence/`, backed up to `~/.claude/slice-backups/dependency-upgrade-slice-2b/`. The same checks at `fdd46ab9` are kept in `evidence/at-fdd46ab9/`.

| Check | Result at `d2f82017` | File |
| :-- | :-- | :-- |
| Lint | exit 0, 0 findings, 949 `.ts` and 242 `.html` | `F61` |
| Lint can fail | the planted trio on a copy: exit 1, 3 problems, each named | `F73` |
| Unit | 48 files, 683 tests, exit 0 | `F62` |
| Production build | exit 0; initial 2.75 MB raw, 593.26 kB transfer; 10 warnings. Hashed file names identical to `fdd46ab9`'s build | `F63` |
| K3 | the 4 control files, no `dist/browser/`, no inline script, one `onload`, the same 9 unhashed files; `ng-version` 21.2.26 | `F64` |
| A1 | `angular-calendar` 0.32.2, `angular-draggable-droppable` 9.0.1, `angular-resizable-element` 8.0.3, `calendar-utils` 0.12.5, one `date-fns` 4.4.0, `@angular/core` 21.2.26, `typescript` 5.9.3 | `F65` |
| K2 | `npm ls --all` exit 0, no `invalid` or `missing`; reinstall "up to date", lock `e464d444…` byte-identical, tree clean; `npm ci` on a copy exit 0, 953 packages, lock unchanged | `F66`, `F75`, `F72` |
| K4 | `overrides` removed on a copy: `ERESOLVE`, exit 1, `vitest@4.1.10` against `@types/node@12.20.55` | `F74` |
| Pins and scope | B1–B9 29 of 29; `git diff 8fa18f99..HEAD -- '*.spec.ts'` empty; `src` diff is the four pin specs and `_scheduler.css`; `CLAUDE.md` grep exit 1 | `F67` |
| K8 | 6 entries changed and `@babel/runtime` removed; 193.9–471.5 days old at the install | `F68`, `F69` |
| Trap 3 | no added line matches (grep exit 1) | `F96` |
| Cypress | 69 specs, 505 of 505, exit 0, 18 min 50 s | `F71` |
| The tooltip fix | scheduler and schedules specs 28 of 28; the calendar spec alone 8 of 8 runs | `F94`, `F95-1`…`F95-8` |
| K7 | `--from f80db282`: 3 passing, reload 33 s, open tab 302 s, reverse 302 s, exit 0; error report 8 of 8, exit 0. The first run at this HEAD failed the reverse case (no reload within 420 s; the case took 12 minutes where it takes 5) with build B byte-identical to the one that passed at `fdd46ab9`; the rerun passed. *Inference, not verified:* the host slept during the first run (codebase notes) | `F76`, `F76-k7-update-run1-failed`, `F77` |
