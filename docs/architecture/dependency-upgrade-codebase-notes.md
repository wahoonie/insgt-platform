# Dependency upgrade — codebase notes

The `file:line` map and the recorded numbers for `docs/architecture/dependency-upgrade.md`. Each slice verifies the entries it depends on, updates what it moved, and names itself on what it adds. Line numbers are at the commit named in each section.

---

## Baselines slice 1 reproduces (slice 0, insgt-ops `3422d9a8`, 2026-12-02)

| Check | Command | Recorded |
| :-- | :-- | :-- |
| Lint | `npm run lint` | exit 0, **0 findings** ("All files pass linting"). It examines **941 `.ts` and 242 `.html`**, every file under `src`. Counted with `DEBUG=eslint:cli-engine npx ng lint` (the `Lint <file>` lines); `ng lint --format json` cannot count, because `@angular-eslint/builder` 19.8.1 drops clean files before formatting (`lint.impl.js:85–99`) |
| Lint can fail | one planted `@angular-eslint/no-input-rename` and one planted `@angular-eslint/template/no-negated-async`, on an rsync copy | exit 1, both named |
| Unit | `npm run test` | 44 files, **654 tests**, exit 0 |
| Production build | `npm run build:prod` | exit 0; **initial total 2.69 MB raw**, 581.9 kB transfer, against `maximumError` 5 MB (`angular.json:80`); **10 warnings**: the three budget warnings of §2.2 and seven `is not ESM` warnings, the seventh being `@honeybadger-io/js/dist/browser/honeybadger` (recorded, not allow-listed) |
| Cypress | `xvfb-run -a npm run test:e2e` against `bin/dev api ops` | exit 0, **67 specs, 496 tests**, all passing, 20 min 36 s |
| K2 | `npm ls`; `npm ci` on an rsync copy | both exit 0; the lock is byte-identical after `npm ci` |
| K3 | `ls dist` | `index.html`, `ngsw.json`, `ngsw-worker.js`, `manifest.webmanifest` at the root; no `dist/browser/`; `dist/index.html` has no inline `<script>` (three `src=` scripts) |

2.69 MB replaces 2.63 MB as the number K3 reports against.

## The lockfile (slice 0)

- `npm ci` refused the lock at `9e98c73e` (`EUSAGE`, not in sync): 38 entries missing and `brace-expansion@5.0.4` too old. The repair, `npm install --no-audit --no-fund --before=2026-11-24T00:00:00Z`, added the seven `@typescript-eslint/*@8.74.0` packages and their dependencies, `vitest/node_modules/esbuild@0.28.2` with 26 platform packages, raised `brace-expansion` to 5.1.0 and set the root version to 9.69.0. `package.json` was not touched. Commit `60bd2db0`.
- `@honeybadger-io/js` 6.17.4 (published 2026-11-21), installed with the same fixed cutoff: nine entries added, eight existing ones lose `"dev": true`. Commit `4360ee66`.
- K8 works with `--before`: `npm install @honeybadger-io/js@6.17.4 --before=2026-11-20` exits 1 with `ETARGET` and changes nothing. With no version named, `--before` quietly resolves to the newest release older than the cutoff.
- **The lock was pruned again on 2026-12-03, outside any slice.** At 15:40 UTC an npm command in insgt-ops left `package-lock.json` with 722 deletions. They undid `60bd2db0`: the `@typescript-eslint/*` entries, `vitest/node_modules/esbuild` with its platform packages, `@esbuild/openharmony-arm64` and `@isaacs/nonrecursive-glob-match`. The root version line moved to 9.70.0. `node_modules` lost `@typescript-eslint/utils`, so `ng lint` could not load its plugin. Restored on 2026-12-05 with `git checkout -- package-lock.json && npm ci --no-audit --no-fund`: `npm ci` exit 0, the lock byte-identical to `a0aee685`, `npm ls` exit 0 with nothing `invalid` or `missing`, `npm run lint` exit 0 ("All files pass linting"), and the tree clean afterwards. The pruned lock was saved to that session's scratchpad (`/tmp/claude-1000/s/229147657967/scratchpad/lock-restore/package-lock.pruned-2026-12-03.json`), which a container rebuild clears, so the entries it removed are listed below. The cause was container setup, not npm acting on its own (the last two sub-bullets).
  - *What the prune removed.* The `packages` keys of the saved lock were compared with those of `git show a0aee685:package-lock.json` on 2026-12-05 (a Python `json` set difference). The prune removed 38 entries, added none, and changed none except the root `""` entry's `version` (9.69.0 → 9.70.0). All 38 are `dev`; the 27 esbuild entries are also `optional`.
  - `node_modules/@typescript-eslint/`, 8.74.0: `project-service`, `scope-manager`, `tsconfig-utils`, `types`, `typescript-estree`, `utils`, `visitor-keys`; nested under them, `typescript-estree/node_modules/minimatch` 11.0.9, `typescript-estree/node_modules/semver` 7.8.6 and `visitor-keys/node_modules/eslint-visitor-keys` 5.0.1. That is 10 entries.
  - `node_modules/vitest/node_modules/esbuild` 0.28.2 and 25 platform packages under `node_modules/vitest/node_modules/@esbuild/`, all 0.28.2: `aix-ppc64`, `android-arm`, `android-arm64`, `android-x64`, `darwin-arm64`, `darwin-x64`, `freebsd-arm64`, `freebsd-x64`, `linux-arm`, `linux-arm64`, `linux-ia32`, `linux-loong64`, `linux-mips64el`, `linux-ppc64`, `linux-riscv64`, `linux-s390x`, `linux-x64`, `netbsd-arm64`, `netbsd-x64`, `openbsd-arm64`, `openbsd-x64`, `sunos-x64`, `win32-arm64`, `win32-ia32`, `win32-x64`. That is 26 entries.
  - `node_modules/@esbuild/openharmony-arm64` 0.28.2 and `node_modules/@isaacs/nonrecursive-glob-match` 1.1.0. That is 2 entries.
  - *Why: the engineer's test, 2026-12-05.* The test ran on an rsync copy of `a0aee685` (Node 22.23.5, npm 10.9.9).
    - `npm ci` then a plain `npm install` removes no entry; it rewrites only the root version line.
    - `npm ci` then `npm install --legacy-peer-deps` removes exactly these 38.
    - `legacy-peer-deps` is not set in npm's config, in the container or on the Mac.
    - The flag came from `.devcontainer/setup.sh`, which ran `npm install --legacy-peer-deps` in every Node app under `apps/insgt-*` and every `functions/insgt-*`, from `postCreateCommand` (`devcontainer.json:6`). Each container create or rebuild rewrote those locks without their peer-only entries and left insgt-ops' `node_modules` 13 packages short.
    - **npm does not prune this lock on its own.** The `git status --short package-lock.json` check after every npm command stays (design K2).
  - *Fixed* by platform commit `7a7928d` (2026-12-05, on `main` through `92c3a60`). Both loops (`setup.sh:42`, `:50`) now run `npm ci`. When `npm ci` refuses a lock, they fall back to `npm install --legacy-peer-deps --no-save`, which writes no lock. Today `npm ci` refuses the committed locks of insgt-app and insgt-photographers; repairing those two is out of scope. A container created before `7a7928d` may still hold the short `node_modules`, so a session starts with `npm ci`.
  - *Inference, not tested:* the 38 entries missing from the lock at `9e98c73e` (the first bullet of this section) are likely the same set, with the same cause.
- The package must be imported as `@honeybadger-io/js/dist/browser/honeybadger`. Its default typings pull in `@types/aws-lambda`, which imports `node:stream`, and `@types/node@12` (Trap 8) has no such module: `TS2307`.

## Error reporting (slice 0)

| Where | What |
| :-- | :-- |
| `src/app/app.module.ts:64` | `...errorReportingProviders` — the one line that installs the handler and both listeners (import at `:29`) |
| `src/app/core/errors/honeybadger-error-handler.ts:13–63` | ARCHITECTURE NOTES: production only, why `factory()`, why `super.handleError` last, what may never be sent |
| `src/app/core/errors/honeybadger-error-handler.ts:65–77` | `HoneybadgerErrorHandler`: report in `try/catch`, then `super.handleError(error)` |
| `src/app/core/errors/honeybadger-error-handler.ts:80` | `errorReportingProviders`: the `ErrorHandler` provider and the initializer that calls `listen()` |
| `src/app/core/errors/error-reporter.ts:24–67` | `ErrorReporter`: the client, the once-guard, `listen()` (`:43–51`) |
| `src/app/core/errors/error-reporter.ts:69–85` | `createClient()`: `Honeybadger.factory(options)` and `beforeNotify(scrubNotice)`; `null` in a build that does not report |
| `src/app/core/errors/honeybadger-report.ts:13` | `MAX_NOTICES_PER_PAGE_LOAD = 25` |
| `src/app/core/errors/honeybadger-report.ts:20` | `SECRET_ROUTE_PREFIXES` — `/sessions/reset-password`, the only route param that is a secret (`reset-password.module.ts:15`, `:resetToken`). A new secret-bearing route is added in the same commit as the route |
| `src/app/core/errors/honeybadger-report.ts:80` | `honeybadgerOptions`: key, `environment: 'production'`, `revision` (= `package.json` version), no breadcrumbs, `maxErrors`, a silent logger |
| `src/app/core/errors/honeybadger-report.ts:97` | `noticeFor`: the allow-list (`name`, `message`, `fingerprint`, `stack`) |
| `src/app/core/errors/honeybadger-report.ts:122` | `fingerprintFor`: `<class>: <message>`, hashed build-file names replaced |
| `src/app/core/errors/honeybadger-report.ts:131` | `scrubNotice`: deletes `cookies`, `params`, `session`, `context`, `headers`; blanks the referrer; strips both query strings |
| `src/app/core/errors/honeybadger-report.spec.ts` | B1–B9, B21, B22, B24, B26, B27, B29 |
| `src/environments/environment.prod.ts:61` / `environment.ts:67` | `honeybadger.apiKey`: the project's browser key / `''` |
| `docs/ops-reference.md:88` (insgt-ops) | the environment key |

Facts the code rests on, at the installed versions:

- **zone.js 0.15.1 hands `ErrorHandler` the original rejected value, not its `Uncaught (in promise)` wrapper.** It reads `__zone_symbol__DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` with `!== false` (`zone.js:2305`), so `throwOriginal` is set (`:2477–2481`) and the drain throws the original (`:2324–2329`). Nothing in `src/` or Angular sets the flag. If it is ever set to `false`, the wrapper — whose message holds the JSON of the rejected value — would be sent; the rehearsal's in-zone rejection case goes red if it is.
- **The `unhandledrejection` listener covers native promises only.** A zone-aware rejection inside Angular's zone goes to `ErrorHandler`. Outside it, zone.js logs `console.error(<value>)` and calls no `window` listener (`zone.js:2263–2285`, `:2320–2346`; why the dispatch fails is unverified), so it is not reported. The rehearsal pins this as a `FLAGGED DEFECT` case.
- **Angular 19.2.19 runs app initializers and the root bootstrap inside `_callAndReportToErrorHandler`** (`core.mjs:35895–35927`, the function at `:35945–35962`). A failure while the bundle's modules load, or before the module injector can yield an `ErrorHandler`, is reported nowhere.
- **A notice never carries the referrer.** Honeybadger 6.17.4 adds `document.referrer` after every `beforeNotify` handler (`dist/browser/honeybadger.js:3362`) and merges `notice.cgiData` over it (`:3376`); `scrubNotice` sets `HTTP_REFERER` to `undefined`. Added after review round 1.
- **The library's logger is silent.** It defaults to `console` (`:1276`) and logs a refused request with `warn` (`:2124`) and a failed one with `error` (`:2136`). Added after review round 1.
- **A `SyntaxError` loses its quoted excerpt.** V8's `JSON.parse` quotes part of its input (`Unexpected token 'o', "token=abc123" is not valid JSON`), usually a response body, without escaping it, so everything from the first double quote to the last is replaced. Added after review round 1, widened in round 2.
- **No rule strips query strings from stack-frame URLs (the engineer, 2026-12-02).** This app's secrets are in the fragment, which no frame URL carries; the stack already passes through `redactSecretRoutes`; and a frame names the document URL only for inline or injected script, of which `dist/index.html` has none. Under Cypress the injected runner script does produce such frames, which is why the rehearsal's whole-notice check skips frames that ran in the document. K3 checks for inline script from v4 on, because slice 2 changes the builder that writes `index.html`.
- **Not redacted:** a crafted URL with matrix parameters (`/#/sessions;x=1/reset-password/…`) or a percent-encoded segment name. The app and the API never produce one, and such a URL carries its author's own token (review round 1, disagreed).
- **At most 25 notices per page load.** After 25 a tab sends nothing more until it reloads.
- **The listeners live as long as the page.** No teardown, like `AppUpdateService`'s streams; the app never bootstraps twice.
- **The key is compiled into a shared initial chunk, not `main`** (`chunk-RU74TIZN.js` at `3422d9a8`; the name changes with every build, and `index.html` does not name it — `main` imports it). Find it with `grep -l 'hbp_' dist/*.js`.
- **Angular 20 ships `provideBrowserGlobalErrorListeners()`,** which registers the same two listeners and calls `preventDefault()`. The 20 hop decides whether it replaces these.

## The K7 rehearsal (slice 0)

`node scripts/rehearse-update.mjs` builds HEAD (build A) and a copy whose `src/index.html` has one extra `<meta name="insgt-ops-rehearsal" content="second">` (build B), then runs `cypress/rehearsal/service-worker-update.cy.ts` through `cypress.rehearsal.config.ts`. `node scripts/rehearse-update.mjs error-report` (8 cases, all passing at `3422d9a8`) builds a copy whose `AppComponent` raises the error named by `?rehearsal=` and runs `cypress/rehearsal/error-report.cy.ts`. Builds go to `$TMPDIR/insgt-ops-rehearsal` unless `--work` names another directory outside the repo; `--patch <json>` applies `{ file, old, new }` edits to the copies (how a deliberate break is rehearsed); `--alias b=a` serves A where a spec asks for B. The tree must be clean in everything that can reach a build: all of it but `cypress/`, `scripts/`, `docs/` and Markdown. `--work` is refused if it resolves, through symlinks, to the repository or anywhere in it. Neither spec is in `npm run test:e2e`.

Results at `3422d9a8` (session, in the container; the same at `f0011856`):

- **Reload case:** worker in control on A, files swapped, one reload. Within 34 s the log gained `{"outcome":"reloading","trigger":"navigation","fromHash":"f1ca013a…","toHash":"145a148c…"}`, build B's marker was present, and nothing called `console.error`.
- **Open-tab case:** the same swap with no reload and no navigation. At the app's own 5-minute check (302 s) the log gained `trigger: "idle"`, with the same hashes.
- **Red:** with the swap left out, neither entry appears (60 s and 420 s).

How the Angular service worker 19.2.19 treats an open tab, which the open-tab case depends on:

- **Only tabs in the worker's client map are sent `VERSION_READY`** (`ngsw-worker.js:1837–1855`, `notifyClientsAboutVersionReady`; `VERSION_DETECTED` likewise, `:1823–1836`).
- **A tab is mapped by its first request through the worker, and a navigation counts** (`assignVersion`, `:1581–1624`, called from `handleFetch` at `:1490`).
- **An unmapped tab is a first visit in a browser profile:** the page loads everything before the worker takes control (registration waits up to 30 s), and a page that then sends no request is never mapped. The rehearsal reproduces this on every run, because each run uses a fresh origin; the open-tab case therefore sends one `fetch('/manifest.webmanifest')` first, standing in for the API traffic of a signed-in page.
- **A first-seen tab is mapped to the worker's latest version at that moment** (`:1621`). A first-visit tab whose first request comes after the worker has the new build is mapped to it without a notice, and keeps running the old code until it reloads.

What the rehearsal needs from Cypress, each learned from a failed run:

- `modifyObstructiveCode: false`. Otherwise Cypress rewrites JavaScript responses and the worker's hash check fails.
- A fresh origin per test, keyed by the test's title (`cypress.rehearsal.config.ts`, `openOrigin`). With no `baseUrl`, a first visit to a new origin makes Cypress re-run the test at that origin; a new port on every run loops until the renderer crashes.
- Waiting for `/ngsw/state` to show `Driver state: NORMAL` and an empty task queue before the swap. "Controlling the page" comes while the worker is still caching A; swapping then fails A's install half-way and leaves the worker believing the tab already runs B. **The spec parses the worker's debug text: if a later Angular changes that format, it fails with "the worker never settled on build A", not silently.**
- Chromium sends a POST again when its connection is reset before any response, so a dropped request reaches the proxy twice with the same body.

## The four smoke surfaces (slice 0)

| Surface | Spec | Template handles |
| :-- | :-- | :-- |
| Material dialog | existing `cypress/e2e/listings/listing-suppression.cy.ts:105–136` | — |
| Date picker | existing `cypress/e2e/scheduler/scheduler-release-date.cy.ts:88–106` | — |
| Schedules (`/#/schedules`) | `cypress/e2e/schedules/schedule-dashboard.cy.ts` (B13–B15) | `schedule-dashboard.page.html:1,4,33,43,79` (`schedule-dashboard`, `-grid`, `-photographer`, `-month`, `-event`) |
| Upload | `cypress/e2e/orders/order-photo-upload.cy.ts` (B16–B17), the live `app-photo-s3-upload` | `photo-s3-upload.component.html:16` (`photo-upload-input`) |

Each was broken on purpose and went red: the week view's `[events]` binding, `ng2FileSelect`, the suppression dialog, `[matDatepicker]`.

## Found, not fixed (slice 0)

- **The schedules screen stays loading after a failed request.** `ReadCollectionError` goes through `readResource` (`schedule.reducers.ts:64–67`), which sets a loading flag to `true` (`reducer.service.ts:34`). B15 asserts only that the page stays up and shows no schedule. Found by review round 1.
- **`OrderPhotoNewComponent` is declared and rendered nowhere** (`order-edit.module.ts:24,105`; no template uses `app-order-photo-new`). The live order-photo upload is `app-photo-s3-upload`.

## The baseline window (slice 0)

Starts at the first production hour the handler is live, and only once post-deploy check 3 has shown exactly one notice. The engineer records here the deploy's `release=<epoch>` line and that hour. The error classes seen from then until slice 1 deploys are the Angular 19 baseline (D15).

- **Deploy:** `release=1796233756` — 2026-12-02 17:49:16 UTC — `sha=a0aee685` on `main`: the slice's `3422d9a8` plus `chore: bump version`, which changes only `package.json`, to 9.70.0. Notices therefore carry `revision: 9.70.0`. The lock's root `version` still reads 9.69.0; `npm ci` accepts it (exit 0), and the next npm command in insgt-ops rewrites that one line.
- **The window starts:** 2026-12-02, the 17:00 UTC hour (12:00 EST), from 17:49:16 UTC.
- **Post-deploy checks:**
  - 1 — `ngsw.json` is `no-cache`;
  - 2 — production's `index.html` names this build's `main`, and the key is in the served chunk (`1`, `1`);
  - 3 — exactly one notice at 17:52 UTC: Honeybadger fault **135960390**, class `Error`, message `insgt-ops deploy check 2026-12-0X`, URL `https://ops.insightphotos.net/#/scheduler` with no query string, environment `production`, client 6.17.4, one `polyfills-BUUDEW7V.js` frame. On its Environment tab: CGI data holds `HTTP_USER_AGENT` only (no `HTTP_REFERER`, no `HTTP_COOKIE`); `revision` 9.70.0, `environment_name` production, `project_root` `https://ops.insightphotos.net`, `time` 17:52:43 GMT. Params, session, context and breadcrumbs were not looked at on the fault; the production rehearsal (B11) showed them empty;
  - 4 — passed: the update log's last entries are `reloading` with trigger `navigation` at 17:51:04 UTC, 108 s after go-live, from `1bee50e2…` to `1f9d33d7…`, equal to `/ngsw/state`'s latest manifest hash `1f9d33d74ba6ddb2554ee536ff215116415eeff7`; then, 4 ms later, `deferred` with reason `already-reloading` — a second navigation event while the reload was under way (`decideReload`, `app-update.helper.ts`), which the service already did before this slice;
  - 5 — waits for the first notice raised by app code: its frames should be minified `chunk-….js`.
- **Fault 135960390 is the deliberate deploy check, not a baseline error class.** Resolve or tag it, and leave it out of the D15 comparison.
- **Soak confirmed (D15), the engineer, 2026-12-05, just after 00:14 UTC** (Friday evening Eastern; two working days, Thursday and Friday, after a Wednesday deploy): no staff report; release `1796233756` still live, no rollback; no Honeybadger fault since 17:49 UTC on 2026-12-02 except 135960390. Post-deploy check 5 is still waiting: no notice raised by app code has arrived.
- **What fault 135960390 exercised (design OD17, 2026-12-05).** The engineer ran `setTimeout(() => { throw new Error('insgt-ops deploy check …') })` in DevTools (slice 0 plan, post-deploy check 3).
  - Code typed in the console runs outside Angular's zone, so the throw escaped as an uncaught error.
  - The path: the `window` `error` event, then `ErrorReporter.listen()`'s `error` listener (`src/app/core/errors/error-reporter.ts:48`), `reportErrorEvent` (`:53–57`), `noticeForErrorEvent` (`honeybadger-report.ts:113`) and `client.notify`, with `scrubNotice` (`honeybadger-report.ts:131`) as the `beforeNotify`.
  - What it did not touch: `HoneybadgerErrorHandler` (`honeybadger-error-handler.ts:65–77`), `report()` and `noticeFor` (`honeybadger-report.ts:97`), and the `unhandledrejection` listener (`error-reporter.ts:49`). No production notice has gone through those yet. The `error-report` rehearsal covers them on a local production build (*The K7 rehearsal*).
  - The notice's single `polyfills-BUUDEW7V.js` frame fits zone.js, which `src/polyfills.ts:48` imports and which invokes patched `setTimeout` callbacks. That is an inference: why the console's own frame is absent was not checked.
  - Line numbers are at `a0aee685`.
- **The window's faults so far: none.** At slice 1's start the Angular 19 baseline is still empty. The engineer checked on 2026-12-07 with no filter and found no fault in the window except the deploy check 135960390, which is resolved. The window stays open until slice 1 deploys. *Design v7:* what counts as an error class, and what a new one does, is D15 item 3 (OD17, answered 2026-12-05). This list is updated at each slice's start and handoff.
- **The Honeybadger plan (OD17 (e)), the engineer, 2026-12-07.**
  - The account is on the Team plan: 50,000 errors a month across all projects. 180 were reported in the past month, and 0% of December's quota is used.
  - The subscription page does not show retention; Team is listed at 90 days. So a fault from the window's first day, 2026-12-02, may leave Honeybadger in early March 2027.
  - This list therefore stays the durable record of the baseline.
