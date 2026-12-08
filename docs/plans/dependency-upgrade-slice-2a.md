# Dependency upgrade — slice 2a: ESLint flat config

**Prompt:** `docs/plans/dependency-upgrade-slice-2a-prompt.md` · **Contract:** `docs/architecture/dependency-upgrade.md` v11
**Repo:** insgt-ops, base `main` @ `d601df21` (9.72.0; `de3a8014` plus two docs commits). Branch to cut: `chore/dependency-upgrade-slice-2a`.
**Status:** approved at the plan gate on 2026-12-08 (at sha256 `5d3c2410…`), with the engineer's answers to Q1–Q4 folded in below (*Answered at the plan gate*). Route (b): no package is added. Every trial ran on copies in the scratchpad.
**Evidence:** `/tmp/slice-dependency-upgrade-slice-2a/evidence/` (`E/` below). Trial copies and scripts: `/tmp/claude-1000/-workspace/423b9bf8-032b-41e1-9e50-12cd4e4af393/scratchpad/` (`S/` below).

## Scope and out of scope

As the prompt gives them (S1–S6, Out of scope 1–7). Out of scope 7 no longer applies: both files were committed (`76b34a3d`, `d601df21`) and the tree is clean.

## Phase 0 — survey

### Prerequisites — checked

| # | Prerequisite | Result |
| :-- | :-- | :-- |
| 1 | `main` at `de3a8014` or a descendant; production on `de3a8014` | `main` is `d601df21`, two docs commits past `de3a8014` (`git log --oneline -3 main`). Production per the codebase notes, *Slice 2's deploy* |
| 2 | Tree clean; `npm ci` | `git status --porcelain` empty before and after `npm ci` (954 packages, exit 0). Lock `dfa1332e…` |
| 3 | Lint | exit 0, 0 findings, 945 `.ts` and 242 `.html`, by both counting methods (`E/01`, `E/02`) |
| 3 | Planted pair | exit 1 on a copy, both rules named, and the third (inline template) with them (`E/06`) |
| 3 | Unit | 44 files, 654 tests, exit 0 (`E/03`) |
| 3 | Build | **`npm run build:prod` exits 139 (segmentation fault) in the real tree, twice** (`E/04-build-before.txt`, `-run2`). With the persistent cache off (`CI=true npm run build:prod`) it exits 0 at 2.77 MB with 10 warnings (`E/04-build-before-nocache.txt`), and on a scratch copy with no `.angular/` the plain command does the same (`E/04-build-copy.txt`). See F1 and Q4 |
| 3 | K2 | `npm ls --all` exit 0, no `invalid` or `missing`; a non-forced reinstall and `npm ci` on a copy both leave the lock at `dfa1332e…` (`E/17`) |
| 3 | K3 | four control files at the root, no `dist/browser/`, 0 inline scripts, the one `onload` handler, 9 unhashed files |
| 4 | "Before" captured | `E/05-print-before-{ts,inline,html}.json`; `E/06-planted-before.txt` |

### Fresh facts the plan rests on

- **F1. The Angular build cache in the real tree crashes the container's build.** `.angular/cache/21.2.31/insight-ops/angular-compiler.db` was created by the container on 2026-12-08 14:24 UTC, and the Mac built from the same directory at 18:30 UTC for the deploy. No out-of-memory kill is recorded (`/sys/fs/cgroup/memory.events`: `oom_kill 0`). The build passes whenever that cache is not read. *Inference, not shown:* the two operating systems' builds do not share that database safely. `@angular/build` turns the cache off when `CI` is `true` (`node_modules/@angular/build/src/utils/normalize-cache.js:26–35`).
- **F2. The builder chooses the format by file presence.** `useFlatConfig` is true when one of six names exists at the workspace root (`node_modules/@angular-eslint/builder/dist/lint.impl.js:43`, `dist/utils/eslint-utils.js:5–12`). The lint target sets only `lintFilePatterns` (`angular.json:108–116`), so none of the options the builder rejects under flat config is in use. Scope 3 needs no change.
- **F3. A leftover `.eslintrc.json` is ignored without a message,** an unparseable one included: lint ran over 945 and 242 files with 0 findings and exit 0 (`E/10-a-leftover-eslintrc.stdout`). Acceptance 4's grep is therefore the only guard.
- **F4. `files: ['*.ts']` carried over unchanged lints no TypeScript file and exits 0:** 242 `.html` files and nothing else (`E/10-a-basename-glob.stdout`). The builder sets `errorOnUnmatchedPattern: false` (`eslint-utils.js:70`).
- **F5. The legacy resolved config** (`E/05`): 16 rules for a `.ts` file, 4 for an `.html` file and the same 4 for an inline template's virtual path. The `.ts` output has no `processor` key; the third planted violation shows the processor runs (`go-back.component.ts` 7:159, `E/06`).
- **F6. The installed plugins ship only legacy JSON configs** (`node_modules/@angular-eslint/eslint-plugin/dist/configs/recommended.json`, 12 rules; `eslint-plugin-template/dist/configs/recommended.json`, 4). `angular-eslint` 21.4.0's `tsRecommended` and `templateRecommended` hold the same 12 and 4 at the same severities (`S/trial-a/node_modules/angular-eslint/dist/configs/`). In 22.8.0 neither plugin tarball has a `dist/configs` directory, and `angular-eslint` 22.8.0's `tsRecommended` adds `prefer-on-push-component-change-detection` and changes nothing else (`npm pack`, read and not run; `S/pack22/`).
- **F7. Counting.** `npx ng lint --format json` on standard output lists every examined file, clean ones included (`lint.impl.js:97–121`). Counted by extension it gives 945 and 242 on the legacy tree, equal to the `DEBUG=eslint:cli-engine` count taken in the same run (`E/02`), and 945 and 242 under flat config, equal to the `DEBUG=eslint:eslint-helpers` count (`E/10-a-clean.stdout`, `E/10-a-debug.stderr`).
- **F8. Five `.ts` files have an inline template** (`git grep -l -E "\btemplate:" -- 'src/**/*.ts'`): `core/app-base.component.ts`, `core/toast/toast.component.ts`, `shared/go-back.component.ts`, `shared/search-form.component.ts`, `shared/ui/page-header.component.ts`.
- **F9. The bundle takes only `version` from `package.json`.** `dist/main-VGEL7QDK.js` holds `var Sr="9.72.0"`; `grep -l -F '@angular-eslint/builder' dist/*.js` lists nothing (exit 1). The one `devDependencies` string in `dist/` is Uppy's own manifest inside `chunk-BL3K3PPY.js`. This answers D15 item 5's `UNVERIFIED`: a `devDependencies` edit does not change the bundle.
- **F10. Builds of one commit are reproducible here, on one filesystem.** Three builds in the scratchpad (the base copy and both trial copies) are identical file for file, and their `ngsw.json` files are equal without `timestamp` (`E/14-compare-base-trial-{a,b}.txt`). The real tree's build differs from the scratch copy's in one file, `3rdpartylicenses.txt`: the copy lacks the license text of `retry`, `p-retry`, `is-network-error` and `qrcode`. *Inference:* their license files have lower-case names, found on the Mac's case-insensitive mount and not on the container's own filesystem. Every hashed file is the same.
- **F11. knip's baseline** (`E/13`): exit 1 with 125 unused files, 94 exports, 5 types, 109 enum members and one configuration hint (`postcss`). No dependency finding.
- **F12. The class-suffix comment's second paragraph is no longer true.** `.eslintrc.json` says both suffix rules are `"error"` in the recommended config. Neither is in the 12 rules of F6 (angular-eslint 20 removed them; design §6.2).
- **F13. In this shell `find` is a function.** K3's unhashed-file check lists every file through it, `-regextype posix-basic` included, and the nine files with `command find`. The plan's K3 uses `command find`.

### What the survey changes

Nothing in the prompt's scope. Two things go to the engineer: F1 (Q4) and F12 (Q3).

## Phase 1 — plan

### Gaps pinned

**Gap 1 — where the recommended configs come from. Answered (Q1): route (b).** The config is hand-written over the five installed packages, with the 12 and 4 recommended rules copied into it. No package is added, `package.json` and the lock do not change, and Acceptance 6's package proofs and K8's list do not apply. The comparison as it was put to the engineer follows. Both trialled routes give the same resolved rules as the legacy config, the same lint results and a `dist/` identical to the base build's.

| | (a) add `angular-eslint` and `typescript-eslint` | (b) hand-written, no new package | (c) `FlatCompat` |
| :-- | :-- | :-- | :-- |
| Trial | `S/trial-a`, `S/eslint.config.a.js` | `S/trial-b/eslint.config.js` | not trialled |
| `package.json` | two new `devDependencies`: `^21.4.0`, `^8.68.0` | unchanged | `@eslint/eslintrc` as a new direct dependency |
| Lock | 31 entries added, 2 removed, 1 changed. `@typescript-eslint/parser` stays one copy at 8.68.0. Three nested copies of the 8.68.0 typescript-eslint stack (under `typescript-eslint`, `eslint-plugin`, `type-utils`), because the root holds 8.74.0. **Root `semver` moves 7.7.1 → 7.8.6**: the new 8.68.0 `typescript-estree` copies want `^7.7.3`, and 13 other packages now resolve to it. Newest entry: `@angular-devkit/core` 21.2.31, published 2026-11-23 (K8) | unchanged | one entry promoted |
| Tree proofs | `npm ls --all` exit 0; reinstall and `npm ci` on a copy leave the lock at `4d5af67b…` (`E/07`, `E/15`) | not needed | — |
| Recommended rules | follow upstream: `extends: [angular.configs.tsRecommended]` | a copy of the 12 and 4 rules in the file | follow upstream until 22 |
| knip | reports the three `@angular-eslint` plugin and parser packages as unused `devDependencies`, and the parser too without its entry: the config imports only the umbrella. Four `ignoreDependencies` entries | cleaner than today: the parser entry can go, and the output equals the baseline (`E/16`) | — |
| Slice 3 inherits | `angular-eslint` joins the `ng update` group at 22.8.0; `prefer-on-push-component-change-detection` arrives as an error and D9's `"off"` line is needed, as designed | the copied list does not gain the rule, so D9's line is a no-op; someone has to compare the list with upstream's at each bump | a rewrite: 22 drops the configs it wraps |
| Slice 5 inherits | `typescript-eslint` pins the parser, so the two move together to 8.74.0 and the nested copies collapse | the parser moves alone, as D9 says | — |

*The plan recommended (a); the engineer chose (b).* The engineer's reason: both routes give the same rules, lint results and `dist/`, and (a)'s gain is nil inside this programme. 22.8.0 changes the recommended set by one rule, which D9 turns off, and `@angular-eslint/schematics` 22.8.0 has no migration newer than v20. (c) is rejected: it adds a dependency to wrap files that slice 3 deletes. (a) was not installed in the real tree; its trial is kept as evidence (`E/07`, `E/15`).

*What (b) leaves to later slices, recorded at write-back in the design:*
- **Slice 3** compares each copied list with angular-eslint 22.8.0's `dist/configs/ts-recommended.js` and `template-recommended.js` (the plugin packages no longer ship `dist/configs` there, F6). The only difference is `prefer-on-push-component-change-detection`. Recorded for slice 3: it updates each copied list to 22.8.0's, so the list stays an exact copy of upstream's and the next comparison is a plain diff; that adds the rule at `error`. It adds D9's `"off"` line for it among the local rules, with a comment citing §1.3, as the `prefer-inject` line does; and it moves the source comments to the 22.8.0 files. Lint's findings then stay at 0, and §1.3's "turned off in slice 3" stays true.
- **Slice 5** may adopt `angular-eslint` with `typescript-eslint` at the parser's new version (8.74.0), where the four direct packages (`@angular-eslint/eslint-plugin`, `eslint-plugin-template`, `template-parser`, `@typescript-eslint/parser`) could be dropped in the same change. That is open there, not decided here.

**Gap 2 — both tools read flat config.** Confirmed (F2, F3; the trial lint runs under ESLint 9.39.3 and the 21.4.0 builder). Nothing selects the format but the file's presence: no option, no environment variable in any script. `eslint.config.js` is CommonJS, since `package.json` has no `type`. `.eslintrc.json` is deleted in the same commit.

**Gap 3 — the comparison.**

- *Files:* `src/app/shared/go-back.component.ts`; its inline template's virtual path, `src/app/shared/go-back.component.ts/0_inline-template-app-go-back.component-1.component.html`; `src/app/app.component.html`.
- *Before:* `ESLINT_USE_FLAT_CONFIG=false npx eslint --print-config <path>`. *After:* `npx eslint --print-config <path>`.
- *Normalisation:* `S/tools/normalise-print-config.mjs` prints `rules` with keys sorted and severity as a number; options are untouched and nothing else is read. `diff` of the two outputs must be empty for each path. On both trials it is (`E/09`, `E/11`).
- *Outside `rules`, legacy → flat, each expected and listed, not normalised:*

| Key | Legacy | Flat | Fate |
| :-- | :-- | :-- | :-- |
| `root: true` | present | none | Dropped. "Flat config files act as if `root: true` is set" (eslint.org v9 migration guide) |
| `ignorePatterns` | `projects/**/*` | global `ignores: ['projects/**/*']` | Translated. No `projects/` directory exists; the line costs nothing and keeps the meaning |
| `*.ts`, `*.html` | basename globs | `**/*.ts`, `**/*.html` | Translated (F4) |
| `parser` | a path | `typescript-eslint/parser@8.68.0`; `angular-eslint/template-parser@21.4.0` | Same packages; the version is what Trap 5 reads |
| `parserOptions.project` | `["tsconfig.json"]` | printed as `{"0":"tsconfig.json"}` | Carried as written |
| `createDefaultProgram: true` | present | absent | Dropped: the string is in no file under the parser's, `typescript-estree`'s or `scope-manager`'s `dist` at 8.68.0 (0 files each) |
| `ecmaVersion: 2020` | from the legacy `process-inline-templates` config | `2026`, flat config's default | Not carried: `ecmaVersion` is in no file of those three `dist` directories |
| `sourceType: module` | same source | `module` | Same |
| `plugins` on `.ts` | `["@angular-eslint", "@angular-eslint/template"]` | `["@", "@angular-eslint", "@angular-eslint/template"]` | `@` is ESLint's own core plugin, which flat config always lists. *Review round 1 (Codex finding 2):* the template plugin is registered for `.ts` files as the legacy config did. Without it, trial (b) printed `["@", "@angular-eslint"]`, and a `/* eslint-disable @angular-eslint/template/… */` comment in a component failed lint with "Definition for rule … was not found", where the legacy config passed it (`E/65`). The processor is the plugin's object, `processors['extract-inline-html']`. No template rule applies to a `.ts` file, before or after (F5) |
| `plugins` on `.html` and the inline template | `["@angular-eslint/template"]` | `["@", "@angular-eslint/template"]` (`E/11-print-b-{html,inline}.json`) | `@` as above |
| `processor` | not printed | `extract-inline-html`, as trial (b) prints it | F5; the planted violation is the "before" proof |
| `language` | none | `@/js` | Flat config's default language; the legacy format has no such key |
| `linterOptions.reportUnusedDisableDirectives` | off | default `warn` | **Set to `'off'`** in the config, with a comment, so the result is the legacy one. No `eslint-disable` comment exists under `src` or `cypress` today |
| Dot-files | ignored | linted by default | **Translated** (*review round 1, Codex finding 1*): the global `ignores` gains `'**/.*'`, with a comment, as the eslint.org v9 migration guide gives it. With a dot-file and a dot-directory planted under `src` on a copy, the legacy config examined 1187 files and the flat one without the pattern 1190 (`E/64`); with it, 1187. No `.ts` or `.html` dot-file is under `src` today (`find src -name '.*'`: four `.DS_Store`, one `.gitkeep`) |

- *`extends` order:* each copied list is its own config object, with the parser, plugin and processor, and the local `rules` follow in a second object with the same `files`. Flat config applies objects in order, so local lines win, as before. Two objects keep the copied list identical to its source file, which a merged object with duplicate keys would not.

**Gap 4 — counting.** `npx ng lint --format json > <file>`, counted by `S/tools/count-json.mjs` (files by extension, findings by rule). Standard output only; `--output-file` would write into the tree. It works on both formats (F7), and the notes record it for slice 3 with the flat debug namespace as the cross-check.

**Gap 5 — inline templates.** Five files (F8). The third planted violation is `<span *ngIf="!(plantedInline$ | async)"></span>` appended to `go-back.component.ts`'s template; it is reported at 7:159 as `@angular-eslint/template/no-negated-async` before, and under both trial configs (`E/06`, `E/10-a-planted.txt`, `E/12-b-planted.txt`).

**Gap 6 — D15 item 5.** Two exports in the scratchpad, on the container's own filesystem (F10): `git archive de3a8014` and `git archive <final HEAD>`, each with the repo's `.npmrc` copied in and its own `npm ci`, as `scripts/rehearse-update.mjs:183–193` does. Each is built with `npm run build:prod` on Node 22.23.5, with no `.angular/` present. `S/tools/compare-dist.sh` then runs `diff -r --exclude ngsw.json` and compares the two `ngsw.json` files without `timestamp`. The slice makes no version bump (part (a)). Expected: both empty, as on the trials.

**Gap 7 — K7. Confirmed (Q2):** nothing runs if Acceptance 7 passes. If it fails: `node scripts/rehearse-update.mjs --from de3a8014` with the reverse case at the final HEAD, built with `CI=true`.

**Gap 8 — knip.** Baseline in F11. Under (b) the config `require`s `@typescript-eslint/parser` by name, so knip sees it used and hints "Remove from ignoreDependencies" (`E/16-knip-trial-b.txt`). The entry and its two comment lines are deleted; the output at the final HEAD equals the baseline (`E/16-knip-trial-b-noentry.txt`, diff exit 0).

### Decisions beyond the gaps

1. The config's comments carry over word for word in the conversion commit (under (b) there are no flat names to substitute). The citations of §1.3, D9 and D18 are unchanged. The class-suffix comment's second paragraph is reworded in the commit after it (Q3).
2. No `// @ts-check` header and no other addition the legacy file did not have, with these exceptions: the `linterOptions` comment of Gap 3; (Q1) a comment above each copied list naming its source file and version and saying the list is compared with upstream's at each angular-eslint bump; and (review round 1) a one-line comment each on the `'**/.*'` ignore and on the template plugin registered for `.ts` files, saying the legacy config did the same.
3. Every real-tree build in this slice runs as `CI=true npm run build:prod` (Q4). The script is the repo's; the variable only turns the persistent cache off. Nothing deletes or writes to `.angular/cache`.
4. Platform commits (this plan, the prompt, the write-back) go on a platform branch cut from `docs/dependency-upgrade-slice-2`, which holds design v11 and is not yet in platform `main`.

### Approach, one unit of work per commit

| # | Unit | Red | Green | Deliberate break |
| :-- | :-- | :-- | :-- | :-- |
| 2 | The conversion | with `.eslintrc.json` gone and no new file, `npm run lint` fails | the new file: three `--print-config` diffs empty; 945 / 242 with 0 findings; three planted violations fail | (i) `files: ['*.ts']`: the count check must show 242 only. (ii) the `processor` line removed: the planted run must show 2 problems, not 3. (iii) one severity changed: the `.ts` diff must be non-empty. Each restored |
| 2b | The class-suffix note (Q3) | — (a comment) | the three `--print-config` diffs still empty; lint unchanged | — |
| 3 | knip | `npm run knip` differs from the baseline | equal to the baseline | — |
| 4 | `CLAUDE.md:36` | `git grep -F eslintrc` lists it | lists only what Acceptance 4 allows | — |

### Spec plan — boundary cases by name

No Vitest or Cypress spec is added: the slice changes no runtime code, and its proofs are lint's own checks. The boundaries:

- **B1** An inline template is linted (the third planted violation).
- **B2** Every file is examined (945 / 242; break (i)).
- **B3** A leftover `.eslintrc.json` cannot hide (Acceptance 4's grep; F3).
- **B4** A rule turned on still reports what it did (839 and 1102).
- **B5** No file is newly linted or newly ignored (dot-files and dot-directories, `projects/**`).
- **B6** An unused `eslint-disable` comment still reports nothing (the `linterOptions` line, read from `--print-config`).
- **B7** A disable comment in a `.ts` file that names a template rule resolves, as it did (*review round 1, Codex finding 2*).

### Coverage table

| Row | Requirement | Proof | What proves it |
| :-- | :-- | :-- | :-- |
| S1 | Conversion, legacy file deleted in the same commit | check | `git show --stat` of commit 2; A1, A2 (rule: the build's lint check) |
| S2 | Comments carried with their rules | check | commit 2's diff carries every legacy comment line word for word; at HEAD `git grep -n -E "§1.3|D9 and D18|carry no type suffix" -- eslint.config.js` prints three lines (rule: lint check) |
| S3 | `angular.json` only if needed | check | `git diff --stat <base>..HEAD -- angular.json` empty (F2) (rule: K1, the lint check, which reads the target) |
| S4 | knip entries | check | `npm run knip` output equal to `E/13` (rule: the repo's own check) |
| S5 | D15 item 5's test, and its `UNVERIFIED` | check | A7 (rule: design D15 item 5) |
| S6 | Write-back: `CLAUDE.md:36`, the notes, the skill line | document | commit 5; the platform write-back commits; the `insgt-ops-angular-developer` line, and with it `angular-core`'s suffix-rule note, approved at Q5 and each written in a commit of its own in its repo |
| A1 | `--print-config` equal for three paths; processor named after | check | three empty diffs; `processor` in the "after" `.ts` output (rule: D9 v7, the proof of equivalence OD18 named) |
| A2 | Lint 0 over 945 / 242; three planted fail, before and after | check | the json count; `E/06` and the run at HEAD (rule: K1) |
| A3 | 839 and 1102 with each rule on | check | two runs on a copy at the final HEAD (rule: K1 v7 and v10, the recorded counts) |
| A4 | No `eslintrc` left | check | `git grep -n -F eslintrc`: the assessment document, the lock's `@eslint/eslintrc` entries, `.claude/skills/insgt-ops-angular-developer/SKILL.md:207` until the engineer approves S6's draft, and the `linterOptions` comment of Gap 3 (`eslint.config.js:11` at commit 2, `:13` from commit 6, which adds two comment lines above it), which names the legacy file to say what it reported (*plan change after approval*, below) (rule: K1, the lint check, with Trap 6) |
| A5 | Unit, build, Cypress | check | 654; exit 0 with 10 warnings; 67 specs and 496 tests under K1 v10, with Q5's exception at `86a498d7` (rule: K1) |
| A6 | K2, K3, K4 | check | as recorded; `package.json` and the lock unchanged (`git diff --stat <base>..HEAD -- package.json package-lock.json` empty). No package is added, so the package proofs and K8 do not apply (Q1) (rule: K2–K4) |
| A7 | The two builds are equal | check | `S/tools/compare-dist.sh` output (rule: D15 item 5) |
| A8 | No file under `src` or `cypress` | check | `git diff --stat <base>..HEAD -- src cypress` empty (rule: D15 item 5, no runtime code) |
| A9 | K6 | engineer | A7's output as the evidence; `http://localhost:4300/#/map` if A7 fails |
| B1 | Inline template linted | check | the third planted violation; break (ii) (rule: K1) |
| B2 | Every file examined | check | the json count; break (i) (rule: K1) |
| B3 | No leftover legacy file | check | A4 (rule: K1, the lint check, with Trap 6) |
| B4 | Rule-on counts | check | A3 (rule: K1) |
| B5 | Nothing newly linted or ignored | check | the count; `--print-config` on a path under `src` succeeding; at the final HEAD, on a copy, a dot-file, a file in a dot-directory and a file nested deeper under one leave the count at 945 / 242, and with `'**/.*'` removed it rises (rule: K1) |
| B6 | Unused-disable reporting off | check | `linterOptions.reportUnusedDisableDirectives: 0` in the "after" output (rule: K1) |
| B7 | Template-rule names resolve in `.ts` disable comments | check | at the final HEAD, on a copy, `npx eslint` on `go-back.component.ts` with `/* eslint-disable @angular-eslint/template/no-negated-async */` exits 0, and with the `.ts` block's plugin line removed it fails with "Definition for rule … was not found" (rule: K1) |

6 Scope items, 9 Acceptance lines and 7 boundary cases: 22 rows (B7 added at review round 1).

### Commit sequence

insgt-ops, `chore/dependency-upgrade-slice-2a`:

1. ~~`build: add the flat config packages`~~ — dropped (Q1).
2. `build: convert the eslint config to flat config` — `eslint.config.js` added, `.eslintrc.json` deleted; every comment word for word.
3. `docs: correct the class-suffix note in the eslint config` — `eslint.config.js` (Q3).
4. `chore: drop the eslint parser from knip's ignore list` — `knip.jsonc`.
5. `docs: name eslint.config.js in the repo instructions` — `CLAUDE.md`.
6. *Review round 1:* `build: keep eslint off dot-files as the legacy config did` — `eslint.config.js` (Codex finding 1).
7. *Review round 1:* `build: register the template plugin for typescript files in eslint` — `eslint.config.js` (Codex finding 2).
8. *Review round 1:* `docs: correct the suffix defaults in the eslint config note` — `eslint.config.js` (Codex finding 3). Fix commits rather than amends: each finding belongs to an earlier commit than HEAD.

Platform, on `docs/dependency-upgrade-slice-2a` cut from `docs/dependency-upgrade-slice-2`: this plan with the prompt, first; then the write-back (design v12, with slice 3's and slice 5's notes from Gap 1; the codebase notes, with F1 under *Found, not fixed* and F10 and F13 recorded; the review record).

### Post-deploy verification

Expected: none, because Acceptance 7 is expected to pass and the slice is then merged without a bump, a deploy or a soak (D15 item 5). If it fails, the handoff carries D19's block and the checks of D15 item 2, with these expectations: `ng-version` `21.2.26` in a production tab; the update log ending in `reloading` with `fromHash ≠ toHash`; `ngsw.json` served `no-cache`; no new Honeybadger fault.

Expectations for the checks at HEAD, written now: 16, 4 and 4 rules; 945 and 242 files; 0 findings; 3 problems on the planted copy; 839 and 1102; knip equal to the baseline; two empty diffs.

### Risks

- The cache crash (F1) can recur in any real-tree build, K7's included, since `scripts/rehearse-update.mjs` builds from the tree.
- `main` moving before the install changes the expected lock hash; the trial is then repeated.
- Cypress needs `bin/dev api ops`; the recorded `floorplan-list.cy.ts` race is read under K1 v10.

### Answered at the plan gate, 2026-12-08

- **Q1 — (b).** Hand-written config, no new package, the 12 and 4 rules copied into the file. Commit 1 dropped; Acceptance 6's package proofs and K8's list do not apply. One exception to Decision 2: a comment above each copied list naming its source file and version, and saying the list is compared with upstream's at each angular-eslint bump. Gap 3's `plugins` and `processor` rows restated as trial (b) prints them. Write-back: the design amendment records what slice 3 does with the copied lists and with D9's `"off"` line, and notes for slice 5 that adopting `angular-eslint` with `typescript-eslint` is open there (Gap 1).
- **Q2 — confirmed.** Nothing runs if Acceptance 7 passes; if it fails, `--from de3a8014` with the reverse case at the final HEAD, built with `CI=true`.
- **Q3 — reword, in a commit of its own.** Commit 2 carries every comment word for word. Commit 3 rewords the second paragraph: both suffix rules were `error` in the recommended config until angular-eslint 20.0.0 removed them, and they stay off explicitly.
- **Q4 — `CI=true`** for every real-tree build in this slice. Do not delete or write to `.angular/cache`. F1 is added as a new entry under the codebase notes' *Found, not fixed* (Out of scope 6 stops work on that list's existing entries, not a new entry). The notes also record F10 (builds are compared on one filesystem) and F13 (`command find`).
- Decisions 1, 3 and 4 stand.

### Plan change after approval, 2026-12-08

- **A4's expected list gains the `linterOptions` comment** (`eslint.config.js:11`; `:13` after review round 1's commit 6). The `linterOptions` comment that Gap 3 approved says what `.eslintrc.json` reported, so Acceptance 4's grep finds it. The plan named the comment but not this effect. The comment stays as written; the row now names the line. No requirement or proof type changes.

- **Review round 1, finding C1 (Claude):** the check rows that named no rule now cite one (S3, A1–A4, A6–A8, B1–B6). No requirement, proof type or expected value changes.

- **Review round 1, Codex findings 1–3:** all three verified on copies and accepted. (1) Flat config lints dot-files and dot-directories, which the legacy config skipped; the plan had accepted the difference because no such file exists today, but Scope 1 says nothing else applies, so the default is restored with `'**/.*'`. (2) The template plugin was not registered for `.ts` files, so a disable comment naming a template rule failed lint; registered, as before. (3) Commit 3's reworded note said both rules default to `["Component"]`; `directive-class-suffix` defaults to `["Directive"]` (`node_modules/@angular-eslint/eslint-plugin/dist/rules/directive-class-suffix.js:7`). Gap 3's two rows, Decision 2, B5, the new B7 and commits 6–8 change with them.

- **Q5, answered 2026-12-08: (a), recorded as an exception to K1 v10, not as the rule met.** At `86a498d7`, `floorplan-list.cy.ts` passed 1 of 8 alone. Grounds: `git diff --stat d601df21..86a498d7` lists only `.eslintrc.json`, `eslint.config.js`, `knip.jsonc` and `CLAUDE.md`, none of which the dev server or Cypress reads; the same served app scored 5 of 8 at `b0e2a1bd`; every failure is at a recorded line with the recorded text; and Acceptance 7 shows nothing ships. No fresh reading: a dev server started with `CI=true` has prebundling off, so its result could not be compared. The final proof prints that `git diff --stat`. The engineer also added to the final checks Acceptance 1's three diffs and Acceptance 2's count at `86a498d7`, the negative checks of B5 and B7, the comparison note for slice 3 (`plugins` as a set and `linterOptions`), and the commit each fix corrects in the handoff. Both skill drafts are approved, each written in a commit of its own in its repo after the checks; Acceptance 4's grep then no longer lists `SKILL.md:207`.

### Unverified

- Route (c), and a variant of (a) with `typescript-eslint@8.74.0` (it would dedupe the tree and move the parser, which is slice 5's): neither was run. Not needed under (b).
- That the Mac's build wrote the cache database the container cannot read (F1), and the case-sensitivity reading of F10: inferences.
- The trial builds used copied `node_modules`, not their own `npm ci`; Acceptance 7 uses clean installs.
- Cypress has not run in this session.
- Whether `ng update` in slice 3 moves a hand-written config's packages cleanly under (b).

### Next phase

Cut the two branches, commit this plan with the prompt, write the run record, and run the loop in the commit order above. No second plan gate.
