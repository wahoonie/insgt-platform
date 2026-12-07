# Review record — dependency upgrade slice 1, insgt-ops

**Date:** 2026-12-07
**Branch:** `chore/dependency-upgrade-slice-1`, base `a0aee685` (`main`, production's commit), final `77979767`. Reviewed as `a0aee685...77979767`.
**Skill:** `predeploy-review-angular`, with the Codex step run in a detached worktree at the reviewed SHA
**Rounds:** one. No finding is in scope, so nothing changed after the reviewed SHA and no second round ran. Codex's two findings are recorded as out of scope under OD16 and go to slice 2's plan. One pre-existing defect is recorded, not fixed. No review finding is open. The final Cypress run's one failure is a race that predates the upgrade (*Evidence*), and what to do about it is left to the engineer.

## Run configuration

| | Round 1 |
| :-- | :-- |
| Reviewed | `77979767` |
| Claude | §2–§5 of the skill, finished before Codex's output was read |
| Model, effort | `gpt-6-astra`, `high`. Not `max`: a regression here is undone by a one-command rollback of a static build (D15), and no stored data or API changes |
| Sandbox | `danger-full-access` in a detached worktree at `77979767` (bubblewrap cannot run in this container). The brief told it to write nothing and gave it the plan, the design and the prompt's eight traps |
| Time (UTC) | 18:04 → 18:10 |
| Tokens | 181,695 |
| Worktree and real tree after | worktree at `77979767`, status empty; the real tree's branch and HEAD unchanged, status empty; `tar -d` against a backup taken before the run: no content, size or missing-file difference. Worktree removed |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | `scripts/rehearse-update.mjs:263–272`: `--from` with `--skip-build` reuses whatever builds the work directory holds, and nothing checks which commit they came from. A same-commit run followed by `--from a0aee685 --skip-build` passes without exercising production's build | **Out of scope**, regraded nit. Verified. `--patch` with `--skip-build` has been silent the same way since slice 0. The green K7 runs each built A from `a0aee685` (`build a: a0aee6852f4e…` in each log). The two deliberate-break runs (B4–B5) did use `--from a0aee685 --skip-build`, on the work directory the first green run had filled minutes before (that run at 14:47 UTC, the breaks at 14:57 and 15:06), so they ran on production's build and the slice's. Each alias also serves one build in place of both. OD16 lifts the ban on changing slice 0's script and specs for its two commits only (design §7.5; prompt trap 6), and the first of them is `f1e0f168`. To slice 2's plan: refuse `--from` with `--skip-build`, or record each build's source SHA and check it on reuse (design K7, v8) |
| 2 | codex | should-fix | `cypress/rehearsal/service-worker-update.cy.ts:107–115`: the reverse case proves a reload onto a page without B's marker, not that build A booted. If A's HTML arrived without its JavaScript, the case would pass | **Out of scope**, regraded nit. Verified that the assertion is weaker than the test's title. The forward cases check only the `index.html` marker too, as they did at `a0aee685` (`:74`, `:86`). The scenario is not reachable on the path the case tests: `ngsw-config.json`'s `app` group prefetches `/*.js` and `/*.css`, and the worker makes a version ready only once the group is cached. A bootstrap that throws would reach the case's `console.error` check. Same OD16 reason. To slice 2's plan: after each swap, wait for a rendered sign-in control, in all three cases (design K7, v8) |
| 3 | claude | — | `[spin]="true"` on four `fa-icon`s does nothing: `listing-description.html:32,133` and `order-status.component.html:2,7` | **Out of scope, pre-existing.** Neither angular-fontawesome 1.0 (`icon.component.d.ts:62` at `a0aee685`) nor 3.0 has a `spin` input; `animation="spin"` is the input. Production's "Importing" cog and the listing-description sync icon do not spin today. The build does not report the binding, because basic template type-checking skips embedded views and all four are inside one. Recorded in the codebase notes |

## Checked and clean

- **The prompt's eight traps.**
  1. The schematic commit (`3e69519e`) holds the schematics' own edits only: the eight `angular.json` generation defaults, `moduleResolution`, `app-update.service.ts:1–3`, and angular-eslint's `package.json` floors (plan F14, kept as written by D-c). The lock, `package.json` and `tsconfig.json` matched trial 9's sha256 before the commit.
  2. `tsconfig.json` changes only `moduleResolution`, set by the CLI's migration, and the `paths` entry the engineer chose (Q2).
  3. Only `prefer-inject` is turned off (§1.3). No budget changes. The touched specs have no `.only`, `.skip` or `xit`.
  4. Every version is the plan's frozen list. The two eslint floors are angular-eslint's migration's, with the installed versions unchanged.
  5. `dist/` keeps its layout (K3), and `ngsw-worker.js` is not patched.
  6. The rehearsal script and spec change in `f1e0f168` only.
  7. K8: every added or changed lock entry predates the install by seven days.
  8. One Font Awesome core.
- **angular-fontawesome 3 rethrows a missing icon on every change detection.** `renderedIconHTML` is a `computed` (`fesm2022/angular-fontawesome.mjs:293`). `findIconDefinition` throws inside it for a name the library lacks (`:329`), and `faWarnIfIconSpecMissing` throws for an undefined icon (`:93`). A `computed` caches the error and rethrows it on every read; 1.0 threw once, in `ngOnChanges`. That is how the undefined `faPen` (fixed in `beda84aa`) emptied the teams table. Every way a name reaches `<fa-icon>` was checked against the 312 names and aliases `icon.module.ts` registers:
  - template literal arrays (verification);
  - the seven literal names inside template ternaries;
  - 21 literal arrays in `.ts` files;
  - 22 `app-menu-button`s, all with static, registered names;
  - 5 `app-fab-button`s, each with a known `buttonIcon`;
  - 33 `app-copy`s, `"false"` or the `copy` default;
  - the daily-tasks filter's options, one without an icon and guarded;
  - the five bindings that take a `fasds` name from API data, each inside an `*ngIf` or `@if` on that value. Every value stored in the dev database (a production restore) is registered: order types 20 names and 17 nulls, services 19 names and 12 nulls. So are the 29 names of `orderIcons` (`order.model.ts:446`), the only list the forms offer.
- **Font Awesome 7's width.** `:root { --fa-width: auto }` also reaches `.fa-layers`, which reads the property; `src` has no `fa-layers`. `.fa-stack` keeps a fixed 2.5em, and stack items set `--fa-width` themselves.
- **ng-select.** The tag-photo dialog holds the only `<ng-select>`.
- **Node.** CLI 20 needs `^20.19.0 || ^22.12.0 || >=24.0.0`. The host is on 22.23.5 (D19), and the handoff block checks `node -v` first.
- **Out of the diff.** No NgRx, state-layer, API-model, lazy-route, OnPush or signals change, so no Vitest change was needed. No AB 723 or Fair Housing display change.

## Evidence

The reviewed SHA is the final insgt-ops HEAD: the write-back changes only the platform repo. Every check ran at `77979767`, after a restart of `bin/dev api ops` on that tree:

- lint exit 0, 0 findings, 945 `.ts` and 242 `.html`; the planted pair exits 1 with both named; with `prefer-inject` on, 839 findings, all that rule;
- 44 files and 654 unit tests; `build:prod` exit 0, 2.74 MB, 10 warnings;
- `npm ls --all` exit 0; `npm ci` on a copy exit 0, with the lock unchanged;
- K3 as recorded, with the unhashed-file `find` run under `-regextype posix-basic`; K8: 523 entries, none younger than seven days;
- the update rehearsal from `a0aee685`, 3/3 (reload 33 s, open tab 302 s, reverse 302 s), and the error-report rehearsal 8/8. Both started from fresh builds, and the tree was clean after each;
- Cypress exit 1: 67 specs, 496 tests, 495 passing.

**The one Cypress failure is not this slice's.** It is `floorplan-list.cy.ts:147`, an element "clipped by one of its parent elements". Within about a second of opening the order, the page's content pushes the floor-plan card below the 720 px viewport of its scrolling container, and the spec's `be.visible` passes only if it runs first.

- Run alone eight times, the unchanged spec failed in 4 runs on Angular 20, and in 4 runs on an Angular 19 dev server built from `a0aee685`.
- A layout probe, a copy of the spec outside the repo, found the same settled layout on both versions.
- It is recorded in the codebase notes, under *Found, not fixed (slice 1)*.
- It is not fixed here, because the plan names no change to that spec. Whether to fix it, and where, is the engineer's decision.

Logs are under `/tmp/slice-dependency-upgrade-slice-1/evidence/final/` (summary: `v27-floorplan-flake-summary.txt`).
