# Dependency upgrade — slice 0: trustworthy checks before any version moves

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v3) §1.2, §2, §4 D15, D16, D19 and D20, §6.0 K1–K3 and K6–K8, §6.1 row 0, §6.3, §7.1 OD2, OD10 and OD12. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.

## Scope

1. §6.3 lockfile repair: `ng lint` loads its plugin and runs; its exit status and finding count are recorded as the lint baseline. No direct dependency changes version in this commit.
2. D16 part 2: Honeybadger's browser package added as a direct dependency at the version the plan pins, in a commit of its own after the repair; an `ErrorHandler` registered in the root module that reports uncaught errors to Honeybadger and keeps the console output of Angular's default handler. Reporting is on in production builds only (§6.3).
3. K7: the rehearsal script, and one run of it from the baseline build to a second build of the same commit that differs in one file.
4. D16 part 4: Cypress specs for one Material dialog, one date picker, the schedules screen and one upload, green on Angular 19.
5. Write-back beyond the skill's own: `dependency-upgrade-codebase-notes.md` created, holding the lint exit status and finding count, the unit count, the Cypress spec and test counts and the initial bundle size — the numbers slice 1's Prerequisites reproduce.

## Out of scope — do not touch

1. Any version change to an existing dependency, any `ng update`, anything in slices 1–10 (§6.1).
2. Any lint finding the repaired lint reports, the three budget warnings and the CommonJS warnings of §2.2. Any error Honeybadger reports once the handler is live: recorded, not fixed (§6.3).
3. What staff see: no dialog, toast or redirect from the handler (§6.3).
4. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, the `overrides` block (K4 does not apply: no version moves).
5. Hash routing, `ngsw-config.json`, `ngsw-worker.js`, the deploy scripts, `DEPLOY.md`'s file classes; a staging environment; CI (§1.2 item 4).
6. Creating a Honeybadger account, project or API key — the engineer's (§6.3). `insgt-api`.
7. New test tooling; specs beyond the four surfaces of Scope 4.

## Prerequisites

`main` at `9e98c73e` or a descendant; §2.1 reproduced before the first change: unit 625 passed, `build:prod` exit 0, lint failing with `Cannot find module '@typescript-eslint/utils'`, Cypress exit 0 with every spec passing (64 specs, 489 tests at §2.1). A different result is a STOP. The platform `CLAUDE.md` no longer says insgt-ops is not being upgraded (D20); if it still does, that is a STOP.

## Acceptance

1. Lint: `npm run lint` runs to completion and its exit status and finding count are recorded. The repair commit's diff touches `package-lock.json` only, or `package.json` too if Gap 1 pinned a direct `devDependency`, and changes no direct dependency's version.
2. §6.0 K2: `npm ls` exit 0 with no `invalid` or `missing`; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1: `npm run test` 625 passed or more, none removed; `npm run build:prod` exit 0; Cypress exit 0 with the 64 specs and 489 tests of §2.1 plus the new specs, all passing.
4. Handler: a deliberate error in a production build served on `localhost` produces one report to Honeybadger, or one captured outbound request if the plan stubs the network, and the console output it produced before the handler existed. In the dev build and under Cypress no request leaves. With the provider line removed, the handler's test fails.
5. §6.0 K3: the four control files at the root of `dist/`, no `dist/browser/`, initial bundle reported against 2.63 MB and against the `maximumError` budget in `angular.json`.
6. §6.0 K7: the rehearsal script's run, showing the worker controlling the page, the refresh dialog, the second build loaded and a clean console.
7. Specs: each of the four new specs fails when its surface is broken on purpose and passes on the baseline.
8. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
9. Engineer's: §6.0 K6 smoke on the dev build; after the deploy, the first report or the first clean hour in Honeybadger, which starts the baseline window (§6.3). The session prepares the list of surfaces, the URL and what to look for in Honeybadger; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. What exactly the lockfile repair adds, and whether it needs a direct `devDependency` (§6.3).
2. Honeybadger's browser package: its name, version, peers and publish date (K8), and its cost in the initial bundle against `maximumError`.
3. Where the API key comes from at build time, checked against `DEPLOY.md`; that it is a browser key meant to be public; which builds report.
4. What a report carries — the error, the route, the app version — and that no token, request body or form value can ride along (§6.3).
5. Whether anything already replaces `ErrorHandler` or catches errors globally (§2.3 found 0 hits for the token), and how the new handler keeps the default console output.
6. Whether production stack traces are readable without a source-map upload. If an upload would touch the deploy scripts, report it at the plan gate; do not add it.
7. K7: where the service worker is registered and under what condition; whether it registers for a production build on `localhost`; where the script lives; whether the session or the engineer runs it; how "the second build loaded" is observed.
8. The four surfaces: which dialog, which date picker, which upload, and what the schedules spec asserts. For each, whether one of the 64 existing specs already loads it; a surface already covered is reported, not duplicated.
9. K8 enforcement: on an rsync copy, whether `npm install --before=<date>` refuses a too-young version.

## Traps for the review

1. The repair commit changing a direct dependency's version, or the Honeybadger install riding in it.
2. The handler swallowing an error, changing what staff see, or reporting from the dev build or from Cypress.
3. A report that carries a token, a request body or a form value.
4. A lint rule turned off, a lint finding fixed, a spec skipped, or a budget raised to get a check green.
5. A new spec with no deliberate break shown for it.
6. `ngsw-config.json`, `ngsw-worker.js` or the deploy scripts touched; a `dist/` layout change (K3).
7. A lock entry younger than seven days at install without the engineer's override in the record (K8), or a lock diff that touches a package neither the repair nor Honeybadger explains.

## Commit sketch

`build: restore the lint toolchain in the lockfile` · `build: add honeybadger` · `feat: report uncaught errors to honeybadger` · `test: rehearse the service worker update locally` · `test: cover the dialog, date picker, schedules and upload surfaces` · `docs: record the slice 0 baselines`.

## Gates

**Slice character:** Adds a global error handler and a new outbound data flow (error reports to Honeybadger); no dependency version changes and nothing a user sees is meant to change. The plan names the matching row of the skill's table and says why.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff (branch, commits, and the command block the engineer runs on the host, beginning with `node -v` (D19) — this repo merges locally and deploys with `npm run deploy:prod`; it has no pull requests) and the final report. The handoff names what to look for in Honeybadger after the deploy and how the baseline window is recorded (§6.3). The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/rails-upgrade-slice-1.md` for the shape of a slice's plan. If the survey finds a plan under `docs/plans/` for adding Honeybadger to `insgt-api`, that is the pattern for Scope 2.