# Dependency upgrade — slice 5 plan: ESLint 10 and the typescript-eslint parser

**Prompt:** `docs/plans/dependency-upgrade-slice-5-prompt.md` (platform `930aa7d`). **Design:** `docs/architecture/dependency-upgrade.md` v20. **Plan day:** 2026-12-16.
**Repo:** insgt-ops, `chore/dependency-upgrade-slice-5`, to be cut from `main` at `9b0e1474` (9.75.0, production's commit). Not cut yet: nothing in the real tree has been touched (F1, answer 1).
**Status:** approved at the plan gate on 2026-12-16 with two answers and four conditions (*Answered at the plan gate*, below); this revision folds them in. The first version was `sha256` `0638e822…aeae6c759`.
**Plan review:** none. The slice is *Mechanical*, not a foundation, and the design behind it is reviewed.

Every trial below ran on rsync copies of the tree in the session scratchpad, each with its own `npm ci` for linux, never in `/workspace/apps/insgt-ops`. Evidence files are in `/tmp/slice-dependency-upgrade-slice-5/evidence/` (`E/` below), backed up to `~/.claude/slice-backups/dependency-upgrade-slice-5/`.

## Survey findings

- **F1 — The real tree cannot run the checks as it stands.** It is the state slice 4's plan met (its F1). `ls node_modules/@rolldown node_modules/@esbuild` lists `binding-darwin-arm64` and `darwin-arm64` only: the Mac installed it for this morning's deploy. Inside the container `localhost:4300` and `:3000` are closed, and `host.docker.internal:4300` and `:3000` are open, so servers are running on the host from that tree. *Corrected at the handoff:* that was an inference the probe cannot support. VS Code's port forwarder holds the Mac's 4300 and 3000 and accepts a TCP connection with no server behind it; the engineer's `lsof` showed only it listening (design §6.9). Prerequisite 2's `npm ci` would replace the Mac's binaries under them. Not done before the gate; answer 1 settles it.
- **F2 — Prerequisite 1 holds.** insgt-ops `main` is `9b0e1474` (`Release 9.75.0`), tree clean. `npm ls eslint @typescript-eslint/parser @angular-eslint/builder` prints 9.39.3, 8.68.0 and 22.8.0. Slice 4's soak is open in the codebase notes (*Slice 4's deploy*).
- **F3 — The base, on a copy** (`9b0e1474`, lock `d576160d…`, identical to the tree's by `cmp`; Node v22.24.0, npm 10.9.9).

  | Check | Result | Evidence |
  | :-- | :-- | :-- |
  | Lint | `npx ng lint --format json` and `npm run lint` exit 0; **0 findings over 951 `.ts` and 242 `.html`**; standard error empty | `E/base-lint.json`, `E/base-npm-run-lint.log` |
  | Planted trio | exit 1, `3 problems`: `no-negated-async` at `app.component.html` 68:13 and `go-back.component.ts` 7:159, `no-input-rename` at `search-form.component.ts` 26:10 | `E/base-planted-trio.txt` |
  | Planted dot-files | 951 / 242 with `'**/.*'`; 953 / 245 without it, with 2 fatal parse errors (the two `.ts` plants are in no project) | `E/base-dotfiles.txt` |
  | `prefer-inject` on | **839** findings, all that rule | `E/base-on-prefer-inject.txt` |
  | `prefer-on-push-component-change-detection` on | **201** | `E/base-on-prefer-on-push-component-change-detection.txt` |
  | `template/prefer-control-flow` on | **1102** | `E/base-on-template_prefer-control-flow.txt` |
  | `--print-config`, three paths | 17, 4 and 4 rules; the outputs are in `E/print-base/` | |
  | Unit; both `tsc` programs | 49 files, 698 tests; both exit 0 | `E/base-unit.log`, `E/base-tsc-*.log` |
  | `CI=true npm run build:prod` | exit 0, **2.80 MB** initial (604.16 kB transfer), **10 warnings**, `polyfills-JM43HSLT.js` 35.88 kB | `E/base-build.log` |
  | K4 | `overrides` removed: `ERESOLVE`, exit 1, lock unchanged | `E/base-k4.txt` |
  | knip | exit 1 with its standing list; `sha256` `cce40c26…` | `E/base-knip.log` |

  These match Prerequisite 3. They are a copy's reading, not the real-tree baseline: Cypress has not run (F1). The count of 201 with the OnPush rule on is the 201 components slice 3's migration marked `Eager`.
- **F4 — The trial installs.** Cutoff `2026-12-09T14:00:00Z`.
  - `npm install eslint@10.16.0 --save-dev --before=…`, then `npm install @typescript-eslint/parser@8.75.0 --save-dev --before=…`: both exit 0, unforced. `package.json` reads `"eslint": "^10.16.0"` and `"@typescript-eslint/parser": "^8.75.0"`, and nothing else in it changes.
  - One command naming both writes the same lock, byte for byte (`E/trial-one-command-install.log`). The slice uses two, for the two commits.
  - A second unforced `npm install --before=…` prints "up to date" and leaves the lock byte-identical. `npm ls --all` exits 0 with no `invalid` or `missing`.
  - `npm ls`: one `eslint`, 10.16.0. `@angular-eslint/*` 22.8.0 and `typescript` 6.0.3 unchanged. `@typescript-eslint/utils` stays 8.74.0, hoisted.
  - Trial locks, in the run record's directory: `trial-after-eslint-package-lock.json` `2bb3cfa3…`, `trial-package-lock.json` `5fba0d2f…`; the base's is `base-package-lock.json` `d576160d…`.
- **F5 — What the lock gains and loses** (`E/trial-lock-diff.txt`, 62 lines; G1 dates the 35 added or changed).
  - *ESLint's own:* `eslint` 10.16.0; `@eslint/config-array` 0.23.7, `config-helpers` 0.7.0, `core` 1.2.1, `object-schema` 3.0.5, `plugin-kit` 0.7.3; `espree` 11.2.0; `eslint-scope` 9.1.2; `eslint-visitor-keys` 5.0.1 under `eslint` and `espree`; `@humanfs/core` 0.19.2, `@humanfs/node` 0.16.8 and a new `@humanfs/types` 0.15.0; `minimatch` 11.0.12.
  - *`file-entry-cache` 11.1.5 and what it brings, which ESLint 10 loads on every run* (condition 1). `flat-cache` 6.1.23, `flatted` 3.6.1, `keyv` 5.6.0, and new `cacheable` 2.5.0, `@cacheable/memory` 2.2.0, `@cacheable/utils` 2.5.0, `@keyv/bigmap` 1.3.1, `@keyv/serialize` 1.1.1, `hashery` 1.5.1, `hookified` 1.15.1 and, under `qified`, 2.2.0, and `qified` 0.10.1: 13 entries where the base has 4. ESLint 10.16.0 requires `file-entry-cache` at startup whether or not caching is on: `lib/eslint/eslint-helpers.js:23` → `lib/cli-engine/lint-result-cache.js:13`. On the copies, `new ESLint({ cache: false }).lintFiles()` over one file leaves **12 modules of that subtree in `require.cache` under 10.16.0 and 1 under 9.39.3** (`file-entry-cache/cache.js`); only `@keyv/bigmap` of the 13 is not loaded (`E/base-cache-subtree-loaded.txt`, `E/trial-cache-subtree-loaded.txt`; `tools/cache-subtree-loaded.cjs`). *The first version of this plan said none of it is loaded; that was wrong.* This is the keyv/cacheable family whose maintainer account was compromised on 2026-08-04. *Sourced at the handoff:* OSV MAL-2026-11970 (GHSA-qp89-2g43-jg8j, `file-entry-cache` 11.1.6) and MAL-2026-11971 (GHSA-8jxr-wprf-45g8, `flat-cache` 6.1.24) describe trojanized releases that add a `preinstall` hook and a credential stealer; `npm view <pkg> time` dates the six releases to 2026-08-04 and `npm view <pkg> versions` lists none of them (design §6.9). ESLint's range `11.1.5 || >11.1.6 <12` is written around the first of them. G1 pins the subtree.
  - *Leaves:* `@eslint/eslintrc` 3.3.5 with its six nested entries, and `@eslint/js` 9.39.3: both go, as the prompt asked the plan to show. With them go `argparse`, `js-yaml`, `globals` 14, `import-fresh`, `parent-module`, `resolve-from`, `callsites`, `lodash.merge`, `json-buffer`, `concat-map`, and the nested `brace-expansion` 1.1.12, `balanced-match` 1.0.2 and `minimatch` 3.1.5 copies. `@angular-eslint/template-parser`'s nested `eslint-scope` 9.1.2 dedupes onto the hoisted one.
  - *The parser:* `@typescript-eslint/parser` 8.75.0 and its six nested copies (`project-service`, `scope-manager`, `tsconfig-utils`, `types`, `typescript-estree`, `visitor-keys`), 8.68.0 → 8.75.0.
  - *One entry moves that neither install names, and it is a fix as well as a dedupe* (condition 3). The parser install dedupes `minimatch`: the hoisted copy goes 10.2.4 → 11.0.12, and the 11.0.9 copy nested under the hoisted `@typescript-eslint/typescript-estree` 8.74.0 (angular-eslint's, through `utils`) is removed. That package asks `^11.0.1` and now resolves 11.0.12. Before and after, `npm ls minimatch` names only `eslint`, `@eslint/config-array` and the two `typescript-estree` copies as users (`E/base-ls-minimatch.txt`, `E/trial-ls-minimatch.txt`), so nothing outside the lint stack reads it. This is the "transitive set stays wherever the non-forced install leaves it" of Gap 1's answer, recorded here because Trap 4 would otherwise read it as a diff outside the two packages. The hoisted 10.2.4 is inside GHSA-g3hv-75wg-m249 (`>=7.0.0 <11.0.1`) and GHSA-c859-jr93-m5j4 (`>=7.4.0 <=11.0.7`), and the nested 11.0.9 inside GHSA-3924-r96c-gp9w (`>=11.0.6 <=11.0.9`); 11.0.12 is outside all three (`E/base-audit.json`). `@isaacs/nonrecursive-glob-match` 1.1.0 loses its `peer` flag for the same reason.
  - *Two `typescript-estree` copies, as before:* 8.74.0 hoisted, 8.75.0 under the parser (8.68.0 there today).
- **F6 — The resolved config does not change.** `eslint --print-config` for the three paths, base against trial (`E/print-base/`, `E/print-trial/`): the `.html` and inline-template outputs are byte-identical, and the `.ts` output differs in one line, `"parser": "typescript-eslint/parser@8.68.0"` → `@8.75.0`. With ESLint 10 and the old parser (`E/print-trial-eslint/`) all three are byte-identical to the base. So `rules`, `plugins`, `linterOptions`, `processor`, `language` and `languageOptions` (`sourceType: "module"`, `ecmaVersion: 2026`, `parserOptions.project`) print the same under 9.39.3 and 10.16.0, and `eslint.config.js` needs no edit.
- **F7 — The lint results do not change.** At the end state and at the ESLint-only state: exit 0, 0 findings over 951 / 242, standard error empty (no unsupported-TypeScript warning). The planted trio gives the same three messages at both states, compared whole (F8), and at the end state the dot-file run gives the same two readings, and the three rule-on runs the same findings line for line, not only the same counts: 839, 201 and 1102, each list identical by `diff` on `path:line:column rule` (`E/trial-on-*.findings.txt`).
- **F8 — Every rule at `error` still reports, with the same fixes** (B1; widened by condition 2). The trio and the three rule-on runs exercise 5 of the config's rules. A plant of one violation for each of the 15 rules at `error` (12 for `.ts`, 3 for `.html`), in two new files on a copy, gives 17 messages from 15 rules. The comparison keeps each json message whole: `path`, `line`, `column`, `endLine`, `endColumn`, `ruleId`, `severity`, `messageId`, `message`, `fix`, and each suggestion's `messageId`, `desc` and `fix` (`tools/messages.mjs`). 6 of the 17 carry a `fix` and 4 carry `suggestions`, 10 in all, under a plain lint with no `--fix`. The 17 messages and the trio's 3 are **byte-identical to the base's at the ESLint-only state and at the end state** (`cmp` of `E/plant-{base,trial-eslint,trial}-{all,trio}.messages.txt`), with no fatal message and standard error empty but for the builder's closing line. `tools/plant-json.sh` is the run; `tools/plant-all.sh` holds the two planted files.
- **F9 — The rest of the kit, end state on a copy.** Unit 49 files, 698; both `tsc` programs exit 0; build exit 0, 2.80 MB, 10 warnings, the same `polyfills-JM43HSLT.js`. K4 still `ERESOLVE`. knip's output is byte-identical at all three states.
- **F10 — The two builds are already equal.** `diff -r --exclude ngsw.json` of the base copy's `dist/` and the trial copy's prints nothing, and the two `ngsw.json` files are equal with `timestamp` removed (`E/trial-dist-compare.txt`). Both are container-filesystem copies with their own `npm ci`. This is a preview on copies of the working tree, not D15 item 5's test, which is made between two exports (G5).

## Gaps pinned

- **G1 — Versions, frozen (D22, K8). Cutoff `2026-12-09T14:00:00Z`.** Confirmed with `npm view <pkg> time` on 2026-12-16.

  | Package | Taken | Published | Written as | Not taken |
  | :-- | :-- | :-- | :-- | :-- |
  | `eslint` | 10.16.0 | 2026-11-27T16:23Z | `^10.16.0` | 10.17.0, 2026-12-11T19:40Z: after the cutoff |
  | `@typescript-eslint/parser` | 8.75.0 | 2026-12-07T17:06Z | `^8.75.0` | 8.76.0, 2026-12-14T17:07Z: after the cutoff |

  8.75.0 is the newest 8.x the cutoff admits, so D22 takes it over §4's 8.74.0. Commit 2's subject names the version taken. *Rejected:* waiting for 10.17.0 (admitted from 2026-12-18T19:40Z) or 8.76.0 (from 2026-12-21T17:07Z); both are inside the carets and are a later pickup. 10.17.0's is not free: it asks `eslint-scope` `^9.1.3` (`npm view eslint@10.17.0 dependencies.eslint-scope`), which `@angular-eslint/template-parser` 22.8.0's exact `9.1.2` cannot share, so the dedupe F5 records would split into two copies again, and picking it up repeats F6 to F8 (condition 3). *Rejected:* 8.74.0, to share one `@typescript-eslint` set with angular-eslint's hoisted 8.74.0 copies. It would leave one `typescript-estree` instead of two, but D22 is the rule, and Gap 1's answer leaves the transitive set where the install puts it.

  The 35 lock entries the trial adds or changes, each dated (`E/trial-k8.txt`): none is after the cutoff and none is younger than seven days today. The youngest are `minimatch` 11.0.12 (2026-12-08T18:07Z), the seven `@typescript-eslint` 8.75.0 entries (2026-12-07T17:05–17:09Z) and `flatted` 3.6.1 (2026-12-04). The 26 that leave are in `E/trial-lock-diff.txt`. Both real installs run with `--before=2026-12-09T14:00:00Z`, and each resulting lock must be byte-identical to its trial lock (`2bb3cfa3…`, then `5fba0d2f…`); a difference is a STOP.

  *The cache subtree, pinned (condition 1; A6's check a).* Every lock entry named `file-entry-cache`, `flat-cache`, `flatted`, `keyv`, `cacheable`, `cacheable-request`, `cache-manager`, `ecto`, `hashery`, `hookified`, `qified`, `@cacheable/*` or `@keyv/*`, with its dependent (`tools/cache-family.mjs`; `E/base-cache-family.txt`, `E/trial-cache-family.txt`), run on `base-package-lock.json` and `trial-package-lock.json` on 2026-12-16:

  | Entry | Base | End state | Published | Dependent at the end state |
  | :-- | :-- | :-- | :-- | :-- |
  | `file-entry-cache` | 8.0.0 (2023-12-18), from `eslint` 9.39.3 `^8.0.0` | **11.1.5** | 2026-06-27T18:20:33Z | `eslint` 10.16.0, `11.1.5 \|\| >11.1.6 <12` |
  | `flat-cache` | 4.0.1 (2024-03-02) | **6.1.23** | 2026-06-27T18:20:27Z | `file-entry-cache` `^6.1.23` |
  | `flatted` | 3.3.4 (2026-03-02) | **3.6.1** | 2026-12-04T19:07:31Z | `flat-cache` `^3.4.2` |
  | `keyv` | 4.5.4 (2023-10-07) | **5.6.0** | 2026-01-21T00:39:26Z | `cacheable`, `@cacheable/memory`, `@cacheable/utils`, `@keyv/bigmap`, each `^5.6.0` |
  | `cacheable` | — | **2.5.0** | 2026-06-27T18:20:16Z | `flat-cache` `^2.5.0` |
  | `@cacheable/memory` | — | **2.2.0** | 2026-06-27T18:19:57Z | `cacheable` `^2.2.0` |
  | `@cacheable/utils` | — | **2.5.0** | 2026-06-27T18:19:51Z | `cacheable`, `@cacheable/memory`, each `^2.5.0` |
  | `@keyv/bigmap` | — | **1.3.1** | 2026-01-21T00:47:42Z | `@cacheable/memory` `^1.3.1` |
  | `@keyv/serialize` | — | **1.1.1** | 2025-09-10T16:09:07Z | `keyv` `^1.1.1` |
  | `hashery` | — | **1.5.1** | 2026-03-21T18:01:50Z | `@cacheable/utils` `^1.5.1`, `@keyv/bigmap` `^1.4.0` |
  | `hookified` | — | **1.15.1** | 2026-01-31T20:19:44Z | `cacheable`, `flat-cache`, `hashery`, `@cacheable/memory`, `@keyv/bigmap` |
  | `qified` | — | **0.10.1** | 2026-04-24T22:37:10Z | `cacheable` `^0.10.1` |
  | `qified/node_modules/hookified` | — | **2.2.0** | 2026-04-26T22:05:22Z | `qified` `^2.1.1` |

  13 entries, the 13 versions the engineer's scratch tree gave, with no difference. `cacheable-request`, `cache-manager`, `ecto`, `@cacheable/node-cache` and `@cacheable/net` are in neither lock. None is at an August version (`file-entry-cache` 11.1.6, `flat-cache` 6.1.24, `cacheable` 2.5.1, `@cacheable/memory` 2.2.1, `@cacheable/utils` 2.5.1, `keyv` 6.0.0, `cacheable-request` 13.0.20, `cache-manager` 7.2.10, `@cacheable/node-cache` 3.1.2, `@cacheable/net` 2.1.1, `ecto` 5.0.1). **An entry at one of those versions, at either commit or at the final HEAD, is a STOP.**

  *No install script (A6's check b).* None of the 35 added or changed entries has `hasInstallScript` (`E/trial-install-scripts.txt`); the whole lock holds 7 such entries at the base and the same 7 at the end state. **One among the added or changed is a STOP.**

  One command takes both packages; the slice runs two (F4).
- **G2 — D9's open choice:** answered in the prompt. The hand-written config stays and neither umbrella package is installed. The write-back records it in D9.
- **G3 — ESLint 9.39.3 → 10.16.0 against this repo.** The migration guide (eslint.org/docs/latest/use/migrate-to-10.0.0, 22 entries) line by line:

  | # | Entry | Applies? |
  | :-- | :-- | :-- |
  | 1 | Node < 20.19, 21, 23 unsupported | No. Container v22.24.0; the host's floor is 22.22.3 (D19); `engines` asks `^22.13.0` |
  | 2 | `eslint:recommended` gains three rules | No. The config extends no `@eslint/js` config; `git grep -n -E '@eslint/js' -- . ':!package-lock.json'` prints nothing, and the printed config holds only `@angular-eslint` rules (F6) |
  | 3 | Config lookup starts from each linted file's directory | Applies, with the same result. The one config file is `eslint.config.js` at the repo root (`git ls-files \| grep -E '(^\|/)(\.eslintrc\|eslint\.config\.\|\.eslintignore)'` prints it alone), above every linted file, and `/workspace` and `/workspace/apps` hold none. No flag is set: `git grep -n -E 'ESLINT_FLAGS\|v10_config_lookup'` prints nothing. The base path stays the config file's directory, so `ignores` and `parserOptions.project` resolve as before; the 951 / 242 count and the dot-file run are the proof |
  | 4 | eslintrc removed; `FlatESLint`, `LegacyESLint` gone | No. Slice 2a deleted `.eslintrc.json`. `git grep -n -E 'ESLINT_USE_FLAT_CONFIG\|FlatCompat\|@eslint/eslintrc\|LegacyESLint\|FlatESLint' -- . ':!package-lock.json'` prints nothing. The builder imports `ESLint` alone (below) |
  | 5 | JSX references tracked | No. No JSX; no core rule is on |
  | 6 | `/* eslint-env */` comments are errors | No. `git grep -n -E 'eslint-(disable\|enable\|env)' -- src cypress scripts` prints nothing |
  | 7 | jiti < 2.2.0 unsupported | No. It concerns TypeScript config files, and the config is `eslint.config.js`. jiti 1.21.7 is in the tree (Tailwind 3's); ESLint's peer on it is optional and `*`, and `npm ls --all` exits 0 |
  | 8 | POSIX character classes in globs (minimatch) | Applies to four patterns, none of which has a bracket: `projects/**/*`, `**/.*`, `**/*.ts`, `**/*.html`. minimatch goes 3.1.5 → 11.0.12 under ESLint. The count and the dot-file run, with and without `'**/.*'`, read the same (F7) |
  | 9 | `stylish` uses `styleText` | Applies to colour only: `npm run lint` prints through `stylish`. The trio's text output is the same but for the copy's path. Nothing parses that output; the count reads `--format json` |
  | 10–13 | `radix`, `no-shadow-restricted-names`, `func-names`, `no-invalid-regexp` | No. No core rule is configured (F6) |
  | 14 | `name` on `@eslint/js` configs | No, as entry 2 |
  | 15, 21 | `RuleTester` | No. No rule tests here |
  | 16 | `Program` range spans the whole text | For the parsers, not the config. typescript-estree has it from 8.72.0. `@angular-eslint/template-parser` 22.8.0 sets `ast.range` from its first and last node (`dist/index.js:330`). ESLint does not enforce it. F7 and F8's identical positions are the proof, at both states |
  | 17, 19, 20 | Fixer text must be a string; removed `context` and `SourceCode` members | Applies to every rule that reports (condition 2). A fixer or suggestion fixer runs whenever its rule reports, with or without `--fix`: `lib/linter/file-report.js:576–581` builds `fix` and `suggestions` unless `disableFixes` is set; nothing outside `lib/linter/` sets it, and it follows the processor's `supportsAutofix` (`lib/linter/linter.js:1430`), which the inline-template processor declares `true` (`@angular-eslint/eslint-plugin-template/dist/processors.js:18`). The string check is new in 10 (`lib/linter/rule-fixer.js:47–49`; 9.39.3 has none). *The first version of this plan offered "lint never runs with `--fix`" and the clean tree's empty standard error as evidence; neither is: the clean tree reports nothing, so no fixer and no removed member is reached.* The evidence is each plant: the trio for two rules and B1 for all 15, every message equal to the base's with its `fix` and `suggestions`, at both commits (F8). As a reading beside it: a grep for the six `context` members and four `SourceCode` methods over `@angular-eslint/{eslint-plugin,eslint-plugin-template,utils,template-parser,builder}/dist` prints nothing, and `@typescript-eslint/utils` 8.74.0 reads `context.parserPath \|\| context.languageOptions.parser?.meta?.name` (`dist/eslint-utils/getParserServices.js:10`), which falls through |
  | 18 | `ScopeManager` must provide `addGlobals` | Met by both parsers: `@typescript-eslint/scope-manager` has it at 8.68.0 and 8.75.0 (`dist/ScopeManager.js:106`), and the template parser uses `eslint-scope` 9.1.2 (`dist/index.js:8`; its `package.json:23`) |
  | 22 | `LintMessage.nodeType` removed | No. The same grep finds no `.nodeType` in the builder, and `tools/count-json.mjs` does not read it |

  Besides those lines:
  - *How `ng lint` reaches the config (§8's `UNVERIFIED`).* `@angular-eslint/builder` 22.8.0 imports `ESLint` from `eslint` (`dist/utils/eslint-utils.js:37–38`), builds plain options (`:61–102`) and calls `new ESLint(eslintOptions)` (`:104`), with no flat-or-legacy switch. `angular.json:103–110` sets only `lintFilePatterns`, so `overrideConfigFile` is `undefined` and ESLint finds `eslint.config.js` by lookup (entry 3). It refuses a legacy file name with a message (`:34`, `:56–59`). Confirmed by the runs: `npm run lint` under 10.16.0 exits 0 on the clean tree and 1 on the planted one. So the builder needs nothing beyond a flat config file.
  - *Every key the config sets, and every default* (citations corrected by condition 4). The printed config is the reading (F6): each key prints the same value under both versions. `lib/config/default-config.js` is byte-identical in 9.39.3 and 10.16.0 (`cmp`): `reportUnusedDisableDirectives: 1` (`:62`), which the config sets to `'off'`, and the default ignores `**/node_modules/` and `.git/` (`:68`). Its `sourceType: "commonjs"` (`:26–27`) is the `**/*.cjs` block and never applied to a `.ts` file. The language defaults are `lib/languages/js/index.js:116–121`, `sourceType: "module"` and `ecmaVersion: "latest"`, the same lines in both versions. That file is not byte-identical: 10.16.0 adds `jsx: ecmaFeatures.jsx` to the scope options (`:58`) and no longer passes `raw: true` to the parser (9.39.3 `:251`); neither parser here reads `options.raw`, and no file here is JSX. `latest` prints 2026 under both because espree 10.4.0 and 11.2.0 both report `latestEcmaVersion` 17. `flat-config-schema.js` differs only in the wording of one error message. So no default differs between the two versions for anything this config reads.
  - *The comparison.* `--print-config` has the same shape under 10. No normalisation is applied inside `rules`, `plugins`, `linterOptions`, `processor` or `languageOptions`: the test is `diff` of the raw outputs, and the one accepted line is the parser's version string in `languageOptions.parser`, which is the change. A5's two kinds are not needed. `tools/lint-checks.sh` is kept as evidence, not committed.
  - *The json formatter lists every examined file:* 1193 results, clean ones included, under 10.16.0 (F7).
  - *Directive comments:* none (entry 6's grep).
  - *The parser, 8.68.0 → 8.75.0.* Release notes for 8.69.0 to 8.75.0: no parser option is deprecated or removed, and the TypeScript and ESLint peer ranges do not move. Outside the plugin, the entries are a `parserOptions.project` error message reworded (8.70.0); symlinked paths resolved when matching files to projects, implicit global definitions merged in the scope manager, a missing `<` token added (8.70.1); `Program` range widened and `abstract` before `export` made an error (8.72.0); `jsxPragma` (8.74.0); file-name lowercasing matched to TypeScript's (8.75.0). That it still reads `parserOptions.project` with TypeScript 6.0.3 is shown twice: the printed config carries the key, and the dot-file run without `'**/.*'` gives the same two fatal "not in the project" errors for the planted `.ts` files. No angular-eslint rule here asks for type information.
  - *ESLint's release notes, 10.0.0 to 10.16.0:* breaking entries are in 10.0.0 only, and are the guide's. Later entries that touch what this repo uses: minimatch raised in steps to `^11.0.5`, `file-entry-cache` to 11 (10.10.0), `@eslint/config-array` to 0.23.7, a CommonJS require-cache fix (10.3.0), processor validation messages (10.2.1). None changes a default this config relies on.
- **G4 — That the rules still fire.** F7 and F8. The copies are `work-base` and `work-trial` in the scratchpad, each a `cp -a` of an installed copy, restored between runs. The base's counts were taken before any install: 839, 201, 1102. At the final HEAD the same script runs on a copy of the real tree, and each findings list must equal the base's by `diff`, as must the 17-line plant of F8.
- **G5 — D15 item 5.** Two `git archive` exports on the container's filesystem, `9b0e1474` and the final HEAD, each with its own `npm ci` and `CI=true npm run build:prod`, on Node v22.24.0. `diff -r --exclude ngsw.json` of the two `dist/` directories, then the two `ngsw.json` files with `timestamp` removed. *Expectation, not a result:* both empty, because the bundle takes only `version` from `package.json` (design v12), `version` is not bumped, and no file the build reads changes; F10 is the preview. If either is non-empty, the failing part is named and the slice is handed off as one that is bumped, deployed and soaked (G6).
- **G6 — K7:** answered in the prompt. Nothing runs if A7 passes. If it fails: `node scripts/rehearse-update.mjs --from 9b0e1474` and `error-report`, no prefix, at the final HEAD.
- **G7 — knip.** 6.32.2 stays. Its output is byte-identical at the base, with ESLint 10, and with both (`sha256` `cce40c26…`), so the bump changes nothing it reads, and `knip.jsonc` is not edited.

## Approach and commits

**Before anything in the real tree (answer 1):** `host.docker.internal:4300` and `:3000` are probed and must both be closed; if either is open, STOP. Then `npm ci`, `bin/dev api ops` in the container, and Prerequisite 3's baselines on the real tree, Cypress among them, with the "before" of Acceptance 2, 3 and 8 taken again there.

On insgt-ops `chore/dependency-upgrade-slice-5`, cut from `main` at `9b0e1474`:

1. `build: move eslint to 10` — `npm install eslint@10.16.0 --save-dev --before=2026-12-09T14:00:00Z`; `package.json` and the lock, which must equal `2bb3cfa3…`. No `eslint.config.js` change (F6).
2. `build: move the typescript-eslint parser to 8.75` — `npm install @typescript-eslint/parser@8.75.0 --save-dev --before=…`; `package.json` and the lock, which must equal `5fba0d2f…`. The message takes a one-sentence body (condition 3): the install also dedupes `minimatch` onto 11.0.12, which takes the hoisted 10.2.4 out of GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4.

Each commit's loop: `git status --short package-lock.json`; lint by json with the count; the three `--print-config` diffs; the planted trio and F8's plant on a copy, each message whole against the base's; G1's cache-subtree and install-script checks on the lock; `npm ls --all`; unit; both `tsc` programs. The red for each unit is the deliberate break of the spec plan, on a copy. The full kit runs at the final HEAD. `bin/dev` is restarted after the lock changes, before the Cypress run counts (*Found, not fixed (slice 2b)*).

Platform `docs/dependency-upgrade-slice-5` (cut from `8951da9`; it holds the prompt at `930aa7d`): this plan as the next commit, then the write-back:
- design v21: §5's hold on ESLint 9 closed, saying that ESLint 9.x has been end-of-life since 2026-08-06 and that `eslint@9.39.3` carries the registry's deprecation notice ("This version is no longer supported", `npm view eslint@9.39.3 deprecated`); §8's `UNVERIFIED` on the builder answered (G3), with condition 4's citations; D9 records G2's answer, the versions taken, and the later-pickup note on 10.17.0's `eslint-scope` (G1); §3.3 gains the parser's 8.75.0 row if its ranges are read at write-back; a §6.9 for what the slice found. §6.9 carries both `npm audit` summaries, the base's and the final HEAD's, says whether GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4 are gone, and names any advisory that is new. `npm audit` is read-only here: `npm audit fix` is never run (condition 3). *On the copies today:* 26 vulnerable packages at the base (13 moderate, 12 high, 1 critical) and 19 at the end state (9, 9, 1); `@humanfs/node`, `@typescript-eslint/parser`, `@typescript-eslint/typescript-estree`, `brace-expansion`, `flatted`, `js-yaml` and `minimatch` leave the list, both advisories with them, and none is new (`E/base-audit.json`, `E/trial-audit.json`). The final HEAD's run is the one recorded;
- the codebase notes: *What slice 5 changed*; *Baselines slice 6 reproduces*, with the lint row's counting method under ESLint 10 (unchanged: `npx ng lint --format json`, counted by extension) and the three rule-on counts with 201 beside the recorded 839 and 1102;
- the review record.

**Contract impact:** none. **Model spend:** none.

## Spec plan

No spec file is added or changed: nothing under `src` or `cypress` changes (Out of scope 3), and lint configuration has no spec layer in this repo. Every row is a `check`, as in slice 2a. The boundary cases, each with the break that shows the check can fail, run on a copy at the final HEAD:

- **B1 — every rule at `error` reports, with the same fix.** F8's plant: 17 messages from 15 rules, each whole json message equal to the base's, `fix` and `suggestions[].fix` included, at commit 1 and at commit 2 (condition 2). *Break:* one rule's line in `eslint.config.js` set to `'off'` on the copy; the list must lose that rule. *Second break, for the widened comparison:* one message's `fix.text` altered in a copy of the base's list; `cmp` must fail.
- **B2 — an inline template is linted.** The trio's third message, `go-back.component.ts` 7:159, and all three messages whole against the base's, at both commits. *Break:* the `processor` line removed on the copy; the trio must show 2 problems.
- **B3 — every file is examined, and no dot-file is.** 951 / 242; the dot-file run stays there and rises to 953 / 245 without `'**/.*'`, which is its own break.
- **B4 — the rule-on counts.** 839, 201 and 1102, each findings list equal to the base's by `diff`.
- **B5 — the config resolves the same.** The three `--print-config` diffs: two empty, one line for the parser's version. *Break:* one severity changed on the copy; the `.ts` diff must show it.
- **B6 — one ESLint.** `npm ls eslint` names 10.16.0 once, with every other line `deduped`.

## Coverage table

| Row | Requirement | Proof | Type |
| :-- | :-- | :-- | :-- |
| S1 | `eslint` 10.16.0, `^10.16.0` | `npm ls eslint`; `git diff <base>..HEAD -- package.json` | check — the build |
| S2 | parser 8.75.0, `^8.75.0` | `npm ls @typescript-eslint/parser`; the same diff | check — the build |
| S3 | `eslint.config.js` only where required | `git diff --stat <base>..HEAD -- eslint.config.js` empty; A2 | check — D9 v7's proof of equivalence |
| S4 | D15 item 5, (a)–(c) | A7 | check — D15 item 5 |
| S5 | Write-back | design v21 with both `npm audit` summaries, and the notes, by commit | document |
| A1 | Frozen versions; one `eslint`; angular-eslint and TypeScript unchanged; the `@typescript-eslint` copies as F5 | `npm ls eslint @typescript-eslint/parser @typescript-eslint/utils @angular-eslint/builder typescript` equal to `E/trial-npm-ls.txt` but for the path | check — D22 |
| A2 | `--print-config`, three paths | B5 | check — D9 v7 |
| A3 | K1 lint: 0 over 951 / 242; trio and dot-file run; the three counts | B2, B3, B4 | check — K1 |
| A4 | K1, the rest: 698 in 49; both `tsc`; build exit 0 with 10 warnings; Cypress 70 specs, 512 tests | the commands at HEAD | check — K1 |
| A5 | K2; K3 as recorded; K4 | `npm ls --all`; the reinstall leaves the lock byte-identical; `npm ci` on a copy; the K3 commands; `overrides` removed → `ERESOLVE` | check — K2, K3, K4 |
| A6 | K8 | G1's dated list against the final lock diff, with the entries that leave; (a) the cache subtree's 13 entries at G1's versions with their dependents, none at an August version; (b) no `hasInstallScript` among the added or changed entries | check — K8; condition 1 |
| A7 | The two `dist/` equal | G5's two diffs, kept | check — D15 item 5 |
| A8 | knip unchanged | `diff` of the base's and HEAD's output | check — the prompt |
| A9 | Diff scope | `git diff --stat <base>..HEAD` lists `package.json` and `package-lock.json` only | check — the prompt |
| A10 | K6 | A7's output; `/#/map`'s URL if A7 fails | engineer |
| B1–B6 | as the spec plan | the named runs on a copy at HEAD | check — K1 |

10 Acceptance lines, 5 Scope items and 6 boundary cases: 21 rows.

## Post-deploy verification

If A7 passes, nothing is deployed and there is nothing to verify in production; the commits reach production with the next slice that deploys.

Expectations for the checks at the final HEAD, written now: 17, 4 and 4 rules printed; 951 and 242 files; 0 findings; 3 problems on the planted copy; 17 findings from 15 rules on F8's plant; 839, 201 and 1102; knip `cce40c26…`; lock `5fba0d2f…`; two empty `dist/` diffs; `polyfills-JM43HSLT.js`.

If A7 fails, the handoff carries D19's host block and D15 item 2's checks, and the deploy waits for slice 4's soak.

## Risks

- The real-tree baseline's Cypress run is the first since 9.75.0; a failure there is a STOP that is not this slice's doing.
- F6 and F7 are a copy's readings. The real tree differs from the copy in `.git`, `.angular` and `dist` only; the loop repeats every check there.
- If the real install's lock differs from the trial's (a registry change between the plan day and the install), G1 makes it a STOP, not a new trial.
- The release notes and the migration guide were read through a fetching model's reports, entry by entry, not as page text in this session.

## Answered at the plan gate (2026-12-16)

The first version of this plan (`0638e822…`) asked two questions. The engineer approved it with these answers and four conditions.

- **Answer 1 — the real tree's `node_modules`: as proposed.** The host's ops and API servers are stopped. Before `npm ci`, `host.docker.internal:4300` and `:3000` are confirmed closed; if either is open, STOP.
- **Answer 2 — B1 stays a coverage row,** widened by condition 2.
- **Gates.** The engineer added the verification gate: the next segment ends there, and the one after at the handoff.

| Condition | Where it is met |
| :-- | :-- |
| 1 — F5 was wrong that the cache subtree is not loaded; pin it in A6 | F5's `file-entry-cache` bullet, with the 12-against-1 count; G1's subtree table and install-script check, both run on `trial-package-lock.json`; A6's row; the loop |
| 2 — entries 17, 19 and 20: `--fix` is no protection, the clean tree is no evidence; B1 and the trio compare the whole message | G3's row; F8; B1 and B2; the loop |
| 3 — write-back: the minimatch advisories, both `npm audit` summaries, ESLint 9's end of life, 10.17.0's `eslint-scope` | F5's minimatch bullet; commit 2's body; the write-back list; G1's *Rejected* |
| 4 — the language defaults' citation | G3's defaults bullet |

## Open questions for the engineer

None.

## Unverified

- Cypress at the base and at HEAD; K3's commands on a real-tree build; `npm ci` on a copy at the end state (F1).
- D15 item 5's test between two exports (F10 is copy against copy).
- The breaks of B1 (both), B2 and B5: named, not yet run.
- The host's Node version and that the Mac's `npm ci` accepts the new lock.
- The August compromise and its version list: read at the handoff from `npm view <pkg> time` and `versions` for the six releases and from OSV MAL-2026-11970 and MAL-2026-11971 with their two GHSA pages (design §6.9).
