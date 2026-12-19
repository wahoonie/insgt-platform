# Dependency upgrade, photographers — slice P0: trustworthy checks

Status: **withdrawn, 2026-12-19** (design v10). It was approved with eight amendments the same day; the engineer withdrew it mid-implementation, judging a manual pass over the app's five screens (design §6) sufficient. Branch `chore/dependency-upgrade-photographers-p0` keeps `1075d81` (version strings aligned to 5.7.0) and `6d543ee` (three packages removed; its lock equals the trial's `56c93405…`, lint exit 0, build not completed). Nothing from it merges; P1 may cherry-pick the removal. The real tree is back on `main` with `node_modules` restored by `npm install --legacy-peer-deps` (lock unchanged, `git status` clean). The survey and install-trial facts below remain true of `b08f0043`.

Contract: [design v8](../architecture/dependency-upgrade-photographers.md) §3 (P0's row), §4 (the every-slice lines and P0's A1–A7), §5 (G1, G2, G7), and the [slice-implementation skill](../../.claude/skills/slice-implementation/SKILL.md). There is no slice prompt; Scope and Acceptance come from the design's P0 row and §4, as the skill allows. Ops' slice 0 is the pattern (ops doc D16; `dependency-upgrade-codebase-notes.md`, *Error reporting*).

Repo: `apps/insgt-photographers` (code); `/workspace` (this plan, the design correction, the codebase notes, the review record). No API, schema or model-call change.

## States

- **B** — the base: insgt-photographers `main` @ `b08f0043`, tree clean, release `1797651866`. Every measured value below was read on B or on a validated rsync copy of B (358 tracked paths, 0 missing, 0 different), in the container: Node v22.24.0, npm 10.9.9, `legacy-peer-deps` false.
- **End** — the slice's HEAD. Nothing here was measured on it; End values are reasoned and marked.

`R` = `/tmp/slice-dependency-upgrade-photographers-p0`; evidence in `R/evidence/`; reference locks in `R/` with hashes in `R/trial-locks.sha256`. Backed up to `~/.claude/slice-backups/` at every stop.

## Survey

| What | Where | Fact |
| :-- | :-- | :-- |
| Baseline builds | `R/evidence/build-{dev,prod}.log` | Both exit 0 on B, `--output-path` outside the tree, `git status --porcelain` empty afterwards. Production: **initial total 1.86 MB raw, 408.26 kB transfer, 0 warnings**, 133 files. Development: initial 4.99 MB |
| Output layout | the same run | With `--output-path <dir>`, files land under `<dir>/browser/`; the real `dist/` is flat (`angular.json:23–26`, `browser: ""`) |
| Shipped version | B's production output | `chunk-25USFRLJ.js` holds `version:"5.7.0"`; `"5.6.0"` occurs in no output file. `environment.prod.ts:3` replaces `environment.ts` (`angular.json` `fileReplacements`), so **release `1797651866` shipped as 5.7.0**, while `package.json:3` and `environment.ts:3` say 5.6.0 |
| What reads the version | `grep -rn -E "environment\.version\|env\.version" src` | Only `app.component.html:68`, the sidenav's "Version" line |
| The 65-second check | `app.component.ts:139–152`; `@angular/service-worker/ngsw-worker.js:1723–1731` | `checkForUpdate()` asks the service worker, which fetches `ngsw.json` and compares `hashManifest(manifest)` with its latest hash. `environment.version` plays no part: **the string is cosmetic**, and bumps stay with the engineer |
| Lint | `R/evidence/survey-lint.log` | exit 0, "All files pass linting" |
| Strict peer check | `R/evidence/npm-ls-all.log` | `npm ls --all --no-legacy-peer-deps` exit 1, 32 `invalid` lines (design F2) |
| Plain `npm ci` on B | `R/evidence/trial-npm-ci-plain.log` | **exit 1, `ERESOLVE`**: `peer @angular/core@"^19.0.0" from @ngrx/effects@19.2.1` |
| `npm ci --legacy-peer-deps` on B | `R/evidence/trial-npm-ci-legacy.log` | exit 0; lock unchanged (`0c73bbe4…`); 76,880 files under `node_modules` (the real tree has 76,916: 36 files a fresh install does not write) |
| Providers | `src/app/app.config.ts:36–62` | Standalone; no `ErrorHandler` provider |
| Service worker | `@angular/service-worker/fesm2022/service-worker.mjs:478`, `:545`, `:113`; `app.component.ts:139` | Registration returns early unless `'serviceWorker' in navigator`; the comm channel takes `navigator.serviceWorker` (undefined if absent); `isEnabled` is `!!this.serviceWorker`; with it false, `observeAppUpdates` returns before the interval |
| Auth | `auth-guard.service.ts:42–80`; `auth.service.ts:41`, `:71` | Guard needs `authenticated$` and a token in localStorage under `environment.jwt.tokenKey`, then `GET users/self`. No client-side expiry check: `grep -rn -E "\bexp\b" src` → empty |
| API | `insight-api.service.ts:54–102` | `HttpClient` with `withFetch()` (`app.config.ts:51`): visible to `cy.intercept` |
| Remote resources | `src/index.html:10` | `@import url("https://use.typekit.net/yik5avw.css")` — stubbed in the smoke |
| CSP | `grep -n -i "content-security-policy" src/index.html` → exit 1 | No meta policy. A header-level policy from CloudFront is unknown here; only the positive control (PC1) covers it |
| Time-dependent code | `grep` in `src` for `debounceTime`, `auditTime`, `throttleTime`, `Date.now` → empty | `new Date()` reads the pinned date at `scheduler-calendar.component.ts:209`, `schedule-index.page.ts:257`. On the path in libraries: Material sidenav `debounceTime(10)` (`sidenav.mjs:684`) — the one non-zero debounce; CDK's `debounceTime(0)` emits under a frozen `Date` (it compares `>=`). Timers (`interval(30000)`, `interval(400)`, `setTimeout`) run in real time, since only `Date` is faked |
| Ops' reporter | insgt-ops `src/app/core/errors/` | `@honeybadger-io/js` 6.17.4; `factory()`, no plugins; browser entry point. **Revision = `package.json` version** (`error-reporter.ts`, `createClient`) |
| Ops' in-zone rehearsal | insgt-ops `scripts/rehearse-update.mjs:17–19`, `:57–101`, `:223–226` | A **temporary copy** gets `src/app/rehearsal-errors.ts` and a patched `AppComponent.ngOnInit` that raise the error named by `?rehearsal=`; the copy is built and served. "The hook is written by this script into the copy, never into the tree" |
| Ops' live control | ops codebase notes, *The baseline window*, check 3 | The engineer ran `setTimeout(() => { throw new Error('insgt-ops deploy check …') })` in DevTools; fault `135960390` arrived. It exercised the `window` `error` listener only |
| Cypress | `cypress/support/e2e.ts:17`; `~/.cache/Cypress` | Commands not imported; the ten specs need a real API. Cypress 14.5.1 is cached |

Collisions: `grep -rn -i -E "honeybadger|ErrorHandler" src package.json` → empty; `cypress/smoke/`, `src/app/core/errors/`, `tools/` and `cypress.smoke.config.ts` do not exist.

### Install trials (amendment 4)

All on the validated copy, in commit order, from B's lock (`0c73bbe4…`):

| Step | Command | Lock after | Diff against the step before |
| :-- | :-- | :-- | :-- |
| 1 | `npm version 5.7.0 --no-git-tag-version` | `b55d66ad…` | the two root `version` fields |
| 2 | `npm uninstall @types/jasmine angularx-flatpickr ngrx-store-freeze --legacy-peer-deps` | **`56c93405…`** | removed 5: the three, `angularx-flatpickr/node_modules/tslib@1.14.1`, `deep-freeze-strict@1.1.1` (only `ngrx-store-freeze` used it); added 0; changed: the root entry only; platform entries removed: 0 |
| 3 | `npm install @honeybadger-io/js@^6.17.4 --legacy-peer-deps --before=2026-12-12T04:00:00Z` | **`7f4cadb5…`** | added 15, removed 0, no version changed. `@types/node` 12.20.55 loses `"dev": true`: Honeybadger's `@types/express` chain depends on it. No added entry has an install script |

Release age (K8), cutoff 2026-12-12T04:00:00Z: every added entry is older (`R/evidence/trial-honeybadger-k8-dates.txt`); the youngest is `@types/express-serve-static-core` 5.1.4, 2026-12-10T16:35:40Z. `@honeybadger-io/core` 6.12.3, `stacktrace-parser` 0.1.11 and `json-nd` 1.0.0 match ops' lock.

**The real tree's lock after commits 2 and 4 must equal `56c93405…` and `7f4cadb5…` byte for byte.** A difference is a stop.

## Decisions

1. **G2 — sign-in through the form, against stubs.** The smoke fills the sign-in form; `cy.intercept` answers the session request with a token built in the spec, then `users/self`. Rejected: seeding localStorage, which skips the screen P1 and P2 can break. If the app checks the token in a way a spec-built one cannot meet, that is a strike, and the seeded token is the fallback, recorded.
2. **The smoke runs against the production build, served statically** (Q2). `cypress/smoke/serve-dist.mjs` (Node's `http` only) serves a directory with an `index.html` fallback. `npm run smoke` runs `cypress/smoke/run.mjs`: it builds, starts the servers, runs Cypress with `cypress.smoke.config.ts`, and stops them. `/scripts` is gitignored, so everything lives under `cypress/smoke/`.
3. **The service worker is absent in the smoke (amendment 6).** Before load the spec runs `delete win.Navigator.prototype.serviceWorker` and asserts `'serviceWorker' in win.navigator` is false. Angular then never registers (`service-worker.mjs:478`), `SwUpdate.isEnabled` is false (`:545`, `:113`), and `observeAppUpdates` returns at `app.component.ts:139` — no 65-second interval, no `RefreshDialog`. B8 proves it: no request for `ngsw-worker.js` or `ngsw.json`. Rejected: a no-op `register`, because Angular chains `.catch` on its result (`:533–535`). The update prompt is A7, the engineer's check.
4. **Clock, zone and variation (amendment 2).** `cy.clock(PINNED, ['Date'])` with `PINNED` = 2026-12-16T17:00:00Z, a Wednesday, so `Date` is frozen and timers run. After every visit and interaction the spec calls `cy.tick(1000)`, past sidenav's 10 ms debounce. The spec-built token's `iat` and `exp` are set relative to `PINNED`. Viewport 390×844. Cypress runs with `TZ=America/Los_Angeles`, set by `run.mjs`, so dates render the same on the Mac and in the container. Animations: Cypress's screenshot freeze, plus a style injected before each screenshot that sets `animation: none` and `transition: none` on every element. The Typekit CSS is answered with an empty stylesheet.
5. **Any unstubbed request fails the smoke.** A catch-all intercept for every host the smoke does not stub (the API, the image handler, Typekit's font files, Honeybadger) fails the test and names the URL. This makes "no ngrok" and "no notice to the real project" true by construction.
6. **The `ErrorHandler` check (A3).** The spec wraps `console.error` before load and asserts it was never called, at the end of each test. The handler calls `super.handleError` last, as ops' does, so Angular's console line survives Honeybadger. A notice to `api.honeybadger.io` during the smoke fails the test with its own message. Both are proven red **on End, with the Honeybadger handler installed** (B2, B3).
7. **Honeybadger, as ops built it, adapted to a standalone app.** `src/app/core/errors/honeybadger-report.ts`, `error-reporter.ts` and `honeybadger-error-handler.ts`, copied in shape from ops, with `errorReportingProviders` spread into `app.config.ts`. A client is built only when `environment.production` and `environment.honeybadger.apiKey` are set.
8. **G1 — where the key lives.** `environment.prod.ts`, `honeybadger.apiKey`; `environment.ts` holds `''`. It is a browser key and ships in the bundle. It appears in no document, log or evidence file; evidence is scanned for it before the handoff.
9. **The revision is the commit (Q1).** `tools/revision.mjs` prints `git rev-parse HEAD`, with `-dirty` appended when `git status --porcelain` prints anything. `build:prod` passes it as `--define HONEYBADGER_REVISION="'<revision>'"`; the CLI accepts `key=value` for object options (`@angular/cli/src/command-builder/utilities/json-schema.js:25`), and `define` is the application builder's (`@angular/build/.../application/schema.json`). The reporter reads it through `typeof HONEYBADGER_REVISION === 'string'` and falls back to `unstamped`, so `ng serve` and an unstamped build do not throw. **Divergence from ops**, whose revision is the `package.json` version; recorded in the codebase notes. If `--define` from `build:prod` fails three ways, that is a stop.
10. **Secret-bearing routes.** This app's routes with a secret in the path or query (the sign-in code flow, any reset token) are listed from `src/app/**/*.routes.ts`, and pinned in `SECRET_ROUTE_PREFIXES` in the same commit; the list is shown at the verification gate.
11. **The in-zone error path, as ops does it (amendment 5).** `run.mjs` makes a temporary rsync copy of the tree outside it, writes `src/app/rehearsal-errors.ts` and patches `AppComponent.ngOnInit` in the copy only, builds it with `build:prod` and serves it on its own port. Nothing in shipped code reads `?rehearsal=`. Cases raised there: an `Error` inside the zone (`ErrorHandler`), an `HttpErrorResponse` inside the zone whose URL carries a query string (amendment 8), and a rejection inside the zone. No stop: ops' mechanism is a copy, not a hook.
12. **The live commands are proven first (amendment 1).** The two lines the engineer will type in DevTools (*Post-deploy*) are run by `error-report.cy.ts` against the **unmodified** production build, by appending a classic `<script>` with that text to the page: the closest a spec comes to the console, since it runs in the page's realm and outside Angular's zone. Each must produce exactly one captured notice. Plain `Promise.reject` from outside the zone produces none, which zone.js logs instead (ops codebase notes, *Error reporting*); the spec records that as a known gap rather than a failure.
13. **Scrubbing is proven in Cypress, not Vitest.** The app has no unit runner and the design excludes adding one. `error-report.cy.ts` captures each stubbed notice and asserts its shape; ops' Vitest cases are the checklist.
14. **"Readable frame" (A4)** means the notice's stack names a build file with a line and column. Reading one means rebuilding the commit, which B6 shows reproduces the artifact.
15. **G7 — installs name the flag.** Commits 1–4 install with `--legacy-peer-deps`, because B is peer-invalid and plain `npm ci` fails (survey). E4 and the Mac's handoff block use `npm ci --legacy-peer-deps`. P1's commit (2) is where the flag stops.
16. **The existing ten specs and `cypress/support/e2e.ts` are left as they are.** The smoke has its own config and support file.
17. **The reference screenshots are committed** in `cypress/smoke/reference/`, from End, in a commit of their own, so every later slice compares against files in the repo. A run's screenshots go to `cypress/smoke/screenshots/`, which commit 3 adds to `.gitignore`. Comparison is by `sha256`: E5 shows two runs of one build are byte-identical. A difference is listed and the two images are viewed.

## Commit sequence (insgt-photographers, `chore/dependency-upgrade-photographers-p0`)

1. `chore: align the version strings with the 5.7.0 release` — `package.json`, `package-lock.json` (root fields), `environment.ts`.
2. `chore: remove three unused packages` — lock = `56c93405…`.
3. `test: add a stubbed smoke for sign-in and the scheduler` — `cypress.smoke.config.ts`, `cypress/smoke/{run.mjs,serve-dist.mjs,support.ts,smoke.cy.ts}`, the `smoke` script, `.gitignore`.
4. `feat: report runtime errors to Honeybadger` — the three files, `app.config.ts`, both environment files, the package (lock = `7f4cadb5…`), `tools/revision.mjs` and `build:prod`, the rehearsal copy in `run.mjs`, `cypress/smoke/error-report.cy.ts`.
5. `test: record the smoke's reference screenshots` — `cypress/smoke/reference/`.
6. `docs: correct the test commands in CLAUDE.md` — `ng test` is stale; `npm run smoke`, the install flag and the revision added.

Platform (`docs/dependency-upgrade-photographers`): this plan; the design and service-doc correction to 5.7.0 and the version finding; then the write-back (design amendment, codebase notes, review record).

Five app commits were approved; decision 17 adds commit 5.

## Coverage

S1–S4 are the design's P0 (a)–(d); S5–S6 are the engineer's Q1. E1–E6 are §4's every-slice lines and amendment 7. A1–A7 are the design's P0 lines. PC1 is amendment 1. B1–B9 are boundary cases.

| Row | Requirement | Proof | Type |
| :-- | :-- | :-- | :-- |
| S1, A1 | Baseline builds recorded | codebase notes, *Baseline*; values from B above | document (write-back) |
| S2, A2 | Smoke: sign-in, scheduler, hover `:184` and `:208`, pinned clock, screenshots | `cypress/smoke/smoke.cy.ts` "signs in and shows the scheduler", "shows the month tooltip", "shows the week tooltip" | spec |
| S3, A4 | Three error paths reach Honeybadger | `cypress/smoke/error-report.cy.ts` "reports an error inside the zone through ErrorHandler", "reports the deploy check's window error", "reports the deploy check's native rejection" | spec |
| S4, A5 | Three packages gone; build and lint unchanged | lock `56c93405…` at commit 2; build totals and lint against B | check (the build) |
| S5 | Version strings aligned | `grep` of `package.json:3`, the lock's root fields, `environment.ts:3`, `environment.prod.ts:3`: all 5.7.0 | check (the build) |
| S6 | Revision is the commit | B9 | spec |
| A3 | Smoke fails on `console.error`, Honeybadger installed | B2 | spec |
| A6 | Strict peer check fails first | `npm ls --all --no-legacy-peer-deps`: exit 1, 32 at B; at End exit 1 and its count (reasoned: 32; the removals carried none of the 32 lines) | check (design A6) |
| A7 | Update prompt on P0's deploy | the engineer, post-deploy | engineer |
| PC1 | A real notice from the live site | the engineer types the two lines (*Post-deploy*); two faults with the expected fields | engineer |
| E1 | Lint | `ng lint` exit 0 | check (the build) |
| E2 | Production build | `npm run build:prod` exit 0; warnings against B's 0 | check (the build) |
| E3 | Smoke green | `npm run smoke` exit 0 at End | check (the build) |
| E4 | Clean install | `npm ci --legacy-peer-deps` exit 0 on a validated rsync copy of End, `git status --porcelain` empty, lock unchanged | check (the build) |
| E5 | Screenshot reference set | two consecutive smoke runs of one build: byte-identical screenshots; hashes in the codebase notes | check (design §4) |
| E6 | The Mac builds what the container smoked | the Mac's `dist/` manifest (`sha256` per file, `ngsw.json` excepted) equals the container's for End | engineer (evidence prepared: the container's manifest) |
| B1 | Tooltip binding broken → red | deliberate break: remove `[mwlCalendarTooltip]` at `:184`; the month-tooltip test fails | spec |
| B2 | Error in a lifecycle hook → red, on End | deliberate break: `throw` in `SchedulerCalendarComponent.ngOnInit`; the `console.error` assertion fails | spec |
| B3 | A notice attempted during the smoke → red | the same break: the Honeybadger intercept's message also appears | spec |
| B4 | A notice carries nothing it may not | `error-report.cy.ts` "sends only the allow-listed fields" (no token, cookie, referrer, query string; secret routes cut) and "sends an HttpErrorResponse as its status and path only", whose URL is `…/rehearsal/orders?token=query-secret`: `query-secret` and `token=` appear in no field, message included | spec |
| B5 | An unstubbed request → red | deliberate break: remove one stub; the catch-all names the URL | spec |
| B6 | Two builds of one commit are identical | `diff -r` of two `build:prod` outputs of End, `ngsw.json` excepted | check (decision 14) |
| B7 | Plain `Promise.reject` outside the zone is not reported | `error-report.cy.ts` "records that a zone-aware rejection outside the zone is not reported" | spec |
| B8 | The service worker never starts in the smoke | `smoke.cy.ts`: `'serviceWorker' in navigator` false; no request for `ngsw-worker.js` or `ngsw.json`; no `RefreshDialog` | spec |
| B9 | Revision stamped | `error-report.cy.ts`: every notice from the unmodified build has `server.revision` equal to the build's `git rev-parse HEAD` (passed in by `run.mjs`); the copy's ends in `-dirty` | spec |

Counts: 6 Scope items, 7 Acceptance lines, 6 every-slice lines, 1 positive control, 9 boundary cases: 29 requirements in 26 rows (S1/A1, S2/A2, S3/A4 and S4/A5 share).

## Post-deploy verification (reasoned before the code exists)

**Before building on the Mac:** commit any version bump first. A build from a tree with uncommitted changes is stamped `<sha>-dirty`.

| Check | Expected |
| :-- | :-- |
| `grep -l "api.honeybadger.io" dist/*.js \| wc -l` before upload | at least 1 |
| `grep -l "<the deployed commit's sha>" dist/*.js \| wc -l` | at least 1; no `-dirty` beside it |
| Sign in on a phone; scheduler month and week | as release `1797651866` |
| **PC1**, on `https://photogs.insightphotos.net/scheduler`, signed in, in DevTools' console, with today's date: `setTimeout(() => { throw new Error('insgt-photographers deploy check YYYY-MM-DD error') })` then `void __zone_symbol__Promise.reject(new Error('insgt-photographers deploy check YYYY-MM-DD rejection'))` | The console shows the uncaught error, then `Uncaught (in promise)`. The Network tab shows two `POST https://api.honeybadger.io/v1/notices/js`, each 201. Within a minute Honeybadger has two faults: class `Error`, those messages, `environment` production, `revision` the deployed SHA, URL `https://photogs.insightphotos.net/scheduler` with no query, CGI data with no `HTTP_REFERER` or `HTTP_COOKIE`. A `Refused to connect` line instead means a header-level CSP blocks the endpoint. Resolve both faults; they are not baseline errors |
| A7: an open tab, 65 seconds or more after the deploy | `RefreshDialog`; accepting loads the new release |
| Honeybadger over the baseline window | the window opens at PC1's hour. Its working days are days with at least one scheduled shoot (design §3) |
| Initial bundle | 1.86 MB + about 0.03 MB (*estimate*, from the browser build's size; measured at the verification gate) |
| `ng lint`; warnings | exit 0; 0 warnings, as B |

The `ErrorHandler` path has no live control, as in ops: it is proven by the rehearsal copy (decision 11), and the first real app error is its first production reading.

## Handoff block additions (amendment 7)

The engineer builds the same commit on the Mac, in a worktree so the checkout is untouched, and compares the artifact:

```bash
cd ~/<path>/insgt-platform/apps/insgt-photographers
git worktree add --detach /private/tmp/photogs-p0 <End's sha>
cp .npmrc /private/tmp/photogs-p0/
cd /private/tmp/photogs-p0
node -v
npm ci --legacy-peer-deps && git status --porcelain
npm run build:prod
cd dist && find . -type f ! -name ngsw.json -print0 | xargs -0 shasum -a 256 | sort -k2 | shasum -a 256
```

The last line's hash is compared with the container's manifest hash, built the same way in a validated rsync copy of End (E4's copy). A difference is a finding; the engineer then pastes the manifest.

## Gates

The engineer's selection: the plan gate (passed), **the verification gate**, and the handoff. No Codex plan review. Before the handoff, `predeploy-review-angular` runs one round, with its Codex pass, aimed at commit 4: P0 ships to production and sends data out of the browser.

## Engineer's review, 2026-12-19

- **Q1** → survey (*Shipped version*, *The 65-second check*), decision 9, commit 1, S5, S6, B9; the design and service-doc correction to 5.7.0, with the finding "the version is hand-kept in three places (four with the lock)".
- **Q2** → decision 2. **Q3** → *Gates*.
- **Amendment 1** → decision 12, PC1, *Post-deploy*; the CSP row of the survey.
- **Amendment 2** → decision 4; the survey's time-dependent row.
- **Amendment 3** → survey (plain `npm ci` fails), decision 15, E4, the handoff block.
- **Amendment 4** → *Install trials*, with its stop rule.
- **Amendment 5** → decision 11. No stop.
- **Amendment 6** → decision 3, B8.
- **Amendment 7** → E6, *Handoff block additions*.
- **Amendment 8** → B4's second case, decision 11.

## Risks

- **The production-build smoke is untried.** If the server, the absent service worker or the sign-in stubs fail three ways, that is a stop, with the dev-server smoke plus a separate production rehearsal as the fallback to bring back.
- **`__zone_symbol__Promise`** is zone.js's saved native `Promise`, assumed from ops' notes; B-row "reports the deploy check's native rejection" proves it before the engineer types it. If it fails, the post-deploy line changes and the change is shown at the verification gate.
- **Screenshot stability.** If two runs of one build differ (E5), the comparison every later slice relies on is void.
- **Honeybadger's typings.** Ops imports the browser entry point because the default typings need `node:stream`. P1 commit (1) touches `@types/node`, and Honeybadger now makes it a transitive production dependency (trial step 3): removing the direct dependency (design F8) leaves 12.20.55 in the tree, so P1 has to take 22 explicitly. Recorded for P1's plan.

## Unverified

- Everything about End: the smoke, the bundle delta, the peer-check count, B6.
- The Mac: nothing here ran there. E6 and the handoff block are its checks.

## Host dev servers

The engineer's `lsof -nP -iTCP:4400 -sTCP:LISTEN` on the Mac, 2026-12-19: only `Code\x20H` (VS Code's helper, PID 91605). The session's HTTP probe to `host.docker.internal:4400` is in `R/evidence/` before the first real-tree install.
