# Dependency upgrade — slice 6: the test stack and Node's types

**Repo:** `insgt-ops`. No implementation changes elsewhere. The plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Branches:** insgt-ops `chore/dependency-upgrade-slice-6`, cut from `main` (`219e0038` or a descendant). Platform `docs/dependency-upgrade-slice-6`, cut from `main` at a descendant of `4f08ec2` that carries design v22 and this prompt; the plan is committed there. Each base is the `main` commit at the cut, recorded in the run record with its `git status --porcelain`.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo) v22 or later: §1.2; §3.3's rows for `@angular/build`, `vitest` 5.1.2, `cypress` 16.5.0 and `jsdom` 31.0.1; D3's rule against forced installs; D10; D15 items 1 and 5; D19; D21's *Trap 8* bullet; D22; §5 H2 and the temporary-hold paragraph; §6.0 K1 (as v12 and v17 read), K2–K4 and K6–K8; §6.1's row 6; §6.9's cache-subtree, lock-sources and `npm audit` items; §8's `UNVERIFIED` lines for jsdom 28–31, dotenv 17–18 and the Cypress 16.0.0 changelog. Also `docs/architecture/dependency-upgrade-codebase-notes.md`: *Baselines slice 6 reproduces*, *The K7 rehearsal* with its three slice sections, *The four smoke surfaces*, *The lockfile*, *Build comparisons and the shell*, *The host port check*, *Slice 5's deploy*, *Found, not fixed* for slices 1 (the floor-plan race and its sign-in note), 2a, 2b, 3 and 5, and *Slice 4's deploy*. And `insgt-ops/CLAUDE.md` Trap 8. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `insgt-ops-angular-developer`, `angular-unit-testing`. Read these at the versions taken, not from memory: Cypress's migration guide for 16.0 in full, with its page *Migrating away from `Cypress.env()`*, and the changelog from 16.0.0 to the version taken; vitest.dev's migration guide for 5.0 and the release notes from 5.0.0 to the version taken; jsdom's changelog from 27.4.0; dotenv's from 16.6.1; knip's release notes from 6.32.2.

## Scope

1. D10 as a floor (D22): `cypress` from 15.19.0 to 16.x, the `^15.19.0` specifier becoming the caret of the version taken.
2. D10: the 16 `Cypress.env()` calls on 12 lines in 4 files under `cypress/` (`support/commands.ts`, `e2e/sign-in-email.cy.ts`, `e2e/sales-person.cy.ts`, `e2e/marketing-sources/marketing-sources-list.cy.ts`) move to the replacement the migration guide names, with whatever `cypress.config.ts` needs so that the credentials reach it by the same four routes as today (Gap 2). Every other change Cypress 16 forces on the two config files, the support files or a spec, and no other.
3. D10: `vitest` from 4.1.10 to 5.x and `jsdom` from 27.4.0 to 31.x, each specifier the caret of the version taken; `vitest.config.mts` only where Vitest 5 requires a change.
4. D10, H2: `@types/node` from 12.20.55 to 22.x, in `devDependencies` and in `overrides` in one commit, the two specifiers string-identical (Trap 8); or the `overrides` entry deleted, if K4 shows it is no longer needed (Gap 5).
5. D10: `dotenv` from 16.6.1 to 18.x and `knip` from 6.32.2 to 6.x, each specifier the caret of the version taken; `knip.jsonc` only where the new knip requires it.
6. D15 item 5: the nothing-to-deploy test, parts (a)–(c), with production's commit `9b0e1474` as the other build.
7. Write-back beyond the skill's own: D10 with the versions taken and Gap 2's answer; §5's hold on Vitest 4 closed and H2 as taken; §8's three `UNVERIFIED` lines answered; `insgt-ops/CLAUDE.md` Trap 8 rewritten for the new `@types/node` line, with its line 24 and `cypress/README.md` if the credential routes' wording changes; the codebase notes' *Baselines slice 7 reproduces*.

## Out of scope — do not touch

1. ESLint, the parser, angular-eslint, TypeScript, Angular, and every package another slice owns: Tailwind and its plugins (slice 7), slice 8's and slice 9's packages. `cross-spawn`, `systeminformation`, `tmp`, `ws` and `@vitest/mocker` move only as far as the six named installs move them; no install names them and `npm audit fix` is never run.
2. Any file under `src`: no spec, no import, no source. That includes what `@types/node` 22 newly allows: the `@honeybadger-io/js/dist/browser/honeybadger` import path stays (*The lockfile*, last bullet), and so does `vitest.config.mts`'s `import.meta.url` (its comment may be corrected).
3. A weaker test to get a green run: a spec skipped or deleted, an assertion loosened, a timeout or `retries` raised, `visibilityStrategy: 'legacy'` or `forceHttp1` set, `keystrokeDelay` set back to 10, without the engineer's answer at the plan gate (Gaps 3 and 4).
4. Component testing: `cypress.config.ts`'s `component` block, `cypress/support/component.ts`, `component-index.html` and `src/app/features/orders/components/order-metrics/order-metrics.cy.ts`, beyond what Gap 3 pins. No script runs them today.
5. The six type errors in spec files that nothing checks, and the stale comment at `cypress/rehearsal/error-report.cy.ts:88–90` (*Found, not fixed (slice 3)*); new `data-cy` attributes; the test users' emails, passwords, `cypress.env.json` or `.env`, whose values are never printed, pasted or copied into evidence.
6. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, any `overrides` change beyond Scope 4.
7. The `version` in `package.json` (D15 item 5 (a)), the deploy scripts, `DEPLOY.md`, the codebase notes' *Found, not fixed* lists for earlier slices, the platform `CLAUDE.md`, and any skill file. `scripts/rehearse-update.mjs`, `cypress.rehearsal.config.ts` and `cypress/rehearsal/` change only where Cypress 16 forces it, in a commit of their own, proven red and green.

## Prerequisites

1. Slice 5 merged: insgt-ops `main` at `219e0038` or a descendant, and `npm ls cypress vitest jsdom @types/node dotenv knip eslint` printing 15.19.0, 4.1.10, 27.4.0, 12.20.55, 16.6.1, 6.32.2 and 10.16.0. Production is `9b0e1474` (9.75.0), whose build equals `02d722d4`'s. Slice 4's soak was open at v22; it gates a deploy of this slice, if it has one, not its start (D15 item 1), and the handoff says whether it has passed. If `main` changes after the cut by a fix or a rollback, this slice rebases under D15 item 1.
2. A clean tree, `package-lock.json` included, and no dev server on the Mac, shown as the skill's *Host dev servers* rule asks (the engineer's `lsof` for 4300 and 3000). Start with `npm ci` with `bin/dev` stopped. Run `git status --short package-lock.json` after every npm command (K2). A changed lock is restored with `git checkout -- package-lock.json && npm ci`, never repaired. Every real-tree production build runs as `CI=true npm run build:prod`. After every lock change `bin/dev` is restarted before a Cypress run counts (*Found, not fixed (slice 2b)*).
3. The baselines reproduced at the base before the first change (*Baselines slice 6 reproduces*): lint 0 findings over 951 `.ts` and 242 `.html`; 698 unit tests in 49 files, both `tsc` programs exit 0; build exit 0 at 2.80 MB initial with 10 warnings; Cypress 70 specs and 512 tests, all passing; K2, K3 and K4 as recorded; knip exit 1 with the recorded output; `npm audit` at 19 and 6. A different result is a STOP.
4. The "before" of Acceptance 3, 5 and 9 captured on that tree, before any change, and K7 run once at the base under Cypress 15 (`node scripts/rehearse-update.mjs --from 9b0e1474` and `error-report`), so that a K7 failure after the bump is not read against a memory. Keep the host awake through K7.

## Acceptance

1. `npm ls cypress vitest jsdom @types/node dotenv knip @angular/build typescript` prints the versions frozen at the plan gate, with one `vitest`, one `jsdom` and one `@types/node` in the tree, and Angular and TypeScript unchanged.
2. `git grep -n -F "Cypress.env(" -- cypress cypress.config.ts cypress.rehearsal.config.ts` prints nothing, and neither config sets `allowCypressEnv`.
3. The credentials still arrive by each route `cypress.config.ts:87–98` names, shown with a throwaway value that is not a real password: the config's `env` block, `cypress.env.json`, and `ACCOUNT_PASSWORD` from the shell and from `.env`, with the same precedence as at the base and the same `[cypress] ACCOUNT_PASSWORD …` log line. A wrong password still fails the sign-in spec.
4. §6.0 K1, Cypress: `xvfb-run -a npm run test:e2e` exit 0 with 70 specs and 512 tests, every one passing, in the browser Gap 4 pins; `floorplan-list.cy.ts` as K1 v17 reads it. The four smoke-surface specs and the tooltip, chart and merge specs are each seen red under a deliberate break in the app on Cypress 16, since a run that passes because a check stopped checking also exits 0.
5. §6.0 K1, unit: `npm run test` exit 0 with 698 tests in 49 files under Vitest 5 and jsdom 31, the list of test names identical to the base's; one spec per kind (a reducer, a selector, a Pacific-time date spec of slice 2b's B1–B9) seen red under a deliberate break. Both `tsc` programs exit 0 under `@types/node` 22, and so does a type check of the two Cypress config files, by whatever program checks them today (Gap 5).
6. §6.0 K1, the rest: lint exit 0 with 0 findings over the base's file counts, adjusted for files this slice adds or removes; `CI=true npm run build:prod` exit 0 with the recorded 10 warnings.
7. §6.0 K7 at the final HEAD under Cypress 16: `node scripts/rehearse-update.mjs --from 9b0e1474`, 3 passing, every chunk of build B in the pattern, and `error-report` 8 of 8. Unlike slice 5, K7 runs whether or not Acceptance 10 passes: this slice changes the tool that runs it.
8. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy, Cypress's binary included. K3 as recorded. K4 for whatever `overrides` holds at HEAD. K8: every lock entry added or changed, dated, each seven days or older at install or covered by an override the engineer gave in chat, with the entries that leave beside them, the entries that carry an install script named, and §6.9's lock-sources count and cache-subtree check repeated.
9. `npm run knip` under the new knip: every difference from the base's output is named in the plan as the new version's or as a real change, and none is silenced by a new `knip.jsonc` entry without the engineer's answer. `npm audit` and `npm audit --omit=dev`, read only: no package new to either list, and the ones that leave named.
10. D15 item 5: the `diff -r` of the two `dist/` directories without `ngsw.json`, and the two `ngsw.json` files with `timestamp` removed, both empty, the output kept as evidence; or the failing part named, and the slice handed off as one that is bumped, deployed and soaked.
11. `git diff --stat <base>..HEAD` lists `package.json`, `package-lock.json`, files under `cypress/`, the two Cypress configs, `CLAUDE.md`, and `vitest.config.mts`, `knip.jsonc` or `scripts/rehearse-update.mjs` only where a gap answer names the change. It lists no file under `src`.
12. Engineer's: §6.0 K6. Row 6 has no watch item. The session prepares Acceptance 10's output as the evidence; the line stays open at the handoff. Also the engineer's: one `npm ci` and `npm run test:e2e:open` on the Mac, since the Mac downloads its own Cypress 16 binary.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **D22: the versions, frozen at the plan gate with a cutoff.** From `npm view <pkg> time` on 2026-12-16, to confirm on the plan day:
   - `cypress` 16.5.0, 2026-12-01; 16.5.1, 2026-12-08T17:43Z, admitted today; 16.6.0, 2026-12-15T16:57Z, admitted from 2026-12-22T16:57Z. Node `^22.0.0 || ^24.0.0 || >=26.0.0`.
   - `vitest` 5.1.2, 2026-11-25, the registry's latest. `@angular/build` 22.3.0 peers `^4.0.8 || ^5.0.0`. It peers `vite ^6.4.0 || ^7.0.0 || ^8.0.0`, and the tree's `vite` is 8.3.8.
   - `jsdom` 31.0.1, 2026-11-13; 31.1.0, 31.2.0 and 31.3.0 came on 2026-12-10, -11 and -13, the first admitted from 2026-12-17T10:49Z. Three minors in four days: the plan reads why before taking any. Node `^22.22.2 || ^24.15.0 || >=26.0.0`; the container runs v22.24.0.
   - `@types/node` 22.20.7, 2026-11-25; 22.20.8, 2026-12-10T11:36Z, admitted from 2026-12-17T11:36Z.
   - `dotenv` 18.0.10, 2026-11-09, the latest. `knip` 6.49.0 is D10's floor; 6.55.0, 2026-12-09T14:42Z, is admitted today, 6.56.0 from 2026-12-20, 6.56.2 from 2026-12-23.
   - How many non-forced `npm install --before=<cutoff>` commands the move takes, and in what order, from a trial on an rsync copy. `@types/node` cannot move by a plain install while `overrides` differs from `devDependencies` (`EOVERRIDE`, Trap 8); the plan shows the edit-then-install that works from the lock and from scratch.
2. **`Cypress.env()`'s replacement, for nested credentials.** Starting evidence, read on 2026-12-16 through a fetching model's report and to be confirmed on the pages: `Cypress.env()` was deprecated in 15.10.0 and removed in 16.0; `cy.env([...keys])` is a chained command, asynchronous and read-only, meant for secrets, and it yields an object holding the keys asked for; `Cypress.expose()` is synchronous and for values that are safe in the browser; a new `expose` config block and `--expose` exist; `CYPRESS_*` variables fill `env` only; `env` is removed from test config overrides. The plan pins:
   - `cy.env` for all six users, and why none goes through `expose`. Whether `cy.env(['adminUser'])` yields the whole `{ email, password }` object.
   - The shape of the five custom commands and three specs once the read is a command and not a value: `signIn(email || …, password || …)` at `commands.ts:88` cannot keep its form. Whether the 15.19.0 tree already has `cy.env`, so the call sites can move in a commit of their own before the bump, each green on both sides.
   - Whether 16 still reads `cypress.env.json`, and whether what `setupNodeEvents` assigns to `config.env` still wins over it, `CYPRESS_*` and `--env`. The report found no statement either way. This is Acceptance 3, proven by a run and not by the page.
   - That no password reaches the run's output, a screenshot or an evidence file. The page warns that Cypress does not redact what `cy.env` yields.
3. **Every other line of the 16.0 migration guide, marked *applies* or *does not apply* with its grep.** On 2026-12-16 `git grep` over `cypress`, the two configs, `scripts` and `package.json` finds no `cy.exec`, `cy.end`, cookie or storage getter, `Cypress.config(` call, `experimental*` key or `keystrokeDelay`. Lines that need more than a grep:
   - *Chrome, Chromium and Edge use the native browser network*, with `cypress.rehearsal.config.ts`'s `modifyObstructiveCode: false` and `blockHosts`, on which the service worker's install and the rehearsal's isolation rest. The report found `modifyObstructiveCode` on neither page.
   - *Default `keystrokeDelay` changed from 10 to 0*, against every `type()` into a form whose button waits on validity. The sign-in button once stayed disabled in 2 of 12 runs, unexplained (*Found, not fixed (slice 1)*).
   - *`visibilityStrategy` replaces `experimentalFastVisibility`*: whether the default visibility rule changed, against K1 v17's `be.visible` checks and slice 4's metrics-card note.
   - 16.3.0: config-process code runs on the Node that runs the CLI; and `scrollIntoView()`'s types lose `ensureScrollable`.
   - Component testing: 16 drops Angular 18–20 and Vite 5–7 and replaces `@angular/platform-browser-dynamic`. The `component` block names `bundler: 'webpack'`, and no webpack is a direct dependency. The plan shows whether Cypress 16 still accepts the block as written when it loads the config for an e2e run. If it does not, the choice between repairing and deleting the block and its three files is the engineer's at the gate.
4. **The browser.** `npm run test:e2e` names no browser, `scripts/rehearse-update.mjs:231` passes `--browser electron`, and K1 v10's recorded command does too. Cypress 16 deprecates Electron as a test browser. The plan shows what `cypress run` picks by default under 16 in this container, which browsers the container has, and whether a deprecation warning is all that changes. Proposed: stay on Electron in this slice, record the deprecation in §1.3 as deferred, and change no browser. Any other answer is the engineer's at the plan gate, because it changes what every recorded Cypress baseline was measured on.
5. **`@types/node` 12 → 22, ten majors.** What reads Node's types today: the two Cypress configs, `cypress/tsconfig.json` (`types: ["cypress"]`, with `typeRoots` inherited from `tsconfig.json:33`), `vitest.config.mts`, and nothing in the app's program (`src/tsconfig.app.json:13`, `types: []`). The plan shows which program type-checks each of those files today, if any, and the errors 22 adds or removes in each. K4 again: with the root on `^22`, Vitest 5's optional peer `^22.0.0 || >=24.0.0` is met, so the `ERESOLVE` that keeps the override may be gone. The plan removes the entry on the copy, from the lock and from scratch, and pastes the result; if it resolves, the entry is deleted and Trap 8 says why it existed.
6. **Vitest 4 → 5 and jsdom 27 → 31, against what the 49 spec files rely on.** Each breaking-change line marked with its grep. Besides those: `vitest.config.mts`'s `environment: 'jsdom'`, `setupFiles: ['@angular/compiler']`, the aliases, `include` and `exclude` as Vitest 5 reads them; the reporter's summary line, from which the file and test counts are read; time zones and `Intl` under jsdom 31 for slice 2b's Pacific-time specs; whether the nested `vitest/node_modules/esbuild` set leaves the lock, and what native binding Vitest 5 needs in the container and on the Mac.
7. **dotenv 16 → 18.** `cypress.config.ts:10` is its one call. The plan shows that 18 still does not overwrite a variable already set, which the comment at `:8–9` and Acceptance 3 rely on, and whether 17 or 18 prints a line at load that reaches the run's output.
8. **knip 6.32.2 → 6.x.** Acceptance 9's two outputs, with each new or vanished line traced to a release note. Exit 1 is the baseline, not a failure.
9. **D15 item 5.** Two exports on the container's own filesystem, each with its own `npm ci`, on one Node (*Build comparisons and the shell*). No file under `src` changes and the bundle takes only `version` from `package.json`, so the test is expected to pass; the plan says so as an expectation. `@angular/build` reads `vitest` as an optional peer; the comparison is what shows the build ignores it.
10. **The lock outside the six.** `cross-spawn` (the audit's critical), `systeminformation`, `tmp`, `ws` and `@vitest/mocker` are brought by Cypress, jsdom and Vitest. The plan lists where the trial's installs leave each, as a record, and repeats §6.9's check on any entry of the keyv/cacheable subtree that moves.

## Traps for the review

1. A credential read moved to `Cypress.expose()`, written into `expose`, logged, or pasted into evidence; a password hardcoded in a spec; `cypress.env.json` or `.env` in a commit or a reviewer's copy.
2. A Cypress run that passes because it checks less: a spec that no longer matches `specPattern`, a command that returns before its `cy.env` resolves, a sign-in that passes on a cached session, a count other than 70 and 512 explained instead of fixed.
3. A route of Acceptance 3 shown by reading the page and not by a run; the `ACCOUNT_PASSWORD` overlay silently no longer applied, with the run green only because `cypress.env.json` happens to be current.
4. Anything on Out of scope 3 present in the diff without a gate answer; a `floorplan-list` failure read under K1 v10's 8-run rule, which ended with `07e4f805`.
5. A Vitest run whose count is 698 with different tests in it; a spec under `src` edited; `globals`, `pool` or `environment` changed to make a spec pass.
6. `@types/node` and its override differing by a character; the `$@types/node` form; the override deleted on the evidence of a resolve against the lock alone; a `@types/node` above 22.x (H2).
7. A package or version outside the frozen list; a lock entry younger than seven days without the engineer's override (K8); an install script that is new to the lock and not named; a `resolved` outside the two recorded registries.
8. K7 skipped because Acceptance 10 passed; K7 run with `--skip-build`; the rehearsal's script or specs changed in the same commit as a version.
9. A `version` bump before Acceptance 10 is taken; the comparison made against a build that is not a clean `9b0e1474`, or made in the Mac-mounted tree.

## Commit sketch

1. `test: read Cypress credentials through cy.env`, before the bump if Gap 2 shows 15.19.0 has the command; otherwise folded into 2.
2. `build: move cypress to 16`: the package, the lock, and what Gap 3 shows the configs need. A rehearsal change, if any, is its own commit before this one.
3. `build: move @types/node to 22`: both specifiers or the override's removal, and Trap 8.
4. `build: move vitest to 5 and jsdom to 31`.
5. `build: move dotenv to 18`.
6. `build: move knip to 6.5x`.

One tool per commit, so a bisect tells a changed Cypress result from a changed Vitest one. The plan may reorder 3 and 4 if the trial shows Vitest 5 cannot install beside `@types/node` 12, and says so. Lint, unit and both `tsc` programs pass at each.

## Gates

**Slice character:** Mechanical — six development-tool versions move and no runtime code ships; no foundation in the skill's table. It differs from slice 5 in one way the gates reflect: the tools that move are the ones K1 and K7 measure with.
**Pause at:** After plan, after verification, and at the end.
At other phase boundaries, report progress and continue automatically through implementation, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- the result of D15 item 5's test, and what follows from it. Passed: the merge command block alone, with no version bump, no deploy and no soak, and the note that slice 5's and this slice's commits reach production with the next slice that deploys. Failed: D19's host command block (`node -v` at 22.22.3 or later, `npm ci`, an empty `git status --porcelain`, then the release and `npm run deploy:prod`), the post-deploy checks of D15 item 2, and that the deploy waits for slice 4's soak (D15 item 1);
- the Mac's part: `npm ci` before its next build or Cypress run, which downloads the Cypress 16 binary, and Acceptance 12's two lines;
- whether slice 4's soak has passed, from the codebase notes;
- what slice 7 inherits: the Cypress, Vitest and knip baselines as measured under the new tools, the browser Gap 4 pinned, and how a spec reads a credential;
- that slices 7 and 10 do not depend on this one.

This repo merges locally and has no pull requests. The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-5.md` for the plan's shape: versions frozen with a cutoff, the dated K8 list, the lock-sources and `npm audit` tables, and the nothing-to-deploy test. `docs/plans/dependency-upgrade-slice-4.md` for a version move that touches a spec. `docs/architecture/reviews/2026-12-16-slice-5-insgt-ops.md` for the review record.
