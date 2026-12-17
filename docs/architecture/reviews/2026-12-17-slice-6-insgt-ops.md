# Review record — dependency upgrade slice 6, insgt-ops

**Date:** 2026-12-17
**Branch:** `chore/dependency-upgrade-slice-6`, base `219e0038` (`main`: slice 5's merge, whose build equals production's `9b0e1474`). Round 1 reviewed `219e0038...3512ad2e`. Final HEAD `3512ad2e`; the review changed no insgt-ops file.
**Skill:** `predeploy-review-angular`, with the Codex step
**Rounds:** one. Neither Claude nor Codex raised a blocker or should-fix. Claude raised three nits, and each was left as it stands, for the reasons below. So nothing was fixed and no second round ran. Five items outside the slice's scope go to the design's §6.10 and the codebase notes, *Found, not fixed (slice 6)*.

## Run configuration

| | Round 1 |
| :-- | :-- |
| Reviewed | `3512ad2e`: 10 files, 645 insertions, 1054 deletions. `package.json`, `package-lock.json`, `CLAUDE.md` (Trap 8), `vitest.config.mts` (one comment), `cypress.config.ts` and `cypress.rehearsal.config.ts` (one comment and one line each), `cypress/support/commands.ts` and three `cypress/e2e` specs. No file under `src` |
| Claude | §1–§5 of the skill and the prompt's nine traps, finished before Codex's output was read. Skill sections read: `angular-core` §7 (Testing), `clean-typescript` *Type vs. Interface*, `insgt-ops-angular-developer`'s test lines |
| Model, effort | `gpt-6-astra`, `ultra`, as the run header printed it (`codex exec` 0.178.0); 59,256 tokens |
| Sandbox | `danger-full-access` in a detached worktree at `3512ad2e`. That holds tracked files only: `ls -a` found no `.npmrc`, `cypress.env.json` or `.env` in it before the run |
| Time | 03:46:21–03:48:13 UTC |
| After | Worktree clean at `3512ad2e`, then removed. Real tree HEAD `3512ad2e`, `git status --porcelain` empty before and after, and nothing in it newer than the run's start but `.git` (`find -newermt`) |

## Where Codex worked

The skill runs Codex in the worktree so that no untracked file reaches it. Codex kept its reading there, but ran one command in the real tree. It also read the real tree's installed Vitest sources:

- `node node_modules/vitest/vitest.mjs run --configLoader native --no-cache --no-fsModuleCache`, with `workdir` `/workspace/apps/insgt-ops`. The worktree has no `node_modules`. The caches were disabled, and the tree shows no write.
- `rg` and `sed` over `/workspace/apps/insgt-ops/node_modules/vitest/dist/chunks/*`, to confirm that run would write nothing.

What its session file shows (`~/.codex/sessions/2026/12/17/rollout-2026-12-17T03-46-21-01a2821b-….jsonl`, 630,008 bytes, searched by counts only):

- `.npmrc`, `_authToken`, `npm.fontawesome.com/:` and `@fortawesome:registry` each count 0.
- The B3 scan (`tools/b3-scan.mjs`, narrowed rule) counts 0 for each of the five users the specs read. The only values present are `schedulerUser.password` and `processorUser.password`, twice each: the placeholders the tracked `cypress.config.ts` declares, which Codex printed with `cat cypress.config.ts` in the worktree.
- `cypress.env.json` appears 6 times, each as a filename.

So no untracked file's content reached Codex. The step still ran a command where the skill says it should not. A later review that needs installed packages could symlink `node_modules` into the worktree, or say in the prompt that commands run in the worktree only.

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| N1 | claude | nit | `TestUserCredential` (`cypress/support/commands.ts:50–53`) is an `interface`. `clean-typescript` prefers `type` for an internal shape nothing extends | Not changed. The plan's G2 named the interface, and the engineer approved it at the plan gate. It sits in the `declare global { namespace Cypress { … } }` block, beside the `Chainable` interface that block merges |
| N2 | claude | nit | The configs' new comment cites `dependency-upgrade.md §1.3`, a file in the platform repo, not insgt-ops, without saying so | Not changed. The comment's text is the plan's (commit 2's *Approach* line), approved at the plan gate, and §1.3 carries the entry from design v23 |
| N3 | claude | nit | `CLAUDE.md` Trap 8 says a resolve from the lock and one from scratch both pass with no entry. At commit 3, under npm 10.9.9, the from-scratch resolve crashes on Vitest 4's optional-peer loop (*Plan changes*, 1). It is true at HEAD, and at commit 3 under npm 11.21.3 | Not changed. The sentence is accurate at HEAD, the state a reader opens. The commit 3 caveat is in the codebase notes, *Found, not fixed (slice 6)* |
| O1 | claude | out of scope | The reducer break that resets `setPerPage` to page 2 (`user-directory.reducer.ts:86`) stays green. No spec asserts the page after `setPerPage`. It is green at the base under Vitest 4.1.10 too (24/24, then 698/698), so the gap predates the slice | Out of scope 2: no spec under `src` changes. Design §6.10; codebase notes |
| O2 | claude | out of scope | npm 10 cannot install Vitest 4 without a lock: `build-ideal-tree.js:1289`, `#loadPeerSet`, on the optional-peer loop `vite` → `@vitejs/devtools` → `@vitejs/devtools-vitest` → `vitest` | Codebase notes, with the chain and the repro |
| O3 | claude | out of scope | knip 6.55.0's four configuration hints: `ignoreDependencies` entries for `animate.css`, `jquery`, `js-cookie` and `blueimp-load-image` are no longer needed | Codebase notes (plan G8). `knip.jsonc` is the engineer's |
| O4 | claude | out of scope | Three custom commands with no caller in `commands.ts` | Codebase notes |
| O5 | claude | out of scope | `ws` 7.5.14's two placements (nested under `chrome-remote-interface` step by step, hoisted in one command), and the musl bindings npm installs on glibc from a lock without `libc` | Codebase notes (plan F4) |
| A1 | claude | already intentional | The password `type()` calls in `loginAsSales` and the three specs pass no `{ log: false }` | Plan G2, *Not changed*: in run mode the command log reaches neither standard output nor a screenshot, so the exposure is unchanged |
| A2 | claude | already intentional | `cypress.rehearsal.config.ts` changes in commit 2, beside the version. Out of scope 7 asks for a rehearsal-config change in a commit of its own, proven red and green | Plan commit 2 and gate answer 1 put it there; the key exists only from 16 (G3 row 4). The line takes effect: the `'legacy'` deprecation warning prints in K7's own log at commit 2 and at HEAD, 2 lines each, and not at the base, 0 (`c2-k7.log`, `head-k7.log`, `real-base-k7.log`) |
| A3 | claude | already intentional | The moved steps keep `button[type="submit"]` rather than a `data-cy` selector | Out of scope 5: no new `data-cy` attributes. The selector is the base's, moved into the callback |

Codex's own readings, each consistent with the slice's evidence:

- 698 Vitest tests passed in 49 files, with file caches disabled (in the real tree, as above).
- The Cypress TypeScript program passes.
- The package and lock declarations and the dependency and peer ranges are consistent.
- The migrated login commands keep their command order and the existing assertions.

Codex review: run completed, exit 0, "No actionable findings". Findings disagreed with: none. Findings marked already intentional: none. Codex said it did not run a fresh install, the production build, Cypress or the rehearsals. The slice ran each (verification report).

## Checked and clean

- The prompt's traps:
  - 1: no `expose` in `cypress` or either config. No `cypress.env.json`, `.env` or `.npmrc` in any commit. No password literal among the added lines. B3 at HEAD: 0 for the five users read, under the narrowed rule (*Plan changes*, 2). The reviewer's copy was a worktree, apart from *Where Codex worked*.
  - 2: the configs' diff is 4 lines, the comment and the `visibilityStrategy` line in each, so `specPattern` is unchanged. Every read wraps its steps in `cy.env(...).then`. B2's break (`['adminUsr']`) goes red, which shows the sign-in waits on the read. The one `cy.session` hit is the existing comment saying sign-in avoids it. 70 specs, 512/512.
  - 3: B1 ran at the base and at HEAD. `ACCOUNT_PASSWORD`'s wrong value is red (422), then green (200), at commit 1 and at HEAD.
  - 4: no `retries`, timeout, `keystrokeDelay` or `forceHttp1` among the added lines. The two `'legacy'` lines carry gate answer 1. `floorplan-list` is 5/5 under K1 v17.
  - 5: 698 tests with names identical to the base's. No file under `src`. `vitest.config.mts` changes in one comment.
  - 6: no `overrides` block and no `$` reference at HEAD. The deletion rests on from-scratch resolves at commit 4 and HEAD under npm 10.9.9, and at commit 3 under npm 11.21.3. `@types/node` is 22.20.7.
  - 7: K8, 91 entries, none flagged. Lock sources, 0 exceptions among the changed entries. Install scripts, the same 7 at both ends.
  - 8: K7 ran at the base, after commit 2 and at HEAD, never with `--skip-build`. No file under `scripts` or `cypress/rehearsal` changes.
  - 9: `version` stays 9.75.0. D15 item 5 compared two `git archive` exports on the container's filesystem, and both diffs are empty.
- §2–§5 of the skill: no application, state or template code changed, and D15 item 5 shows the build equal to production's.

## Unverified

- *Done after the review:* the Mac's `npm ci` against the new lock, and `npm run test:e2e:open` (A12, by the engineer on 2026-12-17, after the handoff report). Cypress 16.5.1 opened and `sign-in-email.cy.ts` passed in Chrome 159, not Electron, because Electron is deprecated (`dependency-upgrade.md` §1.3).

## Evidence

`/tmp/slice-dependency-upgrade-slice-6/evidence/review/` (backed up to `~/.claude/slice-backups/dependency-upgrade-slice-6/`): `round1.diff`, `codex-round1.md`, `codex-round1.log`, `codex-session-b3.json`.
