# Plan: photographers slice PH (Honeybadger error reporting)

**Design:** `docs/architecture/dependency-upgrade-photographers.md` v20: §3 row PH, §4 A14, §5 G1, G13, G14.
**Repo:** `apps/insgt-photographers`. Base: `main` @ `043cc9c` (P1, live as release `1797680429`, 5.9.0). Branch: `feat/honeybadger-error-reporting`, cut at implementation.
**Classification:** additive. Nothing existing reads the reporter, and no dependency version changes. Gates: after this plan, then the handoff. No Codex plan review (the table's additive row); the predeploy review with its Codex pass runs on the diff.
**Measured on:** every value below was read on `main` @ `043cc9c`, or on an rsync copy of that tree (`/tmp/slice-dependency-upgrade-photographers-ph/trials/copy`, checked against the tree: 0 tracked files missing or different, 75,649 `node_modules` files in both). The copy's trials used the forms the slice will run.

## Prerequisites

- P1 is deployed and its checklist passed on production (the engineer, 2026-12-19).
- Before the first install in the real tree: no dev server on the Mac's port 4400 (the engineer's `lsof -nP -iTCP:4400 -sTCP:LISTEN`).
- The engineer supplies the Honeybadger key (G1) and production's response headers (`curl -sI https://photogs.insightphotos.net/`) with this plan's approval.

## What is built

| File | What |
| :-- | :-- |
| `src/app/core/errors/honeybadger-report.ts` | Every rule that decides what leaves the browser. No runtime imports; `import type` only |
| `src/app/core/errors/error-reporter.ts` | The client and the one place a notice is sent, as in ops. It holds the `instanceof HttpErrorResponse` test |
| `src/app/core/errors/honeybadger-error-handler.ts` | The `ErrorHandler` and `errorReportingProviders`, as in ops |
| `src/app/app.config.ts` | `...errorReportingProviders` in the root providers |
| `src/environments/environment.prod.ts`, `environment.ts` | `honeybadger: { apiKey }`: the key in production, empty in development |
| `test/honeybadger-report.test.ts` | The rules' tests, run by Node's own runner. Outside `src/`, so lint (`angular.json:104–107`, `src/**`) and the build (`tsconfig.app.json`: `main.ts`, `polyfills.ts`, `src/**/*.d.ts`) never see it |
| `tools/check-built-file-names.ts` | The repeatable built-file-name check (design G13, condition 2; P2's A15). Not `scripts/`, which `.gitignore:50` ignores; `git check-ignore -v tools/check-built-file-names.ts` prints nothing |
| `package.json` | The dependency; `test` and `check:built-file-names` scripts; the commit stamp in `build:prod` |
| `CLAUDE.md` (app) | Commands, and the rule that a new route or endpoint joins the allow-list in the same commit |

Carried over from ops unchanged: `Honeybadger.factory()` with no plugins, the silent logger, 25 notices per page load, the once-guard, the allow-listed notice (class, message, stack, fingerprint), type-only reports for non-errors, the `SyntaxError` excerpt rule, and `scrubNotice` deleting cookies, params, session, context and headers and blanking the referrer. The client is pinned exactly at 6.17.4, the version ops runs and the one its scrub was validated against, so ops' findings about what the client adds to a notice hold. A version change must be deliberate. The lock also pins its `@honeybadger-io/core` at 6.12.3; the client's own range for it is `^6.12.3`, so a lock rebuilt from scratch could move it, and the payload check below is what would show that.

## Decisions

Decided here under the design's v19 rule (fail-closed, recorded in design v21, listed for the gate). Items 1 and 2 change what leaves the browser; the engineer approved both at the gate, 2026-12-19.

1. **Revision is `<version>+<commit>`**, for example `5.9.1+043cc9c`. The version is `environment.version` (`environment.prod.ts:3`); the commit is stamped into the bundle by `build:prod`. Version alone identifies a deploy only if every deploy bumps it, and F9 records one that shipped under the wrong number. The commit is exact, and it is the input to rebuilding a release to read a minified frame. Two deploys of one commit share a revision, and they are the same code. A build with no stamp (`ng serve`, `ng build`) reports the version alone; those builds have no key and send nothing.
   - Mechanism: `--define BUILD_COMMIT="'\"$(git rev-parse --short HEAD)\"'"` appended to `build:prod`. The CLI strips one layer of quotes, so the value is wrapped twice. Trialled: the production bundle holds `"043cc9c"`; a development build without the define exits 0.
   - Every read of `BUILD_COMMIT` sits behind `typeof BUILD_COMMIT !== 'undefined'`. A bare reference where nothing defines it throws at load. The development build is loaded once in the scratch browser run to prove the app starts (A-dev).
   - The commit must contain the version it reports: the handoff's deploy order is bump, commit, then build (*Deploy*).
   - Rejected: version alone (depends on discipline); a build timestamp (identifies the build but not the code).
2. **Hosts are allow-listed too.** The rules module names no host. The reporter passes the allowed hosts in: the API's host, from `environment.api.url` (`environment.prod.ts:11`), and the page's own, from `window.location.host`. In production those are `api.insightphotos.net` and `photogs.insightphotos.net`. Any other host becomes `:host`, and userinfo is dropped, so a presigned S3 URL reports no bucket, key or signature. The tests pass their own host lists.
3. **The placeholder is `:id`.** Queries and fragments are dropped whole.
4. **Known segments, 20 distinct.** From the API service: `orders`, `processing`, `request_shoot` (`order.service.ts:33`, `:39`, `:140`), `photos` (`photo.service.ts:63`), `schedules` (`schedule.service.ts:18`), `sessions`, `verify`, `check_verify` (`session.service.ts:19`, `:32`, `:38`), `users`, `self` (`user.service.ts:17`, `session.service.ts:49`), `headshots`, `upload_url` (`headshot.service.ts:16`, `:36`). From the router: `scheduler`, `schedules`, `settings`, `sessions` (`app.routes.ts:30–51`), `sign-in`, `check-verify`, `sign-in-email`, `forgot-password`, `reset-password` (`session.routes.ts:26–46`), `edit` (`settings.routes.ts:43`). Ops' secret-route prefix list is not carried over: `/sessions/reset-password/<token>` already reports as `/sessions/reset-password/:id`.
5. **Built file names:** a whole segment matching `^(main|polyfills|chunk)-[A-Z0-9]{8}\.js$`, with an optional `:line:column` after it in a stack frame.
6. **In message and stack text** the rule rewrites every absolute URL and every rooted path (a `/` that starts a token). Text that holds a token outside a URL or rooted path cannot be recognised. The one known source of such text, the router's "Cannot match any routes" error, cannot fire: every route level ends in `**` (`app.routes.ts:55`, `session.routes.ts:56`, `settings.routes.ts:48`).
7. **`npm test` runs the rules' tests** (`node --experimental-strip-types --test test/*.test.ts`). It was `ng test`, which has no target. A folder argument fails on Node 22, so the script names files. Nothing type-checks the test file; Node strips its types.
8. **Install:** `npm install --save-exact @honeybadger-io/js@6.17.4 --before=<cutoff>`, no flag, so `package.json` reads `"6.17.4"` with no caret. 6.17.4 was published 2026-11-21 and is the latest.
9. **App-written error messages (amendment 6).** `git grep -n -E "new Error\(|throwError\(" -- src` finds one site: `throwError(errorMessage)` at `core/services/insight-api.service.ts:131`, which passes the API's response body (`error.error`) or `{ server: ['Unknown error'] }`, a plain object. `git grep -n -E "throw |Promise\.reject\(|reject\(" -- src` → empty. A plain object is reported by its type only (`NonErrorThrown`, message `object`; B15), so no app-written message reaches a notice, and commit 3 fixes nothing here.

## Expected values

| Check | Expected | State |
| :-- | :-- | :-- |
| Install | `package.json` gains `"@honeybadger-io/js": "6.17.4"`, exact. 17 packages added, 0 removed: `@honeybadger-io/js` 6.17.4, `@honeybadger-io/core` 6.12.3, `json-nd`, `stacktrace-parser`, `type-fest` 0.7.1, and 12 type packages including `@types/node` 26.6.12 (transitive; P1 removed the direct one). Lock equal to the trial's, apart from the root entry's caret (the trial installed `^6.17.4`) | Trial copy, install commit |
| `npm ls --all --no-legacy-peer-deps` | exit 0, 0 invalid | Trial copy, install commit |
| `npm audit` | Package counts as P1: 19 moderate, 1 high, 0 critical | Trial copy, install commit |
| Lint | exit 0, `test/` not linted | Trial copy with a probe test |
| Global stylesheet | Identical to P1's, or every added rule listed (G14). The probe build was identical; the real sources are not yet written | Trial copy with probes; re-measured at each commit |
| Production bundle | Holds the commit `git rev-parse --short HEAD` prints | Trial copy with a probe |
| Built scripts | 20: 17 match decision 5's pattern, and `ngsw-worker.js`, `safety-worker.js`, `worker-basic.min.js` do not | P1 commit 9's build; re-run on PH's |

## Commits

1. `chore: add @honeybadger-io/js 6.17.4`. The install alone.
2. `feat: add the error report rules and their tests`. The rules module, the test file, the `test` script. Red first for each case; one deliberate break per rule group.
3. `feat: report uncaught errors to Honeybadger`. Reporter, handler, providers, the environment keys, the commit stamp.
4. `chore: add the built file name check`. `tools/check-built-file-names.ts` and its npm script, run against commit 3's build.
5. `docs: describe error reporting and the test command`. The app's `CLAUDE.md`.

The version bump is the engineer's, at deploy (*Deploy*).

## Coverage

Proof types: `spec` is a named test in `test/honeybadger-report.test.ts`.

| Row | Requirement | Proof |
| :-- | :-- | :-- |
| S1 | Ops' reporter adapted: handler, two window listeners, root providers | check: production build exits 0; the scratch browser run (A14b) shows a notice from each entry point |
| S2 | Key in `environment.prod.ts`, empty in `environment.ts` | spec: "builds no client without a key or outside production"; check: `git grep -c apiKey` names both files, and no evidence file holds the key |
| S3 | One new dependency, pinned under K8 | check: the lock equals the trial's; publish dates before the cutoff |
| S4 | Rules in one module with no runtime imports | check: `grep -n -E "^import" src/app/core/errors/honeybadger-report.ts` prints only `import type` lines |
| S5 | Tests on Node's runner, no new dependency, unseen by lint and build | check: `npm test` exits 0 with the flag in the script; lint output names no `test/` file; `package.json` gains no `type` |
| S6 | Path rule: allow-list, applied to request URL, page URL, breadcrumbs, message | spec: B1–B6, B9–B12; check: `breadcrumbsEnabled: false` in the client options (spec) |
| S7 | Revision identifies one deploy | spec: "revision joins version and commit"; check: the bundle holds the commit |
| S8 | Built-file-name check, repeatable | check: `npm run check:built-file-names` exits 0 on PH's build and exits 1 when a script is renamed in a copy; `git check-ignore` prints nothing for it |
| S9 | The client pinned exactly at 6.17.4 | check: `package.json` holds `"6.17.4"` with no range operator |
| A-lint | `ng lint` exit 0 | check |
| A-build | `npm run build:prod` exit 0 | check |
| A-ls | Strict `npm ls` exit 0 | check |
| A-css | Stylesheet identical, or added rules listed | check: `css-diff.mjs` against P1's build, at commits 2 and 3 |
| A-csp | Production sends no policy that blocks `https://api.honeybadger.io` | check: the engineer's `curl -sI` |
| A14a | Both console lines confirmed on a local production build before the handoff | check: the scratch browser run below |
| A14c | The complete stubbed payload of each notice, every field at every level, holds no field outside the reference shape | check: the field listing from the scratch run; the payload, key redacted, in the handoff |
| A-dev | The development build starts | check: the scratch run loads `ng build`'s output and the sign-in page renders with no uncaught error |
| A14 | On the live site both notices arrive, with no token or query string | engineer |
| A-list | §6's checklist before and after the deploy; rollback target `1797680429` | engineer |
| B1 | `/orders/<token>` in a request URL → `/orders/:id` | spec |
| B2 | The same in the page URL | spec |
| B3 | The same inside an `HttpErrorResponse` message | spec |
| B4 | A query string is dropped | spec |
| B5 | An unknown segment → `:id` | spec |
| B6 | A path of known segments only is unchanged | spec |
| B7 | A stack frame with a real built file name keeps file, line and column | spec |
| B8 | A token-like segment ending in `.js` that misses the pattern → `:id` | spec |
| B9 | A segment that only starts with a known prefix (`main-CBRNQP4E.js.map`, `chunk-abc.js`) → `:id` | spec |
| B10 | An unknown host → `:host`; userinfo dropped | spec |
| B11 | A fragment is dropped | spec |
| B12 | `/sessions/reset-password/<token>` → `/sessions/reset-password/:id` | spec |
| B13 | The first line of a stack, which repeats the message, is rewritten with it | spec |
| B14 | A rooted path with no scheme inside a message is rewritten | spec |
| B15 | A value that is not an Error reports its type only | spec |
| B16 | A `SyntaxError` loses its quoted excerpt | spec |
| B17 | `scrubNotice` deletes cookies, params, session, context, headers; blanks the referrer | spec |
| B18 | The once-guard answers true once per object | spec |
| B19 | Two errors that differ only by a token in a URL get the same fingerprint | spec |

9 scope rows, 10 acceptance rows, 19 boundary rows: 38.

## Confirming the console lines (A14a)

A scratch Cypress spec, outside every tree, run with ops' Cypress binary against PH's production build served on port 4400. It evaluates each line through the DevTools protocol's `Runtime.evaluate`, which is what the console prompt uses, and stubs the request to `api.honeybadger.io`, so nothing is sent from the container and the payload can be read. It runs on the sign-in page, so it needs no credentials. It also records what the two forms expected to miss do (a bare `throw`, and `Promise.reject()`), since zone.js 0.15.1's rejection path (`fesm2015/zone.js:2261–2284`, `:2321–2334`) differs from what ops' notes describe for 0.16.3.

The same run loads the development build once (A-dev).

**The whole payload (A14c).** The run saves the complete request body of each stubbed notice and lists every field at every level. The reference shape is ops' record of 6.17.4's notice: the payload builder read in ops' slice 0 plan (`docs/plans/dependency-upgrade-slice-0.md:150–160`, `honeybadger.js:2003–2038`) and the fields its production fault showed (`docs/architecture/dependency-upgrade-codebase-notes.md:532`). Ops recorded fields, not a complete payload, so before the run the plan's evidence writes the reference as a field tree read from 6.17.4's `honeybadger.js`. A field in the payload that the reference does not have is an exception stop. The handoff shows each payload with the key redacted.

The handoff gives the two lines and, for each, what the engineer should see: the console text, the notice's class and message, and the fields to inspect.

## Deploy

The handoff's Mac block, in this order, so that the stamped commit contains the version it reports:
1. Bump the version in `package.json` and both environment files.
2. Commit the bump.
3. `git status --porcelain` prints nothing.
4. `npm ci`, then `npm run build:prod`.
5. The built `main-*.js` holds `git rev-parse --short HEAD`; a miss stops the deploy.
6. Deploy as the service doc's steps 3–6.

## After the deploy

A14, then §6's checklist. Rollback target: `1797680429`.

## Risks

- The commit stamp's quoting is trialled on Linux only. The Mac block in the handoff greps the built bundle for the commit before the deploy; a miss stops the deploy.
- A route or endpoint added later without its allow-list entry reports as `:id`. That loses detail and leaks nothing.
- `@types/node` returns transitively. `tsconfig.app.json` sets `types: []`, so the app build does not load it; lint and the build passed with it present.

## Changes at approval (2026-12-19)

The engineer approved the plan with seven amendments, all folded in above: `tools/` in place of the ignored `scripts/`; the exact 6.17.4 pin; the whole-payload check (A14c); the `typeof` guard and a load of the development build (A-dev); B19 for fingerprints; the read of app-written error messages (decision 9); the deploy order (*Deploy*). Both gate decisions are approved, with the hosts passed into the rules rather than written in them.

## Unverified

- That Cypress's Electron accepts `Runtime.evaluate` through `Cypress.automation`. If it does not, the engineer pastes the two lines on the local build and reads the Network tab.
- `node --experimental-strip-types --test` on the Mac's Node 22.12.0.
- Production's response headers, until the engineer sends them.
- The stylesheet with the real sources.
