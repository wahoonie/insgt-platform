# Review record — dependency upgrade slice 2a, insgt-ops

**Date:** 2026-12-08
**Branch:** `chore/dependency-upgrade-slice-2a`, base `d601df21` (`main`: production's `de3a8014` and two documentation commits), reviewed HEAD `86a498d7`, final `27e859e7` (the approved skill line, a write-back file). Both rounds reviewed `de3a8014...HEAD`: round 1 at `b0e2a1bd`, round 2 at `86a498d7`.
**Skill:** `predeploy-review-angular`, with the Codex step run in a detached worktree at each reviewed SHA
**Rounds:** two. Round 1 raised one finding of Claude's, against the plan, and three of Codex's, against the config. All four were verified and fixed: the plan in platform commits, the config in `bc90cc4f`, `ea8ed029` and `86a498d7`. Round 2 read the whole diff again and raised nothing. No finding is open.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `b0e2a1bd` | `86a498d7` |
| Claude | §2–§5 of the skill and the prompt's eight traps, finished before Codex's output was read | the same, over the whole diff; the changes since round 1 are the three fix commits |
| Model, effort | `gpt-6-astra`, `high`. Not `max`: the slice changes no runtime code, and its build is identical to production's | the same |
| Sandbox | `danger-full-access` in a detached worktree at `b0e2a1bd` (bubblewrap cannot create a namespace in this container; the probe chose worktree mode). The brief told it to write nothing and to run nothing in the real tree, and pointed it at the prompt, the plan, the design, the legacy file and the captured `--print-config` outputs | the same, at `86a498d7`, with round 1's fixes named and the outputs at that HEAD |
| Time (UTC) | 21:04 → 21:07 | 21:11 → 21:14 |
| Tokens, commands | 56,467; 17 | 62,880; 16 |
| Worktree and real tree after | worktree at `b0e2a1bd`, status empty; the real tree's HEAD and status unchanged (empty), `node_modules/.package-lock.json` unchanged. No Codex command wrote a file: it ran ESLint in memory. Worktree removed | the same, at `86a498d7`. Worktree removed |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C1 | claude | should-fix | The plan's coverage table had check rows naming no rule behind their proof type (S3, A1–A4, A6–A8, B1–B6), which the slice skill asks of every row that is not a spec | **Fixed** in platform `fcfab51`: each row cites K1–K4, D9's proof of equivalence or D15 item 5. No requirement, proof type or expected value changed |
| 1 | codex | should-fix | `eslint.config.js:8`: flat config lints dot-files and dot-directories, which the legacy config skipped. The plan had accepted the difference because no such file exists under `src` today | **Fixed** in `bc90cc4f`: `'**/.*'` joins the global `ignores`, with a comment. Verified on copies first: with `src/.scratch/example.html`, `src/app/.hidden.html` and `src/app/.hidden.ts` planted, the legacy config examined 1187 files and the flat one 1190, with 2 `no-negated-async` findings in them; with the pattern, 1187 and none. Scope 1 says nothing beyond today's rules and files applies, so the default is restored rather than accepted. Plan change `5ff0769` (Gap 3, B5) |
| 2 | codex | should-fix | `eslint.config.js:23`: the template plugin was not registered for `.ts` files, so `/* eslint-disable @angular-eslint/template/no-negated-async */` in a component failed lint with "Definition for rule … was not found" | **Fixed** in `ea8ed029`: the plugin is registered for `.ts` files as the legacy config did, with a comment. Verified: the legacy config passed that comment (exit 0), the flat one failed it (exit 1); after the fix, exit 0. The `.ts` file's `plugins` now print as the legacy set plus ESLint's core `@`. Plan change `5ff0769` (Gap 3, new boundary B7) |
| 3 | codex | nit | `eslint.config.js:88`: the reworded class-suffix note said both rules default to `["Component"]`; `directive-class-suffix` defaults to `["Directive"]` (`node_modules/@angular-eslint/eslint-plugin/dist/rules/directive-class-suffix.js:7`) | **Fixed** in `86a498d7`, naming both defaults. A fix commit, not an amend: the finding belongs to `97fbd890`, which is not HEAD. The reword the engineer asked for (Q3) stands: both rules were `error` in the recommended config until 20.0.0, which `npm pack` of 19.8.1 and 20.0.0 confirms |

Codex's remaining uncertainty: it did not rebuild or run Vitest or Cypress. The session did, at the final HEAD (*Evidence*).

## Round 2

No finding. Claude read the whole config again (`eslint.config.js:1–129`) and checked the remaining eslintrc defaults: `node_modules` is ignored by both formats, inline configuration is allowed by both, and the repo has no `.eslintignore`. Codex: "No new actionable findings in `d601df21..HEAD`. All three Round 1 fixes hold." Its own read-only lint runs examined 945 `.ts` and 242 `.html` files with 0 findings, and in-memory violations, inline templates included, gave matching diagnostics. Its uncertainty: no rebuild or test run (*Evidence*).

## Checked and clean

- **The prompt's eight traps.**
  1. The three `--print-config` comparisons are empty at every commit that touches the config, with severities mapped to numbers and nothing else normalised. Each difference outside `rules` is listed in the plan's Gap 3 table with its fate.
  2. The inline-template processor is set (`eslint.config.js:31`) and printed. With it removed, the planted run gave 2 problems, not 3 (break (ii)).
  3. 945 `.ts` and 242 `.html` at every commit. With `files: ['*.ts']`, lint examined the 242 `.html` files alone and exited 0 (break (i)): the count is the guard, not the exit status.
  4. No `eslint:recommended`, `tseslint` or accessibility layer. The two copied lists are byte-for-byte the plugins' `recommended.json` rules, in the same order.
  5. No package, version or range changes: `git diff --stat d601df21..HEAD -- package.json package-lock.json` is empty, and the parser stays one copy at 8.68.0.
  6. `.eslintrc.json` is deleted in `d5b4201e`, and no script sets `ESLINT_USE_FLAT_CONFIG` (`git grep -n -F ESLINT_USE_FLAT_CONFIG`: nothing).
  7. No version bump. D15 item 5's builds are clean exports of `de3a8014` and the slice's HEAD.
  8. The §1.3, D9 and D18 citations are carried word for word (`eslint.config.js:83`, `:124`); every one of the legacy file's 14 comment lines is in `d5b4201e`'s file.
- **Out of the diff.** No Angular, NgRx, state-layer, API-model, lazy-route, PWA or template change, so no Vitest or Cypress change is owed. No AB 723 or Fair Housing display change. `CLAUDE.md:36` and `knip.jsonc:12` are the only other files changed.
- **Outside insgt-ops, out of scope (writing skill files).** `/workspace/.claude/skills/angular-core/SKILL.md:390` says the suffix rules are off "in each repo's `.eslintrc.json`" and that both are `"error"` in the recommended config, which has been false since angular-eslint 20.0.0. `insgt-ops/.claude/skills/insgt-ops-angular-developer/SKILL.md:207` names `.eslintrc.json`. Both went to the engineer as drafts and were approved at Q5: insgt-ops `27e859e7` and platform `7b8082b`, each a commit of its own after the final checks.

## Evidence

Every check ran at `86a498d7`, the reviewed SHA, against `bin/dev api ops sidekiq` serving the tree (`/tmp/slice-dependency-upgrade-slice-2a/evidence/final/`). The final HEAD `27e859e7` differs from it by `.claude/skills/insgt-ops-angular-developer/SKILL.md` alone, one line.

- `--print-config` for `go-back.component.ts`, its inline template's virtual path and `app.component.html`: `rules` equal to the legacy outputs after severities are mapped to numbers; `plugins` equal as sets without flat config's `@`; unused-disable reporting off in both; the processor named for the `.ts` file.
- Lint exit 0, 0 findings, 945 `.ts` and 242 `.html` (`npx ng lint --format json`, counted by extension); `npm run lint` "All files pass linting".
- On a copy: the planted pair and the inline-template violation, 3 problems; with `prefer-inject` on, 839 findings, and with `prefer-control-flow` on, 1102, each all that rule.
- `bc90cc4f`, on a copy: `src/app/.hidden.ts`, `.hidden.html`, `src/.scratch/example.html` and `src/.scratch/deeper/nested/example.ts` and `.html` planted, the count stays 945 / 242; with `'**/.*'` removed, 947 / 245 with 5 findings.
- `ea8ed029`, on a copy: `go-back.component.ts` with `/* eslint-disable @angular-eslint/template/no-negated-async */` lints clean, exit 0; with the `.ts` block's plugin line removed, exit 1, "Definition for rule '@angular-eslint/template/no-negated-async' was not found".
- knip: output equal to its baseline.
- 44 files and 654 unit tests; `CI=true npm run build:prod` exit 0, 2.77 MB, 10 warnings.
- K3: the four control files at the root, no `dist/browser/`, the 9 unhashed files (`command find … -regextype posix-basic`), no inline `<script>`, one `onload`.
- K2: `npm ls --all` exit 0, nothing invalid or missing; a non-forced reinstall and `npm ci` on an export each leave the lock at `dfa1332e…`. K4: `overrides` removed on a copy, `ERESOLVE`, exit 1, vitest against `@types/node@12`.
- D15 item 5: clean exports of `de3a8014` and `86a498d7`, each with its own `npm ci`, built with `npm run build:prod`: `diff -r` without `ngsw.json` exit 0; the two `ngsw.json` files equal without `timestamp`; `@angular-eslint/builder` in no `dist/*.js`.
- Cypress: 67 specs, 496 tests, 495 passing, 18:53, the failure `floorplan-list.cy.ts:147`. Run alone 8 times: 1 passed, which K1 v10 makes a STOP. Every failure was at `:81`, `:134` or `:147` with the recorded text. **The engineer accepted the reading on 2026-12-08 as an exception to K1 v10, not as the rule met (Q5).** Between `b0e2a1bd`, where the same reading gave 5 of 8, and `86a498d7`, only `eslint.config.js` changed, which neither the dev server nor Cypress reads. The 16 logs are in `reviews/2026-12-08-slice-2a-floorplan-race/`, and the codebase notes' race entry has both readings.

The Codex runs, their briefs and outputs are under `/tmp/slice-dependency-upgrade-slice-2a/evidence/` (`60`–`63` for round 1, `70`–`73` for round 2), with the scratchpad brief files beside the session.
