# Review record — dependency upgrade slice 0, insgt-ops

**Date:** 2026-12-02
**Branch:** `chore/dependency-upgrade-slice-0`, base `9e98c73e` (`main`), final `3422d9a8`. Reviewed as `9e98c73e...HEAD`.
**Skill:** `predeploy-review-angular`, with the Codex step run on an rsync copy of the tree, without `.git`
**Rounds:** two. Every finding is fixed, disagreed with a reason, or recorded as out of scope; none is open. The three round-2 fixes were not reviewed again: a third round is the engineer's call.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `f0011856` | `ef763fbf` (round 1's fixes folded in) |
| Model, effort | `gpt-6-astra`, `ultra` | `gpt-6-astra`, `ultra` |
| Sandbox | `danger-full-access` on a copy without `.git`, `--skip-git-repo-check`; told to write nothing | same; also given round 1's fixes as a separate diff and the engineer's decisions, so as not to re-argue them |
| Time (UTC) | 16:23 → 16:30 | 16:44 → 16:48 |
| Tokens | 126,116 | 89,475 |
| Copy and real tree after | copy byte-identical (`sha256sum` of every file); tree unchanged | same |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | claude+codex | blocker | Honeybadger adds `document.referrer` after every `beforeNotify` handler (`honeybadger.js:3362`), so a referrer's query string reached the notice | **Fixed**, regraded should-fix: the plan had listed the referrer as carried, and a same-origin referrer here has no query. `scrubNotice` sets `cgiData.HTTP_REFERER` to `undefined`, which the library's merge lets win (`:3376`). Vitest B8 and rehearsal B11 (a `?token=` referrer on every case), each red first |
| 2 | codex | blocker | Error messages and stack-frame URLs can carry secrets; a `JSON.parse` `SyntaxError` quotes its input | **Fixed in part.** The `SyntaxError` excerpt is removed (B29): it broke the plan's ASSUMPTION that no message carries a response body. The rest are decisions the engineer made: messages are sent as written apart from the code's rules (plan, gap 4), and stack-frame URLs keep their query strings (verification gate, 2026-12-02) |
| 3 | codex | blocker | `/#/sessions;x=1/reset-password/…` and percent-encoded segment names escape the secret-route prefix | **Disagree.** The app and the API never produce such a URL, and a crafted one carries its author's own token, not a victim's. Recorded as a limit in the codebase notes |
| 4 | codex | should-fix | `rehearse-update.mjs --work <inside the repo>` deletes tracked source (`fs.rmSync` of each build folder) | **Fixed.** Shown on a scratch clone first: `error-report --work src/app/core` deleted four tracked files. The script now refuses a work directory inside the repository |
| 5 | codex | should-fix | The library logs its own failures: `console.warn` for a refused request (`:2124`), `console.error` for a failed one (`:2136`). Acceptance 4 keeps the console as it was | **Fixed.** A silent logger in `honeybadgerOptions` (B9). B12 now covers a 500 and a dropped connection and checks `console.warn` as well; both red against the old build first |
| 6 | codex | should-fix | The schedules spec's failure case accepts a page that stays loading; `ReadCollectionError` leaves a loading flag `true` (`schedule.reducers.ts:64–67`, `reducer.service.ts:34`) | **Out of scope:** an app defect, reported, not fixed (the prompt's Out of scope 2). B15 asserts what the plan pinned. Recorded in the codebase notes |
| 7 | codex | should-fix | The rehearsal server's `startsWith(root)` let `/..%2fa-private/…` reach a sibling folder, and a malformed escape threw inside the request handler | **Fixed.** `path.relative` containment, and 400 for bad encoding. Shown with a throwaway spec: the old config served the sibling file (200), the new one does not |
| 8 | codex | nit | The window listeners have no teardown | **Disagree.** They live as long as the page, the same documented choice as `AppUpdateService`'s streams; the app never bootstraps twice |
| 9 | claude | nit | `honeybadger-report.ts` declared four internal shapes with `interface` (clean-typescript) | **Fixed**: `type` |
| 10 | claude | nit | The rehearsal's clean-tree check left out `package-lock.json` and `tsconfig.json` | **Fixed**; widened again in round 2 |

Found while fixing 5: Chromium sends a POST again when its connection resets before any response. A scratch probe showed one `fetch` from the page and two identical requests at the proxy, 12 ms apart, so B12 counts distinct notices.

## Round 2

| # | Source | Severity | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | blocker | The round-1 excerpt rule matched the nearest quotes, so input that contains quotes (`token="abc123"`) left the token between two `"…"` | **Fixed.** Everything from the first double quote to the last is replaced; two Vitest cases (quotes, line breaks) red first, and restoring the old pattern turns them red |
| 2 | codex | should-fix | The `--work` guard took `<repo>/..rehearsal` for outside (`path.relative` gives `..rehearsal`) and did not resolve symlinks | **Fixed.** Canonical paths through the nearest existing ancestor, and `..` matched only as a whole segment. On a scratch clone the old guard created `..rehearsal` inside it; the new one refuses that, the repo itself, a subfolder and a symlink into it |
| 3 | codex | should-fix | The clean-tree check missed `vendor/` (`angular.json:46–47`) | **Fixed.** Everything that can reach a build is checked: all but `cypress/`, `scripts/`, `docs/` and Markdown. On the clone a modified vendor file passed the old check and is refused now |
| 4 | codex | — | Round 1's fixes checked and correct: the silent logger, the referrer override, the 400, the containment, the new rehearsal cases | — |

## Checked and clean

- The repair commit `60bd2db0` touches `package-lock.json` only; Honeybadger is `4360ee66`, alone; no direct dependency changes version (both rounds, and `lockdiff` against the trials).
- Every added and changed lock entry is at least seven days old at install (`--before=2026-11-24T00:00:00Z`).
- No lint rule changed, no lint finding fixed, no budget raised; `.eslintrc.json`, `angular.json`, `ngsw-config.json`, the deploy scripts and `DEPLOY.md` are untouched; `dist/` has the same layout.
- No `.skip`, `.only`, `xit` or `pending` in an added spec line; every spec file is new; every new spec was seen red.
- No NgRx, API model, lazy-route, OnPush or signals change, and no AB 723 or Fair Housing display change.
- Constructing the client starts no timer (the events worker arms one only with queued events, and events are off), so it cannot hold the app's zone unstable.

## Evidence

- At `3422d9a8`: lint exit 0, 0 findings; 44 files, 654 unit tests; `build:prod` exit 0, 2.69 MB; `npm ls` and `npm ci` on a copy exit 0; Cypress exit 0, 67 specs, 496 tests; the update rehearsal 2/2 (reload 34 s, open tab 302 s) and the error-report rehearsal 8/8, each from fresh builds.
- Each fix was red first and has a deliberate break; logs under `/tmp/slice-dependency-upgrade-slice-0/evidence/review1-*` and `review2-*`.
- The fixes were folded into the commits they belong to by a cherry-pick rebuild. The tree was compared with the pre-rebuild tip each time and was identical (`git diff --stat` empty).
