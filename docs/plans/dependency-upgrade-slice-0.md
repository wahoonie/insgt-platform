# Dependency upgrade — slice 0: trustworthy checks before any version moves

**Repo:** `insgt-ops`. Platform repo for this plan, the review record and the write-back only.
**Contract:** `docs/architecture/dependency-upgrade.md` v3 — §1.2, §2, §4 D15, D16, D19, D20, §6.0 K1–K3 and K6–K8, §6.1 row 0, §6.3, §7.1 OD2, OD10, OD12. Prompt: `docs/plans/dependency-upgrade-slice-0-prompt.md`.
**Skill:** `slice-implementation`. Also `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.
**Status:** Plan written 2026-12-01 and revised the same day from the engineer's answers to its eight questions, and again on 2026-12-02 from the two plan-gate replies (both under *Answered*, below). Approved at the plan gate on 2026-12-02 at sha256 `17d2db2f…39124`; after approval only this status line and pre-deploy check 0's answer were edited, as the approval asked. insgt-ops branch `chore/dependency-upgrade-slice-0`, cut from `main` `9e98c73e`. The platform repo is on `docs/dependency-upgrade-slice-0`, cut from `docs/crmls-mapping-defects` at `acfcd8b` (the engineer's choice of base), holding `17e1933` (the D20 `CLAUDE.md` correction) and `3188abc` (the design document and both prompts), then this plan.
**Survey date:** 2026-12-01, against insgt-ops `main` `9e98c73e` (working tree clean before and after the survey) and the platform repo as found: on `docs/crmls-mapping-defects` at `acfcd8b`, with `CLAUDE.md` modified and the design document and both slice prompts untracked.
**Slice character:** *Additive* (the skill's gate table, row 3). The slice adds an error handler, one dependency, a script and specs; nothing existing reads any of them, and it touches none of the first row's foundations (no shared scope or predicate, no calculator, no lifecycle or billing rule, no payments, no serializer or enum). Gates: after plan, after verification — as the prompt selects. No plan review (edge slice with a reviewed-in-part design document behind it; the document's own adversarial pass is still outstanding, its status line says so).

Facts carry their source. ASSUMPTION, ESTIMATE and UNVERIFIED are labelled. Evidence files are under `/tmp/slice-dependency-upgrade-slice-0/evidence/` (named `E/` below); trial work ran on an rsync copy in the session scratchpad and never in the repo.

## Scope (the prompt's five items)

1. §6.3 lockfile repair; lint runs; its exit status and finding count recorded.
2. D16 part 2: Honeybadger's browser package in a commit of its own, then an `ErrorHandler` in the root module that reports and keeps the default console output; production builds only.
3. K7: the rehearsal script and one run of it.
4. D16 part 4: Cypress coverage for one Material dialog, one date picker, the schedules screen, one upload, green on Angular 19.
5. `dependency-upgrade-codebase-notes.md` with the baselines slice 1 reproduces.

## Out of scope — do not touch

The prompt's seven items. Found in the survey and left alone: the dead `RefreshDialog` (`src/app/shared/refresh/refresh.dialog.ts:23`, declared at `shared.module.ts:54,166`, opened nowhere); `DEPLOY.md`'s "older `browser` builder" sentence (§2.4 item 1, slice 1's); `src/tslint.json`; `cypress/README.md`'s outdated command list.

---

## Phase 0 — survey

### Prerequisites

| Prerequisite | Result | Source |
| :-- | :-- | :-- |
| `main` at `9e98c73e` or a descendant | `main` = `9e98c73e42d3c63aa11823934de4423bf1153c0b`, clean | `git rev-parse main`; `git status --porcelain` empty |
| Unit 625 passed | 43 files, 625 passed, exit 0 | `E/baseline-unit.log`, `E/baseline-exits.txt` |
| `build:prod` exit 0 | exit 0; initial total 2.63 MB raw, 565.51 kB transfer; 9 warnings as §2.2 | `E/baseline-build.log:45,67–106` |
| Lint fails with `Cannot find module '@typescript-eslint/utils'` | exit 1, that message | `E/baseline-lint.log` |
| Cypress exit 0, 64 specs, 489 tests | exit 0; 64 specs, 489 tests, 489 passing, 18 min 26 s | `E/baseline-cypress.log`, `E/baseline-cypress-exit.txt` |
| Platform `CLAUDE.md` no longer says insgt-ops is not being upgraded | The sentence is gone from the working tree (`grep -n -F "not being upgraded" CLAUDE.md` → no output). At the survey the correction was uncommitted; it is now `17e1933`, a commit of its own as D20 asks, whose diff is that one sentence (`git diff --numstat` → `1 1 CLAUDE.md`). | `git show --stat 17e1933` |

The servers for the Cypress baseline (`bin/dev api ops`) were started by this session, in the container; nothing was listening on 4300 or 3000 before.

### Fresh facts the plan rests on

**The committed lock is further out of sync than §2.1 says.** §2.1: "the lock holds no `node_modules/@typescript-eslint/utils` entry". True, and not the whole of it: `npm ci` on an rsync copy of `main` exits 1 with `EUSAGE` — "package.json and package-lock.json … are in sync" — and names 38 missing entries and one invalid one (`E/trial-npm-ci-unrepaired.log`): seven `@typescript-eslint/*@8.74.0` packages, `minimatch`, `semver`, `eslint-visitor-keys`, `@isaacs/nonrecursive-glob-match`, `esbuild@0.28.2` with its 26 platform packages, and "lock file's brace-expansion@5.0.4 does not satisfy brace-expansion@5.1.2". The lock's root `version` is also `9.68.1` against `package.json`'s `9.69.0`. So K2's `npm ci` cannot pass at the baseline at all; the repair is what makes it pass.

**Nothing replaces `ErrorHandler` or catches errors globally.** `grep -rn -E "ErrorHandler|window\.onerror|unhandledrejection|addEventListener[(]'error'" src --include=*.ts` returns no line for any of those four patterns. The only catch at the root is `src/main.ts:11–12`, `bootstrapModule(AppModule).catch(err => console.error(err))`.

**How zone.js delivers an unhandled rejection.** Installed: zone.js 0.15.1 (`node_modules/zone.js/fesm2015/zone.js`), `@angular/core` 19.2.19 (`fesm2022/core.mjs`). zone.js builds a wrapper `Error('Uncaught (in promise): …')` and sets `rejection`, `promise`, `zone` and `task` on it (`zone.js:2466–2487`), but it reads its wrapping flag with `!== false` (`:2305`), so with the flag unset `throwOriginal` is set (`:2477–2481`) and the drain throws the original value, not the wrapper (`:2324–2329`). Nothing in `src/` and nothing in Angular's core or platform-browser bundles sets `__zone_symbol__DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION`. Angular's zone handler returns `false` (`core.mjs:6603–6607`), so `runGuarded` does not rethrow (`zone.js:119–134`). Two probes on a bare page with the same package's `zone.umd.js`, each 1 passing (`E/trial-zone-rejection-probe.log`, `E/trial-native-rejection-probe.log`):
- *Zone-aware promise, inside a zone whose handler returns `false`:* an `Error` arrives as itself, with no own `rejection` or `promise`; a plain object arrives as itself; `undefined` arrives as `undefined`. No wrapper reaches the handler.
- *Zone-aware promise, outside such a zone:* zone.js calls `console.error(<value>)` (`:2309–2319`) and **no `window` `unhandledrejection` listener is called**, whether registered through zone.js's patch or natively. `UNVERIFIED` why; the session's reading is that the synthetic event is built from `e.promise` and `e.rejection` on the raw value (`:2263–2285`) and its constructor throws inside the empty `catch` at `:2339–2346`. The behaviour is the fact.
- *Native promise (`window.__zone_symbol__Promise`), in either zone:* a listener registered by the ordinary `addEventListener` is called once, and `reason` is the rejected value (an `Error` as itself, a string as a string).

**Route params.** `grep -rn -o -E "path: *['\"\`][^'\"\`]*:[^'\"\`]*['\"\`]" src/app` finds 11 parameterised routes among 107 `path:` lines (`E/survey-route-params.txt`); no route uses a matcher. Distinct names, each classified:

| Name | Routes | Kind |
| :-- | :-- | :-- |
| `accountId` | `teams/:accountId/edit`, `accounts/:accountId/edit` | id |
| `orderId` | `orders/:orderId/edit`, `orders/:orderId/invoice` | id |
| `organizationId`, `orderTypeId`, `listingId`, `marketingEventId`, `notificationId`, `serviceId` | one `…/edit` route each | id |
| `resetToken` | `sessions/reset-password/:resetToken` (`reset-password.module.ts:15`) | **secret** |

The reset page also reads a second token from the fragment query, `?token=` (`reset-password.page.ts:79–82`). Its API request does not carry either token in its path: the page dispatches `ResetPassword` with `id: 'self'` and the form values (`:55–58`), and `UserService.updatePassword` sends `PUT <api>/users/self/update_password` with both tokens in the body (`user.service.ts:110–114`, `api.service.ts:98–110`). So gap 4's `<status> <path>` rule cannot send a reset token.

**Query params.** `grep -rn -E "queryParams|queryParamMap" src/app` → 40 lines (`E/survey-query-params.txt`). Routes that read or set them: the processing, listing, order and photo dashboards, `listings/new`, the account list, the user list, the account user list, the scheduler calendar, the `teams/:accountId/edit` redirect (`userId`), `/photos?orderId=…`, and `sessions/reset-password`. All are list filters or ids except reset-password's `token`.

**Bootstrap failures.** Angular 19.2.19 runs the app initializers and the root-component bootstrap inside `_callAndReportToErrorHandler` (`core.mjs:35895–35927`; the function at `:35945–35962`), so those failures reach the handler and then the `main.ts:11–12` catch. A failure before the module injector can yield an `ErrorHandler`, or while the bundle's modules load, is reported nowhere (Risks).

**No Content-Security-Policy.** `src/index.html` has no CSP `<meta>`; the engineer checked the production response header on 2026-12-02 and there is none.

**The service worker.** Registered at `src/app/app.module.ts:59`, `ServiceWorkerModule.register('ngsw-worker.js', { enabled: environment.production })`, with no registration strategy, so Angular's default applies (when stable, or after 30 s; `app-update.service.ts:143–147` says two zone timers already force the 30 s path). Production builds only (`angular.json:87`, `"serviceWorker": "ngsw-config.json"` under `configurations.production`).

**There is no refresh dialog.** The document and the code disagree; both quoted, neither resolved silently:
- §6.0 K7: "Expected: the refresh dialog appears, accepting it loads the slice's build, and the console shows no error." The prompt's Acceptance 6 repeats it.
- `DEPLOY.md`, Rollback: "since v9.55.0 … Silent deferred updates replaced the refresh dialog, so a client already running the bad build keeps it until its next update check … and then reloads only at a safe moment: the next navigation, a return to the tab after 10 seconds hidden, or 60 seconds idle". `AppUpdateService` (`src/app/core/services/app-update.service.ts`) holds `VERSION_READY` pending and reloads from `maybeReload()`; every reload is written to `localStorage['insgt-ops.app-update.log']` (`:40–41`, `record()` `:389–409`). `grep -rn -F "RefreshDialog" src cypress` finds the class and its module declaration and no `open(` call.
Gap 7 pins what the rehearsal asserts instead; the engineer accepted the change on 2026-12-01 and K7 is reworded at v4.

**Honeybadger in `insgt-api`** (OD10's `UNVERIFIED`): confirmed — `apps/insgt-api/Gemfile:15` `gem 'honeybadger', '~> 6.10'`, `config/honeybadger.yml` (production only, no key in git, Insights off, log breadcrumbs off). No plan under `docs/plans/` is *for* adding it; the rules are `docs/architecture/rails-upgrade.md` §4.1, and its two lessons carry over: state "production only" explicitly, and breadcrumbs copy application data into notices.

**How the build gets configuration.** `npm run build:prod` is `ng build --configuration production --base-href /` (`package.json:17`); `deploy:prod` runs it and then `scripts/deploy.sh` (`:18`). No environment variable reaches the build; the only build-time switch is the `fileReplacements` entry `environment.ts` → `environment.prod.ts` (`angular.json:66–71`). Public keys already live there: `stripePublishableKey` (`environment.prod.ts:58`), `google.mapKey` (`:65`).

**The app version** is importable: `src/app/app.component.ts:14`, `import { version } from '../../package.json'`.

**Existing Cypress coverage of the four surfaces** (gap 8):

| Surface | Covered today? | Where |
| :-- | :-- | :-- |
| A Material dialog | **Yes** | `cypress/e2e/listings/listing-suppression.cy.ts:105–136` opens `ConfirmationDialog`, clicks "Yes", asserts the container is gone; also `photo-scene-types-list.cy.ts:16,44,60` |
| A date picker | **Yes** | `cypress/e2e/scheduler/scheduler-release-date.cy.ts:88–106` opens the toggle, picks a day in `mat-calendar`, asserts it closes; also `processing/daily-tasks-date-bar.cy.ts:47`, `orders/order-release-date.cy.ts:83–85` |
| The schedules screen (`/#/schedules`, `ScheduleDashboardPage`, angular-calendar week view) | **No** | the three `**/schedules*` hits (`scheduler-*.cy.ts:87,114,106`) are stubs inside scheduler specs; no spec visits the route |
| An upload | **No** | `grep -rn -i -E "selectFile|input\[type=.?file|\.attachFile|DataTransfer" cypress/e2e` → no output |

### What the survey changes

1. Scope 4 becomes **two new specs, not four**: the prompt's gap 8 says "a surface already covered is reported, not duplicated". Acceptance 7's deliberate break is still shown for all four surfaces — against the existing spec for the two already covered.
2. Acceptance 6 cannot show "the refresh dialog"; it shows the silent reload and its log entry.
3. The repair commit's lock diff is larger than "the missing peer": 38 entries added, one transitive version raised, the lock's root version corrected. No direct dependency moves and `package.json` is untouched.
4. Honeybadger's package cannot be imported by its bare name in this repo (gap 2).
5. Honeybadger's own Angular snippet is not what the plan builds (gap 5); the reasons are evidence from its source.

---

## Phase 1 — plan

### Gaps pinned

**1. What the lockfile repair adds; no direct `devDependency`.**
Rule: in the repo, `npm install --no-audit --no-fund --before=2026-11-24T00:00:00Z` with no package named, and nothing else. The cutoff is fixed, not computed at install time (the engineer's instruction, 2026-12-01), so the repo's result is the trial's. Trial on the copy with `--before=2026-11-24`, which npm read as that same midnight (the container's zone is UTC) (`E/trial-repair-before.lockdiff.txt`, `E/trial-repair-dates.txt`):

| Entry | Version | Published | Why it is there |
| :-- | :-- | :-- | :-- |
| `@typescript-eslint/{utils,types,scope-manager,typescript-estree,visitor-keys,project-service,tsconfig-utils}` | 8.74.0 (added) | 2026-11-23 17:06–17:07Z | the peer `@angular-eslint/utils@19.8.1` declares (`package-lock.json:598–610`) and its own dependencies |
| `typescript-estree/node_modules/minimatch` | 11.0.9 (added) | 2026-11-16 | dependency of `typescript-estree` |
| `@isaacs/nonrecursive-glob-match` | 1.1.0 (added) | 2026-11-05 | dependency of that `minimatch` |
| `brace-expansion` | 5.0.4 → **5.1.0** | 2026-11-23 15:56Z | that `minimatch` requires `^5.0.12` (lock entry's `dependencies`); the only changed version in the diff, and a transitive one |
| `typescript-estree/node_modules/semver` | 7.8.6 (added) | 2026-11-02 | dependency of `typescript-estree` |
| `visitor-keys/node_modules/eslint-visitor-keys` | 5.0.1 (added) | 2026-02-20 | dependency of `visitor-keys` |
| `vitest/node_modules/esbuild` and 26 `@esbuild/*` platform packages | 0.28.2 (added) | 2026-08-08 | `npm ci` names it missing from the committed lock; ASSUMPTION: an optional peer of vitest's own `vite@8.2.1`, which the top-level `esbuild@0.25.4` (held for `vite@6.4.3`) does not satisfy. Not lint-related — a second defect of the same lock, and `npm ci` (Acceptance 2) cannot pass without it |
| lock root `version` | 9.68.1 → 9.69.0 | — | the lock was not rewritten at the last version bump |

Added 38, removed 0, version changed 1, `package.json` byte-identical to `HEAD`. On that lock, on the copy: `npm ci` exit 0 and the lock unchanged by it; `npm ls` exit 0, 0 lines matching `invalid|missing|UNMET`; `npm run lint` **exit 0, "All files pass linting"** — 0 findings (`E/trial-npm-ci-repaired.log`, `E/trial-npm-ls-repaired.log`, `E/trial-lint-repaired.log`). That is the expected lint baseline; the recorded one is the repo run.
Rejected: a direct `devDependency` on `@typescript-eslint/utils` (npm adds the peer by itself, so a `package.json` line would only add a second place to keep in step); a regenerated lock (Out of scope 4); the plain `npm install` without `--before`, which picks `minimatch@11.0.10` and `brace-expansion@5.1.2`, both published 2026-11-30 — one day old (`E/trial-repair-plain.lockdiff.txt`).
Check in the repo: the lock diff equals the trial's, entry for entry (`node lockdiff.js`); any other added, removed or changed entry is a STOP. Accepted by the engineer as the repair commit on 2026-12-01, the `esbuild` entries included.

**2. Honeybadger's package.**
`@honeybadger-io/js` **6.17.4**, the registry's `latest`, published 2026-11-21 10:18Z (ten days before the survey). Spec in `package.json`: `^6.17.4`, the repo's range style for everything but NgRx and `angularx-qrcode`. Peers: `fastify >=4`, `fastify-plugin >=4`, both `optional` in `peerDependenciesMeta`; neither is installed. Dependencies: `@honeybadger-io/core ^6.12.3`, `@types/express ^5.0.3`, `@types/aws-lambda ^8.10.89`.
Lock entries added by `npm install @honeybadger-io/js@6.17.4 --before=2026-11-24T00:00:00Z` on the repaired copy (the same fixed cutoff as the repair) — nine, none changed (`E/trial-honeybadger.lockdiff.txt`, `E/trial-honeybadger-dates.txt`):

| Entry | Published |
| :-- | :-- |
| `@honeybadger-io/js@6.17.4` | 2026-11-21 |
| `@honeybadger-io/core@6.12.3` | 2026-11-21 |
| `@honeybadger-io/js/node_modules/@types/express@5.0.6` | 2025-12-01 |
| `…/@types/express-serve-static-core@5.1.3` | 2026-07-31 |
| `…/@types/serve-static@2.2.0` | 2025-10-27 |
| `@types/aws-lambda@8.10.164` | 2026-09-29 |
| `json-nd@1.0.0` | 2023-06-15 |
| `stacktrace-parser@0.1.11` | 2025-02-18 |
| `stacktrace-parser/node_modules/type-fest@0.7.1` | 2019-08-03 |

Eight existing entries keep their version and lose `"dev": true` (`@types/node`, `@types/qs`, `@types/body-parser`, `@types/connect`, `@types/http-errors`, `@types/range-parser`, `@types/send`, and the root), because a production dependency now reaches them. `@types/node` stays 12.20.55; the `overrides` block is not touched.
**The import path is `@honeybadger-io/js/dist/browser/honeybadger`, not the bare package name.** The package's `types` field points at typings shared with its server build, which import `@types/aws-lambda`, whose `handler.d.ts:1` imports `node:stream`; `@types/node@12` (Trap 8) has no such module and the build fails: `TS2307: Cannot find module 'node:stream'` (first trial build). The browser entry's own typings import only `@honeybadger-io/core`; with it the build passes (`E/trial-build-honeybadger.log`). The package has no `exports` map, so the deep path resolves. Rejected: `skipLibCheck` (a repo-wide compiler change), a newer `@types/node` (a version change, and Trap 8).
Bundle, from a production build of the copy with a throwaway handler: initial total **2.63 MB → 2.69 MB** raw (`main` 112,975 → 173,015 bytes), 565.51 → 581.08 kB transfer. `maximumError` is `5mb` (`angular.json:80`): 2.31 MB of headroom. The warning budget (2 MB) was already exceeded by 627.64 kB and is now exceeded by 687.69 kB; the budget is not raised. **One new build warning**: "Module '@honeybadger-io/js/dist/browser/honeybadger' … is not ESM", a seventh CommonJS warning, ten in all. Pinned, and confirmed by the engineer: recorded in the notes as part of the new baseline, not silenced through `allowedCommonJsDependencies` — hiding a warning to keep a count is trap 4's neighbour.

**3. The API key; which builds report.**
Rule: `environment.prod.ts` gains `honeybadger: { apiKey: '<the project key>' }`; `environment.ts` gains `honeybadger: { apiKey: '' }`. Checked against `DEPLOY.md` and `package.json`: the deploy is `npm run build:prod && ./scripts/deploy.sh` with no variable passed in, so the environment file is the only place a build-time value can come from without touching the deploy scripts (Out of scope 5). Rejected: an `--define` or env-injection step (changes the build command `DEPLOY.md` names); fetching the key at runtime (a request before the first error can be reported).
The key: supplied by the engineer in chat on 2026-12-01, first as a screenshot of the project's setup page and then as text (`hbp_20gx…Q2Hi`, 40 characters), with the statement that it may be committed in `environment.prod.ts`. Commit 3 takes it from that message; this plan does not repeat it. The session created no account, project or key.
Public by design: Honeybadger's own Angular instructions (the same screenshot) put the key in client-side source, and the browser guide does the same (docs.honeybadger.io/lib/javascript/integration/browser/). The pages read carry no sentence that says "public" — `UNVERIFIED` as wording. Consequences, stated so they are chosen: the key is committed to git like the Stripe publishable key beside it, and anyone who reads the bundle can post notices to the project.
Which builds report: a build whose `environment.production` is true **and** whose key is non-empty. That is `build:prod` and nothing else — and it includes a production build served on `localhost`, which is what Acceptance 4 asks to see. `ng serve`, `ng build` and every Cypress run against the dev server construct no Honeybadger client at all.

**4. What a report carries.**
Carried: the error's class, message and stack; the page URL with both of its query strings removed — the one before the `#` and the one inside the fragment, which is where hash routing puts the router's query params (`new URL('https://ops…/#/x?token=abc').search` is `''`) — and with the remainder of any secret-bearing route dropped (otherwise the hash route stays: `/#/orders/123`). The first version of this plan said no route carries a token; that was wrong. Its grep matched only param names beginning with `token`, `key`, `code` or `jwt` and missed `:resetToken`; the survey now lists every param name (*Route params*); `revision` = the app version; `environment: 'production'`; a `fingerprint` built from the class and the message (gap 6); the user agent (the library adds it, `dist/browser/honeybadger.js:3355–3363`). **Not the referrer** — changed after review round 1: the library reads `document.referrer` after every `beforeNotify` handler (`:3362`), and another site's URL, query included, is not this app's to send; `scrubNotice` sets `cgiData.HTTP_REFERER` to `undefined`, which the library's merge (`:3376`) lets win.
Not carried, each for a reason read in the 6.17.4 source:
- **Cookies.** The library sends `HTTP_COOKIE` only from `notice.cookies` (`:3365–3373`), which nothing here sets; the JWT lives in a cookie (`environment.jwt.tokenKey`), so the scrub below also deletes the field.
- **Breadcrumbs — all four kinds off.** Console breadcrumbs copy console arguments; click breadcrumbs copy the clicked element's text, up to 300 characters (`:2283–2288`); network breadcrumbs copy request URLs, which here include presigned S3 URLs. `rails-upgrade.md` §4.1 turned log breadcrumbs off in the API for the same reason.
- **Params, session, context, user identity.** Never set; deleted by the scrub.
- **Anything that is not an `Error`.** `ApiService` rethrows `error.error` — the API's response body (`insgt-ops/CLAUDE.md` Trap 3) — so an unhandled failure reaches `ErrorHandler` as a plain object. Rule: an `Error` is reported by its `name`, `message` and `stack` and nothing else it carries; an `HttpErrorResponse` is reported as class `HttpErrorResponse` with message `<status> <URL path without query>`; any other value is reported as class `NonErrorThrown` with a message naming only its type (`object`, `string`, …). `null` gives message `null` and `undefined` gives `undefined` (`typeof null` is `'object'`, so `null` is named explicitly). No field of a thrown object and no thrown string is ever sent.
- **Anything else an `Error` carries.** Honeybadger's `makeNotice` copies every enumerable property of a thrown `Error` onto the notice (`honeybadger.js:715–732`, `merge` at `:259–268`), and the payload sends `details`, `tags`, `component`, `action`, `cgi_data` and up to three causes' class and message (`:2003–2038`, `getCauses` at `:371–386`). Rule: **`noticeFor` never returns the thrown value.** It returns a new plain object with exactly `name`, `message`, `fingerprint`, and `stack` when the value has one. `cause` is not carried. The red step confirms that a plain object still yields `error.class`, `error.message` and a backtrace (`Client.prototype.makeNotice`, `:1843–1886`).
- **A secret in a route path.** One function, `redactSecretRoutes`, holds a list of route prefixes whose remainder is dropped; the list starts with `/sessions/reset-password`, the only secret-bearing route the survey found. It runs on the notice `url` after the query strip, and on the message and the stack before the fingerprint is built; in free text the remainder runs to the next whitespace or quote. `https://ops…/#/sessions/reset-password/abc123` and `https://ops…/#/sessions/reset-password?token=abc123` both become `https://ops…/#/sessions/reset-password`. A route that carries a secret in its path is added to the list in the same commit as the route (ARCHITECTURE NOTES).
- **More than 25 notices from one page load.** `maxErrors` defaults to `null` (`:3275`; the check at `:3444–3446`, used at `:3299`), and an error thrown by a template repeats on every change-detection pass as a new object, which the once-guard does not stop. Rule: `honeybadgerOptions` sets `maxErrors: 25`. After 25 notices a tab reports nothing more until it reloads.
Two layers enforce it: `noticeFor(value)` builds the allow-listed object that is passed to `notify`, and a `beforeNotify` scrub (`scrubNotice`) deletes `cookies`, `params`, `session`, `context`, `headers`, strips both query strings from `url` and applies `redactSecretRoutes` to it, so a later library default cannot add one back unseen.
Residual, accepted and recorded: an `Error`'s own message is sent as written, apart from the route redaction and one rule added after review round 1. ASSUMPTION: no code here puts a token, a request body or a form value into an `Error` message; Angular's messages do not. The review found the exception: V8's `JSON.parse` `SyntaxError` quotes an excerpt of its input (`Unexpected token 'o', "token=abc123" is not valid JSON`), usually a response body. Rule: in a `SyntaxError`'s message and stack, everything from the first double quote to the last becomes `"…"` — the excerpt is not escaped and can hold quotes and line breaks of its own (round 2) (B29). The library's own logger is silent, so a refused or failed request adds no console line (B9, B12).

**5. The handler; how it keeps the console output.**
`HoneybadgerErrorHandler extends ErrorHandler` and ends `handleError` with `super.handleError(error)` — the default handler's own `console.error('ERROR', error)`, not a copy of it. The report is attempted first, inside `try/catch`, so a failure to report can neither replace nor precede-and-lose the console line (§6.3: "reported and then logged as it is today"). No dialog, toast or redirect.
The client is `Honeybadger.factory(options)`, **not** `Honeybadger.configure(options)`. Honeybadger's snippet (the engineer's screenshot; the same code is on docs.honeybadger.io/lib/javascript/integration/angular/) does two things this slice may not:
- `class HoneybadgerErrorHandler implements ErrorHandler { handleError(error) { Honeybadger.notify(error.originalError || error); } }` drops Angular's console output — Acceptance 4 and trap 2.
- `Honeybadger.configure` loads six plugins on the shared client (`:3462–3469`): `window.onerror`, `unhandledrejection`, a wrapper around every timer, a wrapper around `addEventListener` on 29 targets, breadcrumbs, console events. That patches globals app-wide in a slice whose rule is that nothing staff see changes, and a timer error would be reported twice — once by the wrapper (`__wrap`, `:3384–3420`), once by `ErrorHandler` (reasoned from the source, not run).
`factory()` returns a client with no plugins (`:3326–3331`; `__plugins` defaults to `[]`), so nothing global is patched by the library.
**Errors outside Angular's zone** (`runOutsideAngular` code, such as `AppUpdateService`'s timers) reach neither `ErrorHandler` nor a plugin-free client. The engineer's decision of 2026-12-01: keep `factory()`, and add **two plain listeners — `window` `error` and `unhandledrejection` — registered outside Angular's zone** (`NgZone.runOutsideAngular`, so a listener call never triggers change detection), reporting through the same `noticeFor` / `scrubNotice` path. No timer wrapping, no `addEventListener` wrapping, no breadcrumbs. The listeners only report: they call no `preventDefault`, so the browser's own console line for an uncaught error is what it is today, and they add no `console` call of their own. They are registered with the ordinary `addEventListener`, which is how the native-promise probe registered its listener. `event.error` (or `event.reason`) is what goes to `noticeFor`, so a thrown string is still never sent. When `event.error` is `null` or `undefined` — a cross-origin `Script error.`, the ResizeObserver loop text — the listener reports class `ErrorEvent` with message `event.message`, which the browser writes, not the app.
**What the `unhandledrejection` listener covers: native promises only** (survey, *How zone.js delivers*). A zone-aware rejection inside Angular's zone goes to `ErrorHandler` as the original value; outside it, zone.js logs it with `console.error(<value>)` and it is **not reported**. Not chosen: setting the wrapping flag to `false`, which changes what `ErrorHandler` and the console receive app-wide; hooking zone.js's handler symbol, which is an internal. No unwrap code is written: no wrapper can reach the handler as the app is configured. If `__zone_symbol__DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` is ever set to `false`, the wrapper's message — which holds the JSON of the rejected value — would be sent as written; B19 is the tripwire for that.
**Exactly one notice per error.** An error Angular hands to `ErrorHandler` is not rethrown, and zone.js dispatches no `unhandledrejection` for a rejection it has routed there (fact, the probes). The rule does not rest on that: one `ErrorReporter` holds a `WeakSet` of the values it has reported, and both entry points go through its `reportOnce(value)`. The guard answers `true` for any value that is not an object without touching the `WeakSet` — `WeakSet.prototype.add` throws `TypeError` for a string, a number, `undefined` and `null`, which covers `reject()` with no argument and thrown strings. B11, B18–B21 and B25 prove the count, in and out of the zone.
Files: `src/app/core/errors/honeybadger-report.ts` (pure: `honeybadgerOptions`, `noticeFor`, `noticeForErrorEvent`, `scrubNotice`, `redactSecretRoutes`, `fingerprintFor`, `createOnceGuard`), `src/app/core/errors/error-reporter.ts` (`ErrorReporter`: the client, `reportOnce`, and `listen()` for the two listeners), `src/app/core/errors/honeybadger-error-handler.ts` (the class, with an ARCHITECTURE NOTES block: production only, why `factory`, why `super` last, why two listeners and no wrapping, what the rejection listener does and does not cover and the flag that would change it, the 25-notice cap per page load, the secret-route list and its same-commit rule, what may never be sent), and **one line in `AppModule`**: `...errorReportingProviders`, next to `AppAuthProviders` (`app.module.ts:62`). That constant holds `{ provide: ErrorHandler, useClass: HoneybadgerErrorHandler }` and the `provideAppInitializer` that calls `listen()`, so removing the one line removes the handler and both listeners together — which is what Acceptance 4's break needs. In a build that does not report, `listen()` registers nothing.

**6. Stack traces without a source-map upload: not readable. Reported, not added.**
Production builds set `"sourceMap": false` (`angular.json:73`) and `DEPLOY.md` forbids `.map` files on the public bucket. Honeybadger translates a trace only from a map it can download or one uploaded to `api.honeybadger.io/v1/source_maps` and matched by `revision` (docs.honeybadger.io/lib/javascript/errors/using-source-maps/). So frames will read `chunk-XXXXXXXX.js:1:<column>`. Readable without it: the error class, the message, the route, the revision, the user agent — enough to tell one error class from another, which is what D15 compares. An upload needs hidden source maps in the build and a step in `scripts/deploy.sh`: outside this slice (Out of scope 5). The engineer's decision of 2026-12-01: leave source maps; no follow-up is opened.
**Grouping, which that decision makes matter.** Honeybadger's default grouping uses, in its words, "The file name, method name, and line number of the error's location", "The class name of the error" and "The component/controller name" (docs.honeybadger.io/lib/javascript/errors/customizing-error-grouping/, read 2026-12-01). Here the location is a hashed chunk name and a minified position, and both change with every build — so by default the same error would open a new group after each deploy, and the Angular 19 baseline could not be compared with what slice 1 produces (D15). Rule: every notice carries `fingerprint = fingerprintFor(class, message)`, the string `<class>: <message>`; the same page says "Errors which have the same `fingerprint` will be grouped, while Honeybadger's default fingerprint will be ignored." It is set in `noticeFor`'s result, so both entry points get it. Known cost: two errors of one class whose messages differ only by an id form two groups; accepted, since the alternative — class alone — would put every `TypeError` in one.
**No build-specific text in the fingerprint.** A failed lazy import reads `Failed to fetch dynamically imported module: https://ops…/chunk-<HASH>.js`, and the hash changes with every build. `fingerprintFor` replaces hashed build-file names in the message with `<name>-*.<ext>`. The pattern is taken from `dist/`: `chunk-`, `main-`, `polyfills-` and `scripts-` followed by eight characters of `[A-Z0-9]` and `.js`, and `styles-` the same with `.css` (169 chunks and one each of the others in the trial build). The fingerprint is built from the message after `redactSecretRoutes`.

**7. K7.**
- *Where and when the worker registers:* `app.module.ts:59`, production builds only, default strategy.
- *Does it register for a production build on `localhost`:* **yes** — fact. A probe served `dist/` from a Node static server on `http://localhost:4310` and `:4311` and Cypress's browser reported `navigator.serviceWorker.controller` non-null on four of four runs, on ports 4310–4312 (`E/trial-sw-probe.log`, `E/trial-sw-probe-reload.log`).
- *What it asserts:* not a dialog (see the survey). (a) the worker controls the page on build A; (b) after the served files are replaced by build B and the page is reloaded once, `localStorage['insgt-ops.app-update.log']` gains a `reloading` entry with `trigger: 'navigation'` and `fromHash ≠ toHash`; (c) the document then carries `<meta name="insgt-ops-rehearsal" content="second">`, which only build B's `index.html` has; (d) `console.error` was never called. That is the reload case; the open-tab case is below.
- *What triggers the update check — tested at the engineer's request:* **a full page reload after the swap does.** Probe 4 (`E/trial-sw-probe-reload.log`, 1 passing, 52 s): swap, `cy.reload()`, and within 20 s — with no further action — the page was running build B's `main`, the log held `{"outcome":"reloading","trigger":"navigation","fromHash":"2203…","toHash":"6e5d…"}`, and the worker's own `/ngsw/state` report listed "Latest manifest hash: 6e5d…" with a client on each version. The reload is a navigation request, which is when the worker fetches `ngsw.json`; the app's first `NavigationEnd` then finds the update pending and reloads. Probes 2 and 3 (a hash-route change alone, about 2.5 minutes each, empty log) ran for less than the 5-minute check, so they showed nothing either way.
- *The open-tab case (the engineer's decision B):* build A controls the page, the served files are swapped to build B, and there is **no reload and no navigation**. The app checks every 5 minutes (`UPDATE_CHECK_INTERVAL_MS`, `app-update.helper.ts:54`; the timer starts at `init()`, `app-update.service.ts:231–243`) and reloads from that check when nobody has interacted for 60 seconds (`IDLE_RELOAD_MS`, `:71`); Cypress does not interact, so the two overlap and the wait is the interval plus a margin: about 6 minutes. Expected: a `reloading` entry with `trigger: 'idle'`, `fromHash ≠ toHash`, build B's `<meta>`, and no `console.error`. Red first: the same case without the swap. Bounds: if the wait exceeds 10 minutes, or the case cannot go green on the Angular 19 baseline without editing the app, STOP and report it as a defect found. This is how staff tabs meet a deploy, and what the case shows goes in the notes.
- *The two builds:* A is `npm run build:prod` at `HEAD`. B is the same commit built on a temporary rsync copy whose `src/index.html` has the one added `<meta>` line — one file differs, and the repo's tree is never edited. The page is `/#/sessions/sign-in`, reachable without signing in.
- *Where the script lives:* `scripts/rehearse-update.mjs` (Node, no new dependency: `node:http`, `node:child_process`), beside `deploy.sh` and `rollback.sh`, which are not edited. It builds A and B, serves them from one port, and drives the browser with the Cypress binary already installed, through `cypress.rehearsal.config.ts` and specs under `cypress/rehearsal/` — outside `cypress/e2e/`, so `npm run test:e2e` and its counts do not include them. No new test tooling. A production build calls production hosts, so the rehearsal config blocks `api.insightphotos.net`, the Google Analytics hosts and `api.honeybadger.io` at Cypress's proxy (`blockHosts`) and never signs in.
- *Who runs it:* the session, in the container. The engineer can run the same command on the host.
- *Two things the script must do, both learned from the probes:* set `modifyObstructiveCode: false` (probe 1 logged `installation-failed … Hash mismatch (cacheBustedFetchFromNetwork)`, because Cypress rewrites JavaScript responses by default and the worker checks every file's hash); and serve each run from a port not used before, or clear the origin's registrations and caches first, because the worker remembers a version whose install failed.

**8. The four surfaces.**
- *Dialog — covered, not duplicated:* `listing-suppression.cy.ts:105–136` (the confirmation dialog opens, "Yes" is clicked, the container is gone).
- *Date picker — covered, not duplicated:* `scheduler-release-date.cy.ts:88–106`.
- *Schedules — new:* `cypress/e2e/schedules/schedule-dashboard.cy.ts`, every API call stubbed. Asserts: the week view renders for the first photographer of the stubbed list; a stubbed schedule shows its `scheduleTypeName` in the grid; the header shows the month of the stubbed week (B13); with no schedules the grid still renders and no event does (B14); with `GET **/schedules*` answering 500 the page stays up and shows no event (B15).
- *Upload — new:* `cypress/e2e/orders/order-photo-upload.cy.ts`, the order photo upload (`src/app/orders/photos/order-photo-new.component.html:5`, `PhotoUploaderService`). Chosen over the Uppy floor-plan upload because it runs on `ng2-file-upload`, which moves at every Angular hop (D3), while Uppy moves once, in slice 9. Asserts: `selectFile` of a fixture image makes the app ask the API for an upload URL, POST the file to the stubbed S3 endpoint and create the photo record (B16); with the S3 POST answering 500 no photo record is created and the page stays up (B17). The exact request list is read from `photo-uploader.service.ts:153–217` in the red step.
- `data-cy` attributes are added to the two templates where the new specs need a handle; no other template change.
- Two new specs instead of four: accepted by the engineer on 2026-12-01.

**9. K8 enforcement.**
Fact: `npm install @honeybadger-io/js@6.17.4 --before=2026-11-20 --package-lock-only` exits 1 with `ETARGET … No matching version found for @honeybadger-io/js@6.17.4 with a date before 11/20/2026` and leaves `package.json` and the lock untouched (`E/trial-before-refusal.log`). With no version named, `--before` silently resolves to the newest release older than the cutoff (gap 1). So both installs in this slice run with the fixed `--before=2026-11-24T00:00:00Z` (the engineer's instruction; seven days before the survey date, and the cutoff the trials used), and the dated tables above are the evidence either way. Every entry in them is older than that cutoff, so each is at least seven days old on any install date from 2026-12-01 on. `ng update` with `npm_config_before` is not tested here — this slice runs no `ng update`; slice 1's plan tests it.

### Decisions beyond the gaps

- **Branches.** insgt-ops: `chore/dependency-upgrade-slice-0`, cut from `main` `9e98c73e`. Platform repo: `docs/dependency-upgrade-slice-0`, already cut — from `docs/crmls-mapping-defects` at `acfcd8b`, not from `main`. The first version of this plan proposed `main`; `main` is 22 commits behind that branch and lacks the `slice-implementation` revision this slice runs under (`acfcd8b`) and the Rails 8.1 lines of `CLAUDE.md`, so the engineer chose the current HEAD as the base on 2026-12-01. The branch therefore carries those 22 commits until `docs/crmls-mapping-defects` is merged.
- **After every npm command**: `git status --short package-lock.json` (K2; this repo's npm has pruned the lock on its own before). An unexplained diff is restored from a copy taken before the command, never by regenerating.
- **Acceptance 4 uses a captured request, not a real notice.** The production-build check stubs `POST https://api.honeybadger.io/v1/notices/js` with a 201 and asserts on the captured request. The session sends nothing to the engineer's project; its first real notice is production's (Acceptance 9).
- **The deliberate errors for Acceptance 4** are built into a temporary copy, never the tree. `AppComponent.ngOnInit` in the copy reads `?rehearsal=` from the page URL and raises one of six: `in-zone` (a `setTimeout` that throws, inside Angular's zone → `ErrorHandler`), `out-of-zone` (the same inside `runOutsideAngular` → `window` `error`), `in-zone-rejection` (a rejected promise nobody handles, inside the zone → `ErrorHandler`), `out-of-zone-native-rejection` (`window.__zone_symbol__Promise.reject(new Error(…))` inside `runOutsideAngular` → `unhandledrejection`), `out-of-zone-rejection` (a zone-aware rejection outside the zone → logged by zone.js, reported nowhere) and `flood` (30 distinct in-zone errors). One build serves all six. Every rehearsal URL carries a query before the `#` and one inside the fragment (`/?rehearsal=in-zone#/sessions/sign-in?probe=fragment`), which doubles as the proof that both are stripped. The provider-removal break is the same copy with the `...errorReportingProviders` line deleted.
- **The dev-build check** needs errors without editing the app. In the zone: the spec takes the root component from Angular's dev-mode `ng.getComponent`, replaces one of its click handlers with a function that throws, and clicks; Angular's listener wrapper hands the error to `ErrorHandler`. Outside it: the spec calls `win.setTimeout(() => { throw … })` itself, which runs in the root zone. B10's break cannot be the production flag alone: the dev key is empty, so forcing the flag still gives `null` (B2). The break sets a dummy key — not the project's — forces the flag, and keeps the intercept on `api.honeybadger.io`, so the request is captured and nothing reaches the project.
- **What the notes file must say**, beside the baselines of Scope 5: the zone.js delivery facts and the flag that would change them; that the `unhandledrejection` listener covers native promises only; the 25-notice cap per page load; the bootstrap-failure limit; what the open-tab K7 case showed; and one line for the 20 hop — Angular 20 ships `provideBrowserGlobalErrorListeners()`, which registers the same two listeners and calls `preventDefault()`, and the 20 hop decides whether it replaces these.
- **`docs/ops-reference.md`** (insgt-ops) gets the new environment key in commit 3, where its table of environment keys lives.
- **Unit tests cover the pure functions only** (`angular-unit-testing`: mappers and formatters; no TestBed). The handler class and the provider are proven in Cypress.

### Approach, one unit of work per commit

**1. `build: restore the lint toolchain in the lockfile`** — copy the lock aside; the install of gap 1; `lockdiff` against the trial; `npm ls`; `npm run lint` captured with its exit status; `npm run test`; `npm run build:prod`. Red first: lint's baseline failure is the red (`E/baseline-lint.log`). No spec of its own — a check row. **A lint check that can fail:** lint could not load at the baseline, so "exit 0, 0 findings" does not yet show that it examines files. Unit 1 records how many TypeScript files and how many templates lint examined, counted from `npx ng lint --format json` by the extension of each result's `filePath` (`UNVERIFIED` that the builder's JSON output lists templates as `.html` results; if it does not, the count comes from ESLint's `--debug` file list and the notes say so). On the scratch copy — never in the repo tree — it plants one TypeScript violation (`@angular-eslint/no-input-rename`, `.eslintrc.json:38`) and one template violation (`@angular-eslint/template/no-negated-async`, `:65`) and shows exit 1 naming both. If lint examines no TypeScript files or no templates, or misses a planted violation, STOP and report. `git diff --stat` must name `package-lock.json` only.

**2. `build: add honeybadger`** — `npm install @honeybadger-io/js@6.17.4 --before=2026-11-24T00:00:00Z`; `lockdiff` against the trial's nine entries; `npm ls`; `git diff --stat` names `package.json` and `package-lock.json` only; `npm run build:prod` (nothing imports it yet, so the bundle is unchanged: 2.63 MB).

**3. `feat: report uncaught errors to honeybadger`** — Vitest spec first (`honeybadger-report.spec.ts`, red: the module does not exist), then the pure functions; then the Cypress spec `cypress/e2e/app/error-reporting.cy.ts` (red: `console.error` is called but the handler class is not the one in the injector — the spec's first assertion is on the console output, its second on zero requests; the red that matters is the deliberate break below), then `ErrorReporter`, the handler, the `errorReportingProviders` line, the two environment keys. Deliberate breaks: one per row of the spec plan, among them `noticeFor` returning the instance → B3 red; `scrubNotice` stripping `search` only → B7 red; the secret-route list emptied → B26 and B27 red; a dummy key and the production gate forced on in the dev build → B10 red (a captured request to `api.honeybadger.io`). Once the key is in `environment.prod.ts`: `grep -l 'hbp_' dist/*.js` names the built file that holds it — esbuild moves modules shared with lazy chunks out of `main` — and post-deploy check 2 is written for that file. Lint, `ng build`, full Vitest, the `app/` Cypress folder.

**4. `test: rehearse the service worker update locally`** — `scripts/rehearse-update.mjs`, `cypress.rehearsal.config.ts`, `cypress/rehearsal/service-worker-update.cy.ts`. Red first: the spec run with the swap step left out (build A served throughout) fails assertion (b); green is the four assertions of gap 7 with the swap and the one reload, as probe 4 showed. That same omission is the deliberate break. Then the open-tab case (B28), red first the same way, each run on a port not used before. One recorded run of both cases, A → B.

**5. `test: prove the production error report on a local build`** — `cypress/rehearsal/error-report.cy.ts`, run by the same script with the copy of *Decisions*. Run first, before anything else in this unit: the `out-of-zone-native-rejection` case against the production build. Expected: the listener is called once and `reason` is the `Error` (the bare-page probe showed it; the Angular build has not). If it is not, STOP and report — a listener that catches nothing is not shipped. Then the spec asserts B11, B12, B18–B20, B23 and B25. Deliberate breaks: the `...errorReportingProviders` line removed in the copy → zero requests in B11 and B19 → red; the `window` `error` listener alone removed → B18 red while B11 stays green, which shows the two entry points are proven separately; the `unhandledrejection` listener removed → B20 red; `maxErrors` removed → B23 red.

**6. `test: cover the schedules and upload surfaces`** — the two specs of gap 8, each written and run red first (the `data-cy` handles do not exist yet), then the handles. Deliberate breaks, one per surface: schedules — the week view's `[events]` binding removed → B13 red; upload — `ng2FileSelect` removed from the input → B16 red; dialog (existing spec) — the `ConfirmationDialog` open call in the suppression flow replaced by an immediate `true` → `listing-suppression.cy.ts` red; date picker (existing spec) — `[matDatepicker]` unbound on the release-date input → `scheduler-release-date.cy.ts` red. Every break is gated on `npx ng build` exiting 0, because the dev server keeps serving the last good bundle when a break does not compile.

Then, once: the full K1 run on the final HEAD; the post-deploy checks that can run before a deploy; `predeploy-review-angular` over `9e98c73e..HEAD` (two rounds at most, Codex on an rsync copy); the write-back.

### Spec plan — boundary cases by name

`src/app/core/errors/honeybadger-report.spec.ts` (Vitest, new):

| # | Case | Expected | Deliberate break |
| :-- | :-- | :-- | :-- |
| B1 | reporting is off when the build is not a production build | `honeybadgerOptions({ production: false, key })` → `null` | return options regardless → red |
| B2 | reporting is off when a production build has no key | `honeybadgerOptions({ production: true, key: '' })` → `null` | drop the key check → red |
| B3 | an `Error` is rebuilt from an allow-list, never passed through | for an `Error` with own `details`, `tags`, `component`, `action`, `cgiData`, `context`, `params` and a `cause`, `noticeFor` returns a new plain object whose keys are exactly `name`, `message`, `fingerprint` and `stack` | return the instance → red |
| B4 | a thrown plain object — the `ApiService` response-body case — is reported by type only, and so are `null` and `undefined` | class `NonErrorThrown`, message `object`; no key or value of the object appears in the result. `noticeFor(null)` → message `null`; `noticeFor(undefined)` → message `undefined` | return the object → red |
| B5 | an `HttpErrorResponse` is reported by status and path | class `HttpErrorResponse`, message `500 /s/orders/1`; the query string `?token=abc` is absent | keep the full URL → red |
| B6 | a thrown string is not sent | class `NonErrorThrown`, message `string` | pass the string through → red |
| B7 | the scrub strips the query before the `#` and the query inside the fragment, and keeps the hash route | `https://ops…/?a=1#/orders/123` → `https://ops…/#/orders/123`; `https://ops…/#/orders?status=open` → `https://ops…/#/orders`; `https://ops…/?a=1#/orders/123?b=2` → `https://ops…/#/orders/123` | strip `search` only → red |
| B8 | the scrub removes `cookies`, `params`, `session`, `context`, `headers`, and blanks the referrer | each `undefined` after `scrubNotice`; `cgiData` has `HTTP_REFERER: undefined` (added after review round 1) | keep `cookies` → red; the referrer line removed → red |
| B9 | the options carry the version, the environment name, no breadcrumbs, the cap and a silent logger | `revision` = `package.json` version, `environment: 'production'`, `breadcrumbsEnabled: false`, `maxErrors: 25`; every `logger` method writes nothing to the console (added after review round 1) | `breadcrumbsEnabled: true` → red; the logger option removed → red |
| B21 | a value offered twice is reported once, and a value that is not an object never breaks the guard | the once-guard (`createOnceGuard`, the `WeakSet` behind `reportOnce`) answers `true` for an error's first offer and `false` for the same object's second; two distinct errors with equal messages are both `true`; a string, `undefined` and `null`, each offered twice, answer `true` both times and nothing throws | guard always `true` → red; the non-object check removed → `TypeError` → red |
| B29 | a `JSON.parse` `SyntaxError` does not carry its input (added after review round 1) | `noticeFor` of the error `JSON.parse('token=abc123')` throws: class `SyntaxError`, message `Unexpected token 'o', "…" is not valid JSON`, `abc123` nowhere in the result; the same for `token="abc123"` and for input with line breaks (added in review round 2) | the excerpt rule removed → red; the excerpt bounded by the nearest quotes → the round-2 cases red |
| B22 | the fingerprint is the class and the message, survives a rebuild, and holds no build-specific text | `fingerprintFor` gives `TypeError: x is undefined` for two errors whose stacks name different chunk files and positions; `Failed to fetch dynamically imported module: https://ops…/chunk-AAAAAAAA.js` and the same message with `chunk-BBBBBBBB.js` give equal fingerprints | add the first stack line → the two differ → red; the hashed-name replacement removed → red |
| B24 | an `ErrorEvent` with no error object is reported by the browser's own message | `noticeForErrorEvent({ error: null, message: 'Script error.' })` → class `ErrorEvent`, message `Script error.`; with `error: 'a thrown string'` → class `NonErrorThrown`, message `string` | fall through to `noticeFor(null)` → red |
| B26 | a secret-bearing route is cut at its prefix in the notice URL | `https://ops…/#/sessions/reset-password/abc123` → `https://ops…/#/sessions/reset-password`; `https://ops…/#/sessions/reset-password?token=abc123` → the same | the prefix list emptied → red |
| B27 | a message that quotes such a URL carries no secret, and neither does its fingerprint or its stack | for an `Error` whose message quotes either URL of B26, `abc123` appears nowhere in the result of `noticeFor` | the prefix list emptied → red |

`cypress/e2e/app/error-reporting.cy.ts` (new, dev build):

| # | Case | Expected | Deliberate break |
| :-- | :-- | :-- | :-- |
| B10 | an uncaught error in the dev build, inside the zone or outside it, is logged as before and reported nowhere | in-zone: `console.error` called with `'ERROR'` and the error; out-of-zone: no `console.error` call from the app; zero requests to `api.honeybadger.io` in both | a dummy key set and the production gate forced on, the intercept kept → a captured request appears → red |

`cypress/rehearsal/error-report.cy.ts` (new, production build on `localhost`):

| # | Case | Expected | Deliberate break |
| :-- | :-- | :-- | :-- |
| B11 | an in-zone error in a production build sends exactly one notice with only the allowed fields, and the console output is unchanged | `/?rehearsal=in-zone#/sessions/sign-in?probe=fragment`: exactly one `POST /v1/notices/js` in the ten seconds after the error; class `Error`, message `insgt-ops rehearsal error`; `error.fingerprint` = `Error: insgt-ops rehearsal error`; `request.url` holds neither `rehearsal` nor `probe`; `server.revision` = the version; no `HTTP_COOKIE`; no `HTTP_REFERER` although the page's `document.referrer` carries `?token=referrer-secret` (added after review round 1); `params`, `session` empty; `details` empty; `error.causes` empty; breadcrumb trail empty; `console.error('ERROR', error)` called once | `...errorReportingProviders` line removed → zero requests → red |
| B18 | an out-of-zone error sends exactly one notice | `?rehearsal=out-of-zone`: exactly one `POST`, same field rules; the app makes no `console.error` call (the browser's own uncaught-error line is not the app's) | the `error` listener removed → zero requests → red |
| B19 | an in-zone unhandled rejection arrives as the original value and sends exactly one notice — the tripwire for zone.js's wrapping flag | `?rehearsal=in-zone-rejection`: exactly one `POST`; class `Error`, message `insgt-ops rehearsal error`, `error.fingerprint` = `Error: insgt-ops rehearsal error`; `console.error('ERROR', <the error>)` called once. zone.js delivers it to `ErrorHandler` only, unwrapped (survey). If the flag is ever set to `false` the message begins `Uncaught (in promise)` and this goes red | `...errorReportingProviders` line removed → zero requests → red |
| B20 | a native-promise rejection outside the zone sends exactly one notice | `?rehearsal=out-of-zone-native-rejection`: exactly one `POST`, same field rules as B11 | the `unhandledrejection` listener removed → zero requests → red |
| B25 | the limit: a zone-aware rejection outside the zone is logged by zone.js and not reported | `?rehearsal=out-of-zone-rejection`: zero `POST`s, and zone.js's own `console.error(<the error>)` once. The case carries a `FLAGGED DEFECT:` comment citing `zone.js:2263–2285` and `:2320–2346`. If a later zone.js starts dispatching, this goes red and the once-guard keeps the count at one | the expectation is the limit itself; red is shown by pointing the case at `out-of-zone-native-rejection`, which does post |
| B23 | no more than 25 notices leave one page load | `?rehearsal=flood`: 30 distinct in-zone errors give exactly 25 `POST`s and 30 `console.error('ERROR', …)` calls | `maxErrors` removed → 30 `POST`s → red |
| B12 | a failed report does not swallow the error or add output | with the endpoint answering 500, and with the connection dropped (added after review round 1): one notice attempted (Chromium resends a POST whose connection resets before any response, so distinct bodies are counted), `console.error('ERROR', error)` called once, no other `console.error`, no `console.warn` | in the copy, `notify` made to throw and the handler's `try/catch` removed → the console line is missing → red |

`cypress/rehearsal/service-worker-update.cy.ts` (new, production build on `localhost`), beside the reload case of gap 7:

| # | Case | Expected | Deliberate break |
| :-- | :-- | :-- | :-- |
| B28 | an open tab that is neither reloaded nor navigated takes the update from the app's own check | build A controls the page; the files are swapped to build B; within about 6 minutes the log gains a `reloading` entry with `trigger: 'idle'` and `fromHash ≠ toHash`, the document carries build B's `<meta>`, and `console.error` was never called | the swap left out → no entry → red |

`cypress/e2e/schedules/schedule-dashboard.cy.ts` (new): B13 happy path, B14 empty, B15 API 500 — expected values and the break in gap 8 and unit 6.
`cypress/e2e/orders/order-photo-upload.cy.ts` (new): B16 happy path, B17 S3 failure — same.

Existing specs: none changed, skipped or deleted. The two existing specs named in gap 8 are run and broken on purpose, not edited.

Twenty-nine boundary cases, B1–B29. B29 was added after review round 1, which also changed B8, B9, B11 and B12 in place (2026-12-02). B18–B22 were added on 2026-12-01 from the engineer's answers 5 and 6, and B23–B28 on 2026-12-02 from the plan-gate replies; each batch is numbered after the last so that no earlier row was renumbered. The 2026-12-02 replies also changed the expectations of B3, B4, B7, B9–B11 and B19–B22 in place.

### Coverage table

| Row | Requirement | Proof type | What proves it | Rule, where not `spec` |
| :-- | :-- | :-- | :-- | :-- |
| S1 | Lockfile repair; lint runs; baseline recorded; no direct dependency moves | check | `npm run lint` → exit status and finding count in `E/`; `git diff --stat <base>..<commit 1>` → `package-lock.json` only; `lockdiff` equal to gap 1's table; the count of TypeScript files and templates lint examined, and the scratch-copy run with two planted violations → exit 1 naming both | §6.3 and K1/K2: the state of a toolchain is proven by running it |
| S2 | Honeybadger in its own commit; a root `ErrorHandler` that reports and keeps the console output; production only | spec | `cypress/rehearsal/error-report.cy.ts` "sends one notice…" (B11) and `cypress/e2e/app/error-reporting.cy.ts` (B10) | — |
| S3 | The rehearsal script and one run, A → B | check | `node scripts/rehearse-update.mjs` → the Cypress run's passing output and the captured update-log entry | K7 is a verification-kit check (§6.0) |
| S4 | Cypress coverage of the dialog, the date picker, schedules and one upload, green on Angular 19 | spec | new: `schedule-dashboard.cy.ts`, `order-photo-upload.cy.ts`; existing: `listing-suppression.cy.ts:105–136`, `scheduler-release-date.cy.ts:88–106` | — |
| S5 | `dependency-upgrade-codebase-notes.md` with the lint, unit, Cypress and bundle baselines | document | the notes file, in the write-back commit | the skill's write-back step 2 |
| A1 | Lint runs to completion, recorded; repair diff is the lock only | check | as S1, the examined-file counts and the planted-violation run included | K1 |
| A2 | `npm ls` exit 0, no `invalid`/`missing`; `npm ci` exit 0 on an rsync copy | check | both commands at the final HEAD, captured | K2 |
| A3 | Unit ≥ 625, none removed; `build:prod` exit 0; Cypress exit 0 with the baseline's specs and tests plus the new ones | check | the K1 run on the final HEAD: expected 44 unit files, 625 + 14 tests or more; 67 e2e specs (64 + 3) | K1 |
| A4 | One report (captured) and the old console output from a production build on `localhost`; none from the dev build or Cypress; the test fails without the provider line | spec | B11, B18–B20, B23 and B25 with their breaks; B10 | — |
| A5 | The four control files at the root of `dist/`, no `dist/browser/`, the initial bundle against 2.63 MB and against `maximumError` | check | `ls dist` and the build log's "Initial total" line; expected 2.69 MB (ESTIMATE from the trial) against 5 MB | K3 |
| A6 | The rehearsal's run: the worker controlling the page, the update taken, the second build loaded, a clean console | check | as S3 — with **the silent reload and its log entry in place of "the refresh dialog"** (survey; accepted by the engineer 2026-12-01), for the reload case and for the open-tab case (B28) | K7 |
| A7 | Each of the four surfaces' specs fails when its surface is broken and passes on the baseline | check | four red outputs and four green ones in `E/`, one pair per surface, two of them against existing specs | the loop's deliberate-break step |
| A8 | The publish date of every lock entry added or changed, each seven days old at install | document | gap 1's and gap 2's tables, re-derived at install by `lockdates.js` and written into the notes | K8: "the dated list is the evidence" |
| A9 | K6 smoke on the dev build; after the deploy, the first report or the first clean hour | engineer | the session prepares the surface list, the URL and what to look for in Honeybadger; the handoff list also has the engineer confirm that the Honeybadger plan's quota and retention cover the baseline window (the trial that began 2026-10-26 ended 2026-11-25); open at the handoff | the prompt marks the line as the engineer's |
| B1–B9 | as the spec plan | spec | `honeybadger-report.spec.ts`, the example named in each row | — |
| B10 | as the spec plan | spec | `cypress/e2e/app/error-reporting.cy.ts` | — |
| B11–B12 | as the spec plan | spec | `cypress/rehearsal/error-report.cy.ts` | — |
| B13–B15 | as the spec plan | spec | `cypress/e2e/schedules/schedule-dashboard.cy.ts` | — |
| B16–B17 | as the spec plan | spec | `cypress/e2e/orders/order-photo-upload.cy.ts` | — |
| B18–B20 | as the spec plan | spec | `cypress/rehearsal/error-report.cy.ts` | — |
| B21–B22 | as the spec plan | spec | `honeybadger-report.spec.ts`, the example named in each row | — |
| B23 | as the spec plan | spec | `cypress/rehearsal/error-report.cy.ts` | — |
| B29 | as the spec plan | spec | `honeybadger-report.spec.ts` | — |
| B24 | as the spec plan | spec | `honeybadger-report.spec.ts` | — |
| B25 | as the spec plan | spec | `cypress/rehearsal/error-report.cy.ts` | — |
| B26–B27 | as the spec plan | spec | `honeybadger-report.spec.ts`, the example named in each row | — |
| B28 | as the spec plan | spec | `cypress/rehearsal/service-worker-update.cy.ts` | — |

Counts: 5 Scope items + 9 Acceptance lines + 29 boundary cases = **43**; coverage rows S1–S5, A1–A9, B1–B29 = **43**.

### Contract impact, model spend, review carry-in

No serializer, route, permitted parameter or enum changes; no other repo is touched; `insgt-api` is read only for its Gemfile. Model spend: none — no model call is added. Review carry-in: the document has had no adversarial pass (its status line), so it left the plan no findings; the two disagreements this survey found (K7's dialog, §2.1's lock diagnosis) go to the v4 amendment.

### Commit sequence

insgt-ops, `chore/dependency-upgrade-slice-0`:

1. `build: restore the lint toolchain in the lockfile` — body: what the lock was missing and that `npm ci` refused it; no direct dependency moves.
2. `build: add honeybadger` — body: 6.17.4, its publish date, the nine entries.
3. `feat: report uncaught errors to honeybadger` — body: production builds only; what a notice may carry; why `factory()` and not `configure()`.
4. `test: rehearse the service worker update locally`
5. `test: prove the production error report on a local build`
6. `test: cover the schedules and upload surfaces` — body: the dialog and the date picker were already covered, by which specs.

The prompt's sketch had `test: cover the dialog, date picker, schedules and upload surfaces` and no commit 5; both differences follow from the survey.

Platform repo, `docs/dependency-upgrade-slice-0`: already there, with the engineer's approval of 2026-12-01 — `17e1933` `docs: point CLAUDE.md at the insgt-ops upgrade plan` and `3188abc` `docs: add the dependency upgrade design and slice prompts`. Then `docs: add the dependency upgrade slice 0 plan` (once the gate has passed); after verification `docs: amend the dependency upgrade design to v4 for slice 0`, `docs: record the slice 0 baselines` (the notes), `docs: add the slice 0 review record`.

### Post-deploy verification

The deploy is the engineer's, from the host: `node -v` (D19; expected `v22.23.5`), then `npm run deploy:prod`. Expectations, reasoned before any code exists:

| # | Check | Expected | Why |
| :-- | :-- | :-- | :-- |
| 0 | Before the deploy: `curl -sI https://ops.insightphotos.net/ \| grep -i content-security-policy`, and `grep -i content-security-policy dist/index.html` | no output from either. A `connect-src` that excludes `api.honeybadger.io` is a STOP and a report. **Answered for this slice:** on 2026-12-02 the engineer ran the `curl` and it returned no `Content-Security-Policy` header; the `dist/index.html` grep runs in unit 3. The check stays in the list for later slices | a CSP would block the notice request without any error the app could report |
| 1 | `curl -sI https://ops.insightphotos.net/ngsw.json \| grep -i cache-control` | `no-cache` | `DEPLOY.md`; the deploy scripts are untouched |
| 2 | Against production, from the `dist/` that `deploy:prod` just uploaded: `m=$(basename dist/main-*.js); curl -s https://ops.insightphotos.net/ \| grep -c "$m"`, then `f=$(basename "$(grep -l 'hbp_' dist/*.js)"); curl -s "https://ops.insightphotos.net/$f" \| grep -c 'hbp_'` (the engineer, 2026-12-02: a production command, and the chunk name changes with every build) | `1`, then `1` | production serves this build, and the key is in the file the build put it in — a shared chunk `main` imports, not `main` itself (`chunk-RU74TIZN.js` at `3422d9a8`) |
| 3 | **The deliberate error — the pass condition.** In DevTools on `https://ops.insightphotos.net`, after the new build has loaded (check 4 shows it has): `setTimeout(() => { throw new Error('insgt-ops deploy check 2026-MM-DD') })`, with the day filled in | **exactly one** notice in the Honeybadger project within a minute: class `Error`, that message, environment `production`, revision = the deployed `package.json` version, URL `https://ops.insightphotos.net/#/…` with no query string, and no cookie, parameter, session or breadcrumb data. Zero notices is a failure of the slice, and so are two. "No notice" in the first hour is not a pass on its own. **If no notice arrives** (the engineer, 2026-12-02): in DevTools → Network, filter `notices`, and read the `POST` to `api.honeybadger.io/v1/notices/js`. *Blocked by client* (`net::ERR_BLOCKED_BY_CLIENT`) means a content blocker — retry in a profile without one; a 4xx means the key or the payload — read the response body; a `201` means Honeybadger accepted it — look again at the project and its environment filter; no request at all means the new build is not running (check 4) | A console timer runs outside Angular's zone, so this exercises the `window` `error` listener end to end (B18's production twin); the dated message makes the notice findable and keeps its fingerprint out of every real group |
| 3a | The Honeybadger project, first hour, apart from the deliberate notice | either nothing more, or notices with the same field rules as check 3 | gap 4 |
| 4 | DevTools on production, an hour after the deploy: `JSON.parse(localStorage.getItem('insgt-ops.app-update.log'))` | a `reloading` entry whose `toHash` is the new build's | unchanged update behaviour; this is the production twin of K7 |
| 5 | The backtrace of the first notice raised by app code | minified frames (`chunk-….js:1:<column>`). A console-thrown error, check 3's, has no chunk frames and does not count | gap 6 |

The baseline window (§6.3) starts at the first production hour the handler is live, and only once check 3 has shown one notice: the engineer writes the deploy's `release=<epoch>` line and that hour into `dependency-upgrade-codebase-notes.md`, and the error classes seen from then until slice 1 deploys are the Angular 19 baseline.

### Risks

- **The open-tab K7 case has not been run.** Probe 4 proved the update on a full page reload; nothing yet shows an untouched tab taking it from the 5-minute check. B28 does, within its 10-minute bound, or the slice stops with a defect found (gap 7).
- **Zone-aware rejections outside Angular's zone are not reported.** zone.js logs them and calls no listener (gap 5; B25 pins it). The `unhandledrejection` listener covers native promises only.
- **Bootstrap failures before the injector exists are reported nowhere**: a failure while the bundle's modules load, or before the module injector can yield an `ErrorHandler`. Failures in app initializers and in the root-component bootstrap do reach the handler (survey). No code is added for the rest.
- **A tab stops reporting after 25 notices** until it reloads (gap 4). A flood from one template error is capped; so is anything real that follows it in that tab.
- **The secret-route list is kept by hand.** A new route with a secret in its path that is not added to the list would send it in the notice URL; the ARCHITECTURE NOTES block states the same-commit rule and nothing enforces it.
- **The fingerprint groups by message.** Messages that embed an id split into one group per id (gap 6).
- **The listeners see errors from anything on the page**, including browser extensions and the vendored jQuery UI scripts. They are reported by the same rules; a noisy source shows up in the baseline window and is recorded, not fixed (Out of scope 2).
- **A production build on `localhost` talks to production hosts.** The rehearsal blocks them at the proxy and never signs in; a rehearsal spec that signs in would be a defect.
- **The notice's message is free text** (gap 4, residual).
- **Honeybadger's account state is not known to the session.** `rails-upgrade.md` §4.1 put the API on a 30-day trial from 2026-10-26, which ended 2026-11-25; whether the plan's quota and retention cover the baseline window is the engineer's to confirm, and is on A9's handoff list.
- **Two findings disagree with the document** (§2.1's lock diagnosis is incomplete; K7 names a dialog that no longer exists). Neither changes a decision; both are written back in v4.
- **The servers this session started** (`bin/dev api ops`) were stopped before the plan report; the implementation phase starts them again.

### Answered by the engineer, 2026-12-01

| # | Question | Answer | Where it landed |
| :-- | :-- | :-- | :-- |
| 1 | The platform repo's uncommitted files | Commit them, after showing that `git diff CLAUDE.md` holds only the upgrade sentence (it did: one line). Base: the current HEAD, not `main` | `17e1933`, `3188abc`; *Decisions*, Branches |
| 2 | The repair is 38 entries and one transitive bump | Accepted. Both installs use the fixed `--before=2026-11-24T00:00:00Z` | gaps 1, 2, 9 |
| 3 | K7 and Acceptance 6 name a dialog that no longer exists | The silent reload and its log entry are the expected result | gap 7; row A6; v4 amendment |
| 4 | The key | Given as text; may be committed in `environment.prod.ts` | gap 3 |
| 5 | Errors outside Angular's zone | Neither option: keep `factory()`, add two plain listeners outside the zone through the same path; prove one notice per error in and out of the zone | gap 5; B11, B18–B21 |
| 6 | Source maps | Leave them. Grouping checked: the default uses the stack location, so a class-and-message fingerprint is set | gap 6; B22 |
| 7 | Two new specs, not four | Accepted | gap 8 |
| 8 | The seventh CommonJS warning | Recorded, not allow-listed | gap 2 |
| — | Post-deploy | A deliberate error from DevTools must produce exactly one notice; "no notice" is not a pass | *Post-deploy verification*, check 3 |
| — | K7 | Tested: a full page reload after the swap is what triggers the update | gap 7 |

### Answered by the engineer, 2026-12-02 (two plan-gate replies)

The first reply's C1 rested on zone.js delivering a wrapper; the installed code throws the original value, the session stopped, and the second reply withdrew C1 and answered the three decisions the stop raised (§1–§3).

| Item | Rule | Where it landed | Cases |
| :-- | :-- | :-- | :-- |
| §1 | Unwrap rule dropped; the flag fact recorded; B19 is the tripwire | survey *How zone.js delivers*; gap 5 | B19 |
| §2 | Keep the `unhandledrejection` listener, prove it with a native promise, pin the limit | gap 5; *Decisions*; unit 5's run-first step; Risks | B20, B25 |
| §3 | Redact secret-bearing routes; survey every route param name | survey *Route params*; gap 4; gap 6 | B26, B27 |
| C2 | Strip the query inside the fragment as well | survey *Query params*; gap 4 | B7, B11 |
| C3 | Build the notice from an allow-list | gap 4 | B3, B11 |
| C4 | `maxErrors: 25` | gap 4; Risks | B9, B23 |
| C5 | The once-guard and non-objects; `null` and `undefined` | gap 4; gap 5 | B4, B21 |
| C6 | An `ErrorEvent` with no error object | gap 5 | B24 |
| C7 | No build-specific text in the fingerprint | gap 6 | B22 |
| C8 | A lint check that can fail | unit 1 | S1, A1 |
| C9 | B10's break uses a dummy key | *Decisions* | B10 |
| A | Bootstrap failures: record the limit, build nothing | survey *Bootstrap failures*; Risks; notes file | — |
| B | K7 gains an open-tab case | gap 7; unit 4 | B28, A6 |
| — | Post-deploy: the key's file, check 3 and 5 wording, the CSP check, quota and retention | *Post-deploy verification* 0, 2, 3, 5; row A9 | A9 |
| — | Notes file: the Angular 20 global-listeners line | *Decisions*, notes file | S5 |

### Open questions for the engineer

None.

### Unverified

- Why zone.js's synthetic `unhandledrejection` dispatch calls no listener for a zone-aware rejection outside the zone (survey; the session's reading is given there). The behaviour is the fact.
- That a native-promise rejection reaches the listener in the Angular production build: shown on a bare page with zone.js only; unit 5 runs it first and stops if it does not.
- That an untouched tab takes the update from the 5-minute check (gap 7); probes 2 and 3 were too short to show anything. B28 settles it.
- That `ng lint --format json` lists templates as `.html` results (unit 1).
- That the payload carries only parsed stack frames and not the stack's first line, which repeats the message (`honeybadger.js:2003–2038`, read, not run); the plan redacts the stack as well, so B27 holds either way.
- Why `esbuild@0.28.2` is missing from the lock (gap 1, the ASSUMPTION).
- That Honeybadger documents the browser key as public (gap 3).
- Whether "the error's location" in Honeybadger's grouping means the first frame or the whole backtrace (gap 6); the fingerprint replaces it in both cases.
- That a timer error would be double-reported under `configure()` (gap 5; reasoned, not run — and no longer a path the plan takes).
- The lint baseline, the lock diffs and the bundle size **in the repo**: every number above is from the rsync copy, and the bundle figure predates the listeners and `ErrorReporter` (ESTIMATE: under 2 kB more).
- `ng update` under `npm_config_before` (gap 9; slice 1's).
- §2.1's Cypress wall-clock figure was not compared.

### Next phase, if approved

Cut `chore/dependency-upgrade-slice-0` in insgt-ops, commit this plan on the platform branch, bring the run record up to date, then units 1–6 through the loop, verification, and a stop at the verification gate.
