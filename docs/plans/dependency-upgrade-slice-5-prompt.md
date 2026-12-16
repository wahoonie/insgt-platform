# Dependency upgrade — slice 5: ESLint 10 and the typescript-eslint parser

**Repo:** `insgt-ops`. No implementation changes elsewhere. The plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Branches:** insgt-ops `chore/dependency-upgrade-slice-5`, cut from `main` (`9b0e1474` or a descendant). Platform `docs/dependency-upgrade-slice-5`, cut from `main` (`8951da9` or a descendant, which carries design v20); this prompt is committed there with the plan. Each base is the `main` commit at the cut, recorded in the run record with its `git status --porcelain`.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo) v20 or later: §1.2; §1.3's two lint-rule rows; §3.3's rows for `@typescript-eslint/parser`, `@angular-eslint/*` 22.8.0 and `eslint` 10.16.0; D3's rule against forced installs; D9 as v7 splits it, with v12's two bullets; D14; D15 items 1 and 5; D19; D22; §5's temporary-hold paragraph; §6.0 K1 (as v12 and v17 read), K2–K4 and K6–K8; §6.1's row 5; §6.7's A5 rule; §8's `UNVERIFIED` line for `@angular-eslint/builder` 22. Also `docs/architecture/dependency-upgrade-codebase-notes.md`: *Baselines slice 5 reproduces*, *What slice 2a changed* with *How slice 3 compares the configs*, *What slice 3 changed*, *The lockfile*, *Build comparisons and the shell*, *Found, not fixed (slice 2a)* and *(slice 2b)*, and *Slice 4's deploy*. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `insgt-ops-angular-developer`. Read these at the versions taken, not from memory: eslint.org's *Migrate to v10.x* guide in full, ESLint's release notes from 10.0.0 to the version taken, and typescript-eslint's release notes from 8.68.0 to the version taken.

## Scope

1. D9 as a floor (D22): `eslint` from 9.39.3 to 10.x, the `^9.28.0` specifier becoming the caret of the version taken.
2. D9 as a floor (D22): `@typescript-eslint/parser` from 8.68.0 to 8.74.0 or the newest 8.x K8 admits, the `^8.33.1` specifier becoming the caret of the version taken.
3. `eslint.config.js`, only where ESLint 10 or the new parser requires a change (Gap 3). Every rule, severity and option that applies to a `.ts` file, an `.html` file and an inline template today applies after, and nothing else does.
4. D15 item 5: the nothing-to-deploy test, parts (a)–(c), with production's commit `9b0e1474` as the other build.
5. Write-back beyond the skill's own: §5's hold on ESLint 9 closed; §8's `UNVERIFIED` about the builder answered from Gap 3; D9's open choice recorded as Gap 2 answers it; the codebase notes' *Baselines slice 6 reproduces*, with the lint row's counting method as it stands under ESLint 10.

## Out of scope — do not touch

1. The five `@angular-eslint/*` packages (22.8.0 stays), TypeScript, Angular, and every package another slice owns: Cypress, Vitest, jsdom, `@types/node`, dotenv and knip (slice 6); Tailwind (slice 7); slices 8 and 9's packages.
2. Any rule added, removed, or changed in severity or options: `@eslint/js`'s recommended config, `tseslint.configs.*`, the template accessibility config. The umbrella packages `angular-eslint` and `typescript-eslint` (Gap 2).
3. `prefer-inject`, `prefer-on-push-component-change-detection` and `prefer-control-flow` turned on (§1.3, D18). Fixing a finding by editing source: no file under `src` or `cypress` changes in this slice.
4. Modernising parser settings (`projectService` in place of `project`), unless the version taken no longer reads the key and the plan shows it.
5. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, any `overrides` change beyond K4's.
6. The `version` in `package.json` (D15 item 5 (a)), `scripts/rehearse-update.mjs` and its specs, the deploy scripts, `DEPLOY.md`, the codebase notes' *Found, not fixed* lists, the platform `CLAUDE.md`, and any skill file.

## Prerequisites

1. Slice 4 merged and deployed: insgt-ops `main` at `9b0e1474` (9.75.0, release `1797429162`) or a descendant, and `npm ls eslint @typescript-eslint/parser @angular-eslint/builder` printing 9.39.3, 8.68.0 and 22.8.0. Slice 4's soak is open. It gates a deploy of this slice, if it has one, not its start (D15 item 1), and the handoff says whether it has passed. If slice 4 changes after the cut, by a fix or a rollback, this slice rebases under D15 item 1.
2. A clean tree, `package-lock.json` included. Start with `npm ci`, with `bin/dev` stopped or on a copy (*Found, not fixed (slice 2b)*). Run `git status --short package-lock.json` after every npm command (K2). A changed lock is restored with `git checkout -- package-lock.json && npm ci`, never repaired. Every real-tree production build runs as `CI=true npm run build:prod`.
3. The baselines reproduced at the base before the first change (*Baselines slice 5 reproduces*, recorded at `1641796b`; `main` adds only `Release 9.75.0`, which changes `version` alone):
   - Lint: exit 0 with 0 findings over 951 `.ts` and 242 `.html`. The planted trio fails it on an rsync copy.
   - Unit: 49 files and 698 tests. Both `tsc` programs exit 0.
   - Build: exit 0 at 2.80 MB initial, with 10 warnings. K2, K3 and K4 as recorded.
   - Cypress: 70 specs and 512 tests, `floorplan-list.cy.ts` read as K1 v17 reads it.

   A different result is a STOP.
4. The "before" of Acceptance 2, 3 and 8 captured on that tree, before any change.

## Acceptance

1. `npm ls eslint @typescript-eslint/parser @typescript-eslint/utils @angular-eslint/builder typescript` prints the versions frozen at the plan gate. There is one `eslint`. angular-eslint and TypeScript are unchanged, and the `@typescript-eslint/*` copies in the tree are the ones the plan's trial recorded (Gap 1).
2. `eslint --print-config`, before and after, for `src/app/shared/go-back.component.ts`, its inline template's virtual path and `src/app/app.component.html`: the same rules at the same severities with the same options, read under §6.7's A5 rule and compared as Gap 3 pins. The comparison also reads `plugins` as a set, `linterOptions`, the processor and the parser's name (*How slice 3 compares the configs*).
3. §6.0 K1, lint, counted as v12 reads:
   - `npm run lint` exit 0 with 0 findings over 951 `.ts` and 242 `.html`.
   - On an rsync copy the planted trio fails it with all three rules named, and the planted dot-file run stays at 951 and 242.
   - With `prefer-inject` on, with `prefer-on-push-component-change-detection` on and with `prefer-control-flow` on, each alone on a copy: the finding count at the final HEAD equals the count taken at the base. The recorded 839 and 1102 predate slices 2b to 4, so the base's counts are the reference.
4. §6.0 K1, the rest: 698 unit tests in 49 files; both `tsc` programs exit 0; `CI=true npm run build:prod` exit 0 with the recorded 10 warnings; Cypress at 70 specs and 512 tests, every one passing.
5. §6.0 K2: `npm ls --all` exit 0 with no `invalid` or `missing`; a non-forced reinstall leaves the lock byte-identical; `npm ci` exit 0 on an rsync copy. K3 as recorded. K4 for `@types/node`.
6. §6.0 K8: every lock entry the slice adds or changes, dated, each seven days or older at install, or covered by an override the engineer gave in chat. The entries that leave the lock are listed beside them.
7. D15 item 5: the `diff -r` of the two `dist/` directories without `ngsw.json`, and the two `ngsw.json` files with `timestamp` removed, both empty, the output kept as evidence; or the failing part named, and the slice handed off as one that is bumped, deployed and soaked.
8. `npm run knip` prints the same at the base and at the final HEAD, or each difference is named in the plan.
9. `git diff --stat <base>..HEAD` lists `package.json`, `package-lock.json`, and `eslint.config.js` or `knip.jsonc` only where a gap answer names the change. It lists no file under `src` or `cypress`.
10. Engineer's: §6.0 K6. Row 5 has no watch item. The session prepares Acceptance 7's output as the evidence, and the map URL in case the test fails; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **D22: the versions, frozen at the plan gate with a cutoff.** From `npm view <pkg> time` on 2026-12-16, to confirm on the plan day:
   - `eslint` 10.16.0, published 2026-11-27T16:23Z; 10.17.0, 2026-12-11T19:40Z, which K8 admits from 2026-12-18T19:40Z.
   - `@typescript-eslint/parser` 8.74.0, 2026-11-23; 8.75.0, 2026-12-07T17:06Z, admitted today; 8.76.0, 2026-12-14T17:07Z, admitted from 2026-12-21T17:07Z. Each peers `eslint ^8.57.0 || ^9.0.0 || ^10.0.0` and `typescript >=4.8.4 <6.1.0`.
   - The five angular-eslint packages and `@angular-eslint/utils` at 22.8.0 peer `eslint ^9.0.0 || ^10.0.0`; `@typescript-eslint/utils` 8.74.0 admits 10 too. No lock entry peers ESLint 9 alone.
   - ESLint 10.16.0's own dependencies move with it, and the plan dates each one it resolves: among them `espree ^11.2.0` (10.4.0 today), `eslint-scope ^9.1.2` (8.4.0), `@eslint/core ^1.2.1` (0.17.0), `@eslint/plugin-kit ^0.7.3`, `@eslint/config-array ^0.23.7`, `@eslint/config-helpers ^0.7.0` and `minimatch ^11.0.5`. Its dependency list names neither `@eslint/eslintrc` nor `@eslint/js`, both in the lock today; the plan shows whether they leave.
   - The tree holds two `@typescript-eslint` sets: the parser's own nested 8.68.0 copies, and the hoisted 8.74.0 set under `@typescript-eslint/utils`, which angular-eslint brings as `^8.0.0`. *Answered by the engineer, 2026-12-16:* the install names only the parser, and the transitive set stays wherever that non-forced install leaves it. The plan shows what it leaves, with the number of `typescript-estree` copies, as a record.
   - Whether one non-forced `npm install --before=<cutoff>` takes both packages, or two do.
2. **D9's open choice — answered by the engineer, 2026-12-16: the hand-written config stays.** v12 left it to this prompt: adopt `angular-eslint` with `typescript-eslint` and drop the four direct packages they bring, or keep the hand-written config over the installed packages. The slice keeps it, so it changes two versions and no config structure, Acceptance 2 compares one variable, and the copied lists keep D9 v12's plain diff against upstream. Neither umbrella package is installed. Nothing is left for the plan to pin here; the write-back records the answer in D9.
3. **ESLint 9.39.3 → 10.x, against what this repo relies on.** The plan lists every breaking-change line of the migration guide and marks each *applies* or *does not apply*, with its grep. Besides those lines:
   - How `ng lint` reaches the config. Starting evidence, to confirm with a run: the 22.8.0 builder imports `ESLint` from `eslint` and constructs it with plain options, with no flat-or-legacy switch left (`node_modules/@angular-eslint/builder/dist/utils/eslint-utils.js:37–38`, `:55–110`); `angular.json`'s lint target sets only `lintFilePatterns`. This answers §8's `UNVERIFIED`.
   - Every key `eslint.config.js` sets, as ESLint 10 reads it: the global `ignores` with `'**/.*'`, `linterOptions.reportUnusedDisableDirectives: 'off'`, `languageOptions.sourceType`, `parserOptions.project`, the two plugin registrations and the inline-template processor; and every default that differs between 9 and 10.
   - The comparison: `--print-config`'s shape under 10, and the normalisation that makes the two outputs comparable without altering anything inside `rules`. The script is kept as evidence, not committed.
   - That `npx ng lint --format json` still lists every examined file, clean ones included.
   - Directive comments. `git grep -n -E 'eslint-(disable|enable|env)' -- src cypress scripts` prints nothing on 2026-12-16.
   - The parser from 8.68.0 to the version taken: that it still reads `parserOptions.project` with TypeScript 6.0.3, and any AST or scope change an angular-eslint rule depends on.
4. **That the rules still fire.** Exit 0 with 0 findings is also what a rule that silently stopped reporting gives. Acceptance 3's three counts with a rule turned on, and the planted trio, are the proof; the plan names the copies and takes the base's counts before any install.
5. **D15 item 5.** Where the two clean builds are made: two exports on the container's own filesystem, each with its own `npm ci`, on one Node (*Build comparisons and the shell*). v12 found the bundle takes only `version` from `package.json`, so the test is expected to pass; the plan says so as an expectation, not a result.
6. **K7 — answered by the engineer, 2026-12-16,** as slice 2a's Q2: nothing runs if Acceptance 7 passes, since no build reaches staff. If it fails: `node scripts/rehearse-update.mjs --from 9b0e1474` and `error-report`, with no prefix, at the final HEAD.
7. **knip.** 6.32.2 stays (slice 6). The plan shows whether it reads `eslint.config.js` or ESLint's packages in a way the bump changes, from Acceptance 8's two outputs.

## Traps for the review

1. A rule, severity or option that differs between the two `--print-config` outputs and is explained instead of fixed, outside A5's two kinds; a normalisation that hides a real difference.
2. A lint run that examines fewer files and exits 0: the inline-template processor dropped, the `'**/.*'` ignore lost or widened, a glob that matches nothing.
3. A recommended layer the config did not have, added and then silenced rule by rule; a rule turned off, or an `eslint-disable` comment added, to reach 0 findings.
4. A package or version outside the frozen list; angular-eslint moved; an umbrella package; a `@typescript-eslint/*` package other than the parser named in an install (Gap 1); a second `eslint` in the tree; a lock diff outside `eslint`, the parser and what they bring or drop; a lock entry younger than seven days without the engineer's override (K8).
5. A `.eslintrc*` file, `ESLINT_USE_FLAT_CONFIG` in a script, or `@eslint/eslintrc` or `FlatCompat` brought in as a direct dependency.
6. A `version` bump before Acceptance 7 is taken; the comparison made against a build that is not a clean `9b0e1474`, or made in the Mac-mounted tree.
7. A config comment's citation lost or reworded so that §1.3, D9, D18 or an upstream source file can no longer be found from `eslint.config.js`.

## Commit sketch

1. `build: move eslint to 10`: the package, the lock, and whatever `eslint.config.js` change Gap 3 shows it needs.
2. `build: move the typescript-eslint parser to 8.7x`: the package and the lock.

The two bumps are separate commits so that a bisect tells a changed lint result under ESLint 10 from one under the new parser. Lint exits 0 at each.

## Gates

**Slice character:** Mechanical — two development-tool versions move, no rule changes and no runtime code ships; no foundation in the skill's table.
**Pause at:** After plan and at the end.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- the result of D15 item 5's test, and what follows from it. Passed: the merge command block alone, with no version bump, no deploy and no soak, and the note that these commits reach production with the next slice that deploys. Failed: D19's host command block (`node -v` at 22.22.3 or later, `npm ci`, an empty `git status --porcelain`, then the release and `npm run deploy:prod`), the post-deploy checks of D15 item 2, and that the deploy waits for slice 4's soak (D15 item 1);
- whether slice 4's soak has passed, from the codebase notes, and that its post-deploy check 6 and K6 smoke were not recorded at v20;
- what slice 6 inherits: the lint baseline and its counting method under ESLint 10, and the answer to Gap 2;
- that slices 6, 7 and 10 do not depend on this one.

This repo merges locally and has no pull requests. The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-2a.md` for the plan's shape: the `--print-config` comparison, the planted runs and the nothing-to-deploy test. `docs/plans/dependency-upgrade-slice-4.md` for a version move by non-forced install with a dated K8 list. `docs/architecture/reviews/2026-12-08-slice-2a-insgt-ops.md` for the review record.
