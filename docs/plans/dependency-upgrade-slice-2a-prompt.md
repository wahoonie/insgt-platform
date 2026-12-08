# Dependency upgrade — slice 2a: ESLint flat config

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v11 or later) §1.3, §3.2, §3.3, §4 D9 (as v7 splits it), D14, D15 items 1 and 5, D19, D22, §5 (the temporary holds), §6.0, §6.1 row 2a, §7.5 OD18; and `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 compare against (*Baselines slice 3 reproduces*; this slice reproduces them first). Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `insgt-ops-angular-developer`. Read ESLint's and angular-eslint's own documentation for flat config at the installed versions (ESLint 9.39.3, angular-eslint 21.4.0), not from memory.

## Scope

1. D9: `.eslintrc.json` becomes `eslint.config.js`, and `.eslintrc.json` is deleted in the same commit. Every rule, severity and option that applies to a `.ts` file, an `.html` file and an inline template today applies after, and nothing else does.
2. The comments carry over with their rules: `prefer-inject` (§1.3), `prefer-control-flow` (D9, D18) and the class-suffix explanation.
3. `angular.json`'s lint target, only if the builder needs a change to read the new file (Gap 2).
4. `knip.jsonc`'s `@typescript-eslint/parser` entry and its comment, which describe how the legacy config loads the parser; and any entry Gap 1's answer needs.
5. D15 item 5: the nothing-to-deploy test, parts (a)–(c), with production's commit `de3a8014` as the other build. It also pins that item's `UNVERIFIED`: how much of `package.json` the bundle takes.
6. Write-back beyond the skill's own:
   - `insgt-ops/CLAUDE.md` where it names `.eslintrc.json` (`:36`);
   - the codebase notes' *Baselines slice 3 reproduces*, whose lint row cites `.eslintrc.json` lines and a counting method (Gap 4);
   - a draft of the one `insgt-ops-angular-developer` line that names `.eslintrc.json`, shown to the engineer and not written without approval (D20).

## Out of scope — do not touch

1. Every version: angular-eslint stays 21.4.0, ESLint 9.39.3, `@typescript-eslint/parser` as installed (8.68.0; slice 5 moves it). angular-eslint 22 and `prefer-on-push-component-change-detection` are slice 3; ESLint 10 is slice 5. A package added under Gap 1 is the one exception, and only as the engineer answers it at the plan gate.
2. Any rule added, removed, or changed in severity or options, including ones the flat-config templates suggest: `eslint.configs.recommended`, `tseslint.configs.recommended`, `tseslint.configs.stylistic`, the template accessibility config.
3. Modernising parser settings (`projectService` in place of `project`, dropping a key) unless Gap 3 shows the key has no effect and the plan names it.
4. Fixing a lint finding by editing `src`. No file under `src` or `cypress` changes in this slice.
5. `prefer-inject` and `prefer-control-flow` turned on; the `inject()` and control-flow migrations (§1.3, slice 10).
6. The `version` in `package.json` (D15 item 5 (a)), the lockfile unless Gap 1's answer adds a package, `overrides`, `scripts/rehearse-update.mjs` and its specs, `DEPLOY.md`, the codebase notes' *Found, not fixed* lists, and writing to any skill file.
7. The two files modified in the insgt-ops tree on 2026-12-08 (`.claude/skills/insgt-ops-angular-developer/SKILL.md`, `DEPLOY.md`), if they are still uncommitted at the start: they are the engineer's, recorded in the run record and never staged.

## Prerequisites

1. Slice 2 merged: insgt-ops `main` at `de3a8014` (9.72.0) or a descendant, and production on `de3a8014` (release `1796754608`; codebase notes, *Slice 2's deploy*). Slice 2's soak gates a deploy of this slice, if it has one, not its start (D15 item 1).
2. The tree clean at the start apart from Out of scope 7, `package-lock.json` included. Start with `npm ci`; run `git status --short package-lock.json` after every npm command (K2).
3. Slice 2's results reproduced before the first change (*Baselines slice 3 reproduces*): lint exit 0 with 0 findings over 945 `.ts` and 242 `.html`, and the planted pair failing on an rsync copy; 654 unit tests in 44 files; `build:prod` exit 0 at 2.77 MB initial with 10 warnings; K2 and K3 as recorded. A different result is a STOP.
4. The "before" of Acceptance 1 and 2 captured on that tree, before any change.

## Acceptance

1. `eslint --print-config`, before and after, for one `.ts` file with an inline template, that template's virtual path (`<that file>/0_<any name>.html`) and one `.html` file: the same rules at the same severities with the same options, compared as Gap 3 pins. The "after" config for the `.ts` file names the inline-template processor. The "before" one cannot, since `--print-config` leaves `processor` out under eslintrc (Gap 3), so the proof that the processor runs before the conversion is Acceptance 2's third planted violation.
2. §6.0 K1, lint: `npm run lint` exit 0 with 0 findings over 945 `.ts` and 242 `.html`, counted as Gap 4 pins. On an rsync copy the planted pair still fails it, both rules named, and so does a third planted violation, `@angular-eslint/template/no-negated-async` in an inline template. All three are shown failing before the conversion as well.
3. With `prefer-inject` on: 839 findings, all that rule. With `prefer-control-flow` on: 1102. Each taken on an rsync copy at the final HEAD, equal to the recorded counts.
4. `.eslintrc.json` is gone, `eslint.config.js` exists, and `git grep -n -F eslintrc` in insgt-ops lists only `docs/angular-upgrade-assessment.md`, `package-lock.json`'s entries for `@eslint/eslintrc` (ESLint's own dependency, there before and after) and lines the plan names.
5. §6.0 K1, the rest: 654 unit tests; `build:prod` exit 0 with the recorded 10 warnings; Cypress no lower than 67 specs and 496 tests, the `floorplan-list.cy.ts` race read under K1 v10.
6. §6.0 K2, K3 and K4 as recorded. If a package was added: `npm ls --all` exit 0, a non-forced reinstall leaving the lock byte-identical, `npm ci` on an rsync copy, and K8's dated list for every lock entry added or changed.
7. D15 item 5: the `diff -r` of the two `dist/` directories without `ngsw.json`, and the two `ngsw.json` files with `timestamp` removed, both empty, the output kept as evidence; or the failing part named, and the slice handed off as one that is bumped, deployed and soaked. Either way the `UNVERIFIED` about `package.json` is answered with the grep D15 names.
8. `git diff --stat <base>..HEAD` lists no file under `src` or `cypress`.
9. Engineer's: §6.0 K6. Row 2a has no watch item. The session prepares Acceptance 7's output as the evidence, and the map URL in case the test fails; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. **Where the recommended configs come from — the engineer's decision at the plan gate.** D9 says "changing no version", and D15 item 5 notes the test may fail "if its conversion adds a package". Starting evidence, 2026-12-08, to confirm: `@angular-eslint/eslint-plugin` 21.4.0 and `eslint-plugin-template` 21.4.0 ship only legacy JSON configs (`dist/configs/*.json`). The flat ones are in the umbrella package `angular-eslint`, which is not installed; 21.4.0 peers `typescript-eslint ^8.0.0`, also not installed, and `typescript-eslint` pins `@typescript-eslint/parser` to its own exact version (8.74.0 would move the parser, which is slice 5's; 8.68.0 would not). The plan brings each route with a trial on an rsync copy and what slice 3 inherits from it:
   - (a) add `angular-eslint` 21.4.0 and a `typescript-eslint`, as caret ranges (D14), with K8's dates, each named at its exact version in the one install command. Starting evidence, a scratch project at this slice's versions, 2026-12-08, to confirm on the copy: with `angular-eslint@21.4.0` named alone, npm added the newest `typescript-eslint` (8.75.0, published 2026-12-07) as its peer and moved the root `@typescript-eslint/parser` from 8.68.0 to 8.75.0; with `typescript-eslint@8.68.0` named beside it, one parser stayed at 8.68.0 and the lock gained, among others, `@typescript-eslint/eslint-plugin` and `@typescript-eslint/type-utils` 8.68.0 and `@angular-eslint/schematics` 21.4.0. The package takes only `parser` from `typescript-eslint` (`dist/index.js`), and its `tsRecommended` and `templateRecommended` hold the same 12 and 4 rules as the two legacy `recommended.json` files. `extends` in a flat config needs `defineConfig` from `eslint/config`, which ESLint 9.39.3 has. The plan also says what slice 5 inherits: `typescript-eslint` pins the parser, so from then on the two move together;
   - (b) no new package: a hand-written config over the five installed packages, with the recommended rule lists read from the plugins' own files. Starting evidence, to confirm (`npm pack`, read and not run): neither plugin's 22.8.0 tarball has a `dist/configs` directory. So the plan says whether the config loads the lists with `require`, which fails at slice 3, or carries a copy, which slice 3 can keep and which no longer follows the recommended set (22.8.0's adds `prefer-on-push-component-change-detection` and changes nothing else);
   - (c) `FlatCompat` from `@eslint/eslintrc` (in the tree as ESLint's dependency, not a direct one). angular-eslint 22 drops the legacy configs it would wrap, so slice 3 would rewrite the file; the plan may give that in place of a trial.
2. That both tools read flat config (D9's `UNVERIFIED`), and how `ng lint` selects the format. Starting evidence: the builder lists `eslint.config.js` among `supportedFlatConfigNames` (`node_modules/@angular-eslint/builder/dist/utils/eslint-utils.js:5–12`), chooses flat when one of those names exists at the workspace root (`dist/lint.impl.js:43`), and passes that to `loadESLint` as a boolean, which ESLint takes ahead of `ESLINT_USE_FLAT_CONFIG` (`node_modules/eslint/lib/api.js:34–35`); the `eslint` CLI does read the variable. On the scratch project of Gap 1 a leftover `.eslintrc.json` was ignored with no message, an unparseable one included. Under flat config the builder throws on four lint-target options, `eslintConfig` naming a legacy file, `ignorePath`, `resolvePluginsRelativeTo` and `reportUnusedDisableDirectives` (`eslint-utils.js:49–53`, `85–93`), and no longer passes `rulesdir` or `noEslintrc` (`111–120`). The plan shows what makes it choose flat (the file's presence, an option, an environment variable), and that a leftover `.eslintrc.json` is an error or ignored. Also the module format: `package.json` has no `type`, so `eslint.config.js` is CommonJS.
3. The comparison. The two formats print different shapes, so the plan names the two files, the "before" command (the ESLint 9 CLI needs `ESLINT_USE_FLAT_CONFIG=false` to read `.eslintrc.json`), and the normalisation that makes rules, severities and options comparable; the script is kept as evidence, not committed. It also gives the fate of every legacy key, each as carried, translated, or dropped with the proof it had no effect: `root`, `ignorePatterns: ["projects/**/*"]`, `parserOptions.project`, `createDefaultProgram`, the `*.ts` and `*.html` globs (flat config matches paths, not basenames), and `extends` order against the local `rules`. And every default that differs between the formats: ignored files, `linterOptions.reportUnusedDisableDirectives` (the repo has no `eslint-disable` comment under `src` or `cypress`: `git grep -c eslint-disable -- src cypress` prints nothing), `ecmaVersion` and `sourceType`. Starting evidence, the scratch project of Gap 1, to confirm: the two `rules` objects were equal once `off`, `warn` and `error` were mapped to 0, 1 and 2, with no other change, so the normalisation alters nothing else inside `rules`. Outside `rules` the shapes differ, and the plan lists each difference. The legacy output has no `processor` (`@eslint/eslintrc` drops it in `toCompatibleObjectAsConfigFileContent`, `lib/config-array/extracted-config.js`) and gives the parser as a path. The flat output gives the parser as `typescript-eslint/parser@8.68.0`, which Trap 5 can read, prints `parserOptions.project` as an object keyed `"0"`, and adds `linterOptions.reportUnusedDisableDirectives: 1`. `createDefaultProgram` and `ecmaVersion` appear nowhere under `node_modules/@typescript-eslint/{parser,typescript-estree,scope-manager}/dist` at 8.68.0. Flat config lints dot-files and dot-directories, which eslintrc ignored by default. With unmatched patterns not an error, as the builder sets it (`eslint-utils.js:70`), `files: ['*.ts']` carried over unchanged matched no file under `src`, and the run linted the `.html` files alone without complaint.
4. Counting examined files. The recorded method is `DEBUG=eslint:cli-engine npx ng lint`, a namespace of the legacy engine. The plan pins a method that works under flat config, shows it gives 945 and 242 on the "before" tree too, and the notes record it for slice 3. Starting evidence, the same scratch project, to confirm: no debug namespace serves both trees. The legacy engine logs `Lint <file>` under `eslint:cli-engine`, the flat one logs `File "<file>" linted in` under `eslint:eslint-helpers`, and each printed nothing under the other format. The `json` formatter gave the same count per extension under both, and the builder hands it every examined file, clean ones included (`dist/lint.impl.js:97–121`). Its `--output-file` is joined to the workspace root (`:135`), so that file lands in the tree.
5. Inline templates. How many `.ts` files have one, and that the third planted violation of Acceptance 2 is reported at the inline template, before and after.
6. D15 item 5: where the two clean builds are made (rsync copies or exports in the scratchpad, each with its own `npm ci`, same Node), and whether two builds of `de3a8014` alone are reproducible enough to compare. Starting evidence for the `UNVERIFIED`: both imports are named, `import { version } from '…/package.json'` (`src/app/app.component.ts:14`, `src/app/core/errors/error-reporter.ts:6`).
7. K7. §6.0 lists it for every slice, and OD16 names slices 1–3 for `--from`. Proposed: nothing runs if Acceptance 7 passes, since no build reaches staff; if it fails, `node scripts/rehearse-update.mjs --from de3a8014` with the reverse case, at the final HEAD. The plan states it for the engineer to confirm at the gate.
8. `npm run knip`: its output on the "before" tree and at the final HEAD, and the entries Scope 4 changes.

## Traps for the review

1. A rule, severity or option that differs between the two `--print-config` outputs and is explained instead of fixed; a comparison that normalises a real difference away.
2. The inline-template processor dropped: lint still exits 0 over 945 and 242 without it.
3. A lint run that examines fewer files and exits 0; a glob that matches nothing; `src` files newly ignored.
4. A `tseslint.configs.recommended`, `tseslint.configs.stylistic` or `eslint.configs.recommended` layer the legacy config did not have, added and then silenced rule by rule. `angular.configs.tsRecommended` is not one of these: it is the flat form of `plugin:@angular-eslint/recommended`.
5. A package or version beyond what the engineer answered in Gap 1; a widened range; `@typescript-eslint/parser` moved, or a second copy of it in the tree; a lock diff touching a package Gap 1 does not explain.
6. `.eslintrc.json` kept beside the new file, or `ESLINT_USE_FLAT_CONFIG` set in a script to choose between them.
7. A `version` bump before Acceptance 7 is taken, or the comparison made against a build that is not a clean `de3a8014`.
8. A comment's citation lost or reworded so that §1.3, D9 or D18 can no longer be found from the config.

## Commit sketch

1. `build: add the flat config packages`, only if Gap 1's answer is (a).
2. `build: convert the eslint config to flat config` — the new file, `.eslintrc.json` deleted, `angular.json` if Scope 3 applies.
3. `chore: update knip's note on the eslint parser`.
4. `docs: name eslint.config.js in the repo instructions`.

## Gates

**Slice character:** Mechanical — a config format changes and no rule does; no runtime code, and no foundation in the skill's table.
**Pause at:** After plan and at the end.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- the result of D15 item 5's test, and what follows from it. Passed: the merge command block alone, with no version bump, no deploy and no soak, and the note that these commits reach production with slice 3. Failed: D19's host command block, the post-deploy checks of D15 item 2, and that the deploy waits for slice 2's soak (D15 item 1);
- whether slice 2's soak has passed, from the codebase notes;
- that slice 3 is next, and what it inherits: the config's shape, the package route of Gap 1, and where its `prefer-on-push-component-change-detection` line goes.

This repo merges locally and has no pull requests. The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/plans/dependency-upgrade-slice-2.md` for the plan's shape and its trial log; `docs/architecture/reviews/2026-12-08-slice-2-insgt-ops.md` for the review record.
