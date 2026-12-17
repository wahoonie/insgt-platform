# Codex review in a worktree: why, what it confines, and slice 6

**Date:** 2026-12-17. Read-only investigation. No skill, config or app file was changed.
**Scope:** `codex-review`, `predeploy-review-angular`, `predeploy-review-rails`; the slice 6 review (platform `1231404`) and the slice 2b–5 reviews.

## Summary

- Worktree mode gives Codex a different starting directory, and that is all. Every review since September ran `danger-full-access`. Codex's own instructions in slice 6 said "No filesystem sandboxing - all commands are permitted. Network access is enabled." Nothing technical keeps Codex inside the worktree. The worktree's own `.git` file names the main checkout, and in slice 6 Codex read that file and went there.
- The skills give two reasons for the worktree, and full access defeats the second. `codex-review` (1d29051, 5 Nov) wants Codex kept off "the tree we ship from". `predeploy-review-angular` (28cb3b9, 16 Dec) wants Codex kept away from the untracked `.npmrc`, `cypress.env.json` and `.env`. Those files are still readable by absolute path.
- The slice 6 record understates what Codex did. The main session ran **two** commands in the real tree (`tsc` and the Vitest run), not one. Two sub-agents, which the record doesn't mention, executed code from the real tree's `node_modules`. Codex also read platform skills under `/workspace/.claude` and made 5 web calls. No credential reached any of the three session files (checked by count).
- Slices 2b–5 ran no build, test or install. Slice 6 is the only run in that range that executed anything in the real tree.
- The after-run checks can't see writes under ignored paths. Measured on a scratch copy: a cache-on Vitest run writes 226 files (6.78 MB) under `node_modules`. `git status --porcelain`, and `--ignored` too, report nothing. The cache-off command Codex used wrote nothing.
- A plain `node_modules` symlink (option b) fails the whole suite: 49 of 49 suites fail before a test runs.
- Recommendation: options **a + e**, details below. Option d is the only one that enforces anything, and it reverses a written rule.

## 1. History

| Skill | Introduced | Before |
| :-- | :-- | :-- |
| `codex-review` | `1d29051`, 2026-11-05 15:00 −0500, "chore: update slice implementation gates and codex effort" | `22cac27` (2026-09-04): `--sandbox danger-full-access` in the real tree, unconditionally. `cff757d` (2026-10-13): "Use `--sandbox read-only` first… If the run dies because the sandbox cannot start… re-run with `--sandbox danger-full-access` only on a fully committed tree. Check `git status --porcelain` immediately afterwards" |
| `predeploy-review-angular` | `28cb3b9`, 2026-12-16 19:04 UTC, "docs: run the Angular predeploy Codex review in a detached worktree" | `12e347f` (2026-09-10) added the Codex step as `codex exec -C "$REPO_DIR" -s danger-full-access`, "Commit the repo first so any stray write is recoverable, and check `git status` afterwards". `bd0ed1e` (2026-08-10) had no Codex step |
| `predeploy-review-rails` | **Never.** It still runs `codex exec -C "$REPO_DIR" -s danger-full-access` (`predeploy-review-rails/SKILL.md:94`) in the real tree, with "Commit the repo first… check `git status` afterwards" (`:117–118`) | Same since `12e347f` |

The recorded reasons, in date order:

1. **2026-11-02** (`d73dcd1`): `--sandbox read-only` fails, with "`bwrap: No permissions to create a new namespace`; Codex exits 0 and writes a 'review blocked' note" (`docs/architecture/rails-upgrade-virtual-tour-codebase-notes.md:453–455`).
2. **2026-11-03** (`3e5935b`): "A plain `rsync` minus `.git` and `.env` also carries `config/master.key`" into the Codex copy (`docs/plans/rails-upgrade-slice-4.md:926`).
3. **2026-11-05** (`1d29051`): the commit message gives no reason. The skill text does: "`worktree`: the sandbox can't start here. Codex runs with `--sandbox danger-full-access` inside a detached, disposable worktree at HEAD, so it never touches the tree we ship from. The container is the isolation boundary" (`codex-review/SKILL.md:98–102`). It says nothing about untracked files.
4. **2026-11-09**: "A git worktree holds tracked files only, so no `.env` and no `config/master.key` were present, which is Decisions 6's intent" (`docs/plans/rails-upgrade-slice-5.md:507`).
5. **2026-12-14** (`66779f2`): the slice-implementation copy rule. "A copy handed to a reviewer… is a `git archive`, so that nothing untracked leaves the tree." The worktree was added beside it by `28cb3b9` (`slice-implementation/SKILL.md:114`).
6. **2026-12-16** (`28cb3b9`), 23 minutes after slice 5's Codex run on an rsync copy that carried `.npmrc` and `cypress.env.json`: "Codex ran in the working tree, where it can read the untracked .npmrc, cypress.env.json and .env" (commit message; `predeploy-review-angular/SKILL.md:89–97`).

**The 5 November design discussion is not on disk here.** No Claude transcript in `~/.claude/projects/*` has an entry dated 2026-11-05. The starting evidence matches the skill text, with two corrections. The earlier fallback ran full access only "on a fully committed tree", and before 13 October the default was already full access in the real tree.

An inference that no record states: Codex exits 0 when bwrap blocks it (item 1), so `cff757d`'s "if the run dies" fallback could not fire. That fits `1d29051` replacing it with a probe up front and "Never let a review attempt fail into the fallback" (`codex-review/SKILL.md:104–106`).

## 2. Today's behaviour

The skill text:

- **Probe** (`codex-review/SKILL.md:82–95`): `if codex sandbox true >/dev/null 2>&1; then MODE=read-only; else MODE=worktree; fi`
- **Modes** (`:97–102`), as quoted in §1.
- **Run** (`:110–136`): `WT="/tmp/codex-review-wt-$REPO-$SHA"`, `git worktree add --detach "$WT" "$SHA"`, then `codex exec -C "$RUN_DIR" --model gpt-6-astra --config model_reasoning_effort="$EFFORT" --sandbox "$SANDBOX" -o "/tmp/codex-review-$REPO.md"`.
- **Brief** (`:137–196`): "Do not modify files. Do not implement fixes. Review the code that exists." It says nothing about running commands or staying in the directory.
- **Angular variant** (`predeploy-review-angular/SKILL.md:99–127`): the same worktree, but `codex exec -C "$WT" -s danger-full-access` with **no `--model` and no effort**. That contradicts `codex-review:32` ("Every run passes the model and the reasoning effort explicitly"). The brief again says only "Do not modify files." The skill's `allowed-tools` (`:5`) does not list `git worktree`.
- **Verification** (`codex-review/SKILL.md:202–212`; `predeploy-review-angular/SKILL.md:139–142`), four checks: worktree `status --porcelain` empty; worktree HEAD = `$SHA`; real HEAD and real `status --porcelain` unchanged.

Run here, from the scratchpad:

```
$ codex --version
codex-cli 0.178.0
$ <the probe as written>; echo "MODE=$MODE"
MODE=worktree
$ codex sandbox true; echo "exit=$?"
bwrap: No permissions to create a new namespace, likely because the kernel does not allow non-privileged user namespaces. See <https://deb.li/bubblewrap> or <file:///usr/share/doc/bubblewrap/README.Debian.gz>.
exit=1
```

The probe syntax noted for 0.166 (`:89`) still holds in 0.178.

`~/.codex/config.toml` sets `model = gpt-6-astra`, `model_reasoning_effort = ultra`, `sandbox_mode = read-only` (key names and these values only). The Angular command passes neither model nor effort, so its runs take `ultra`. At `ultra`, Codex spawned sub-agents in slices 3, 5 and 6; it did not at `high` (2b) or `max` (4).

## 3. Confinement

**Modes, per `codex exec --help`:** `-s, --sandbox <SANDBOX_MODE>` with `read-only`, `workspace-write`, `danger-full-access`. Also `--dangerously-bypass-approvals-and-sandbox` ("Intended solely for running in environments that are externally sandboxed"), `--add-dir` ("Additional directories that should be writable"), `-C` ("Tell the agent to use the specified directory as its working root"), `--worktree` ("Run the session in a new managed Git worktree") and `--cloud`. The help text names the modes but does not define them.

What `danger-full-access` meant in practice comes from slice 6's session file. The developer message (line 5) said: "`sandbox_mode` is `danger-full-access`: No filesystem sandboxing - all commands are permitted. Network access is enabled." The environment block (line 8) listed the worktree as the only workspace root, with `<file_system type="unrestricted" />`.

**Does any mode short of full access start here?** `read-only` does not (the probe). `workspace-write` was not run, since it is out of scope. The skill says it also "shell[s] out to bubblewrap" (`predeploy-review-angular/SKILL.md:131–133`). The block sits below Codex, so any bwrap-based mode would fail the same way:

- `/proc/sys/user/max_user_namespaces` = 160565, so the kernel allows user namespaces.
- `/proc/self/status`: `Seccomp: 2`, `Seccomp_filters: 1`, `CapEff: 0`.
- `unshare --user --map-root-user true` → `unshare failed: Operation not permitted`.
- `/usr/bin/bwrap` 0.12.0 is not setuid.
- `.devcontainer/docker-compose.yml` has no `security_opt`, `cap_add` or `privileged`.

So the container's default seccomp filter refuses unprivileged user namespaces.

**In worktree mode, what stops Codex reading or running outside the worktree?** Nothing technical:

- `-C` sets a starting directory. The brief forbids modification only.
- The worktree's `.git` file holds `gitdir: /workspace/apps/insgt-ops/.git/worktrees/<name>`. Codex printed it at 03:46:49 (session lines 50, 52).
- Codex runs as `vscode`, like everything else in the container.
- Within reach: every repo under `/workspace`, with their untracked `.npmrc`, `cypress.env.json`, `.env` and `config/master.key`. Also `~/.codex/auth.json` (bind-mounted from the Mac, `devcontainer.json:14`), `~/.claude`, Postgres at `db:5432` (`docker-compose.yml:24–27`; per the memory note it is a production restore), and the network.

The only boundary is the container, as `codex-review:101` says.

## 4. Slice 6

Main session `~/.codex/sessions/2026/12/17/rollout-2026-12-17T03-46-21-01a2821b-ab42-7d42-b3ba-4677ec005dab.jsonl` (630,008 bytes). It ran Codex 0.178.0, `gpt-6-astra`, `ultra`, `danger-full-access`, cwd `/tmp/codex-review-wt-insgt-ops-3512ad2e…`. It had two sub-agents: "Cicero" (`/root/cypress_review`, `…03-46-34-01a2821b-e0f5…`) and "Noether" (`/root/deps_review`, `…03-46-37-01a2821b-ec2a…`), both with the same cwd and sandbox.

**Commands outside the worktree, in order (UTC):**

| Time | Who | Command | Working directory |
| :-- | :-- | :-- | :-- |
| 03:46:49 | main | `cat .git` (found the main checkout) | worktree |
| 03:47:02 | main | `ls -ld node_modules /workspace/apps/insgt-ops/node_modules /tmp/node_modules /node_modules`: only the real tree's exists, exit 2 | worktree |
| 03:47:17 | Noether | read 7 `package.json` files under `/workspace/apps/insgt-ops/node_modules`; `git -C /workspace/apps/insgt-ops status --short; rev-parse HEAD` | worktree |
| 03:47:19 | main | `git -C /workspace/apps/insgt-ops rev-parse HEAD` → `3512ad2e…`; `status --short` | worktree |
| 03:47:28 | main | **`node node_modules/typescript/bin/tsc --project cypress/tsconfig.json --noEmit --incremental false`** | **`/workspace/apps/insgt-ops`** |
| 03:47:31 | Noether | `require('/workspace/apps/insgt-ops/node_modules/semver')` in an inline script; `node /workspace/apps/insgt-ops/node_modules/vitest/vitest.mjs --help` | worktree |
| 03:47:42 | main | **`node node_modules/vitest/vitest.mjs run --configLoader native --no-cache --no-fsModuleCache`** → 49 files, 698 passed | **`/workspace/apps/insgt-ops`** |
| 03:47:48–51 | Noether | `ls -ld` / `test -f` on `~/.local/share/vitest/` (a Vitest token file exists) | worktree |
| 03:47:51 | main | `rg --files /workspace -g AGENTS.md -g SKILL.md …` | worktree |
| 03:48:01 | main | `cat /workspace/.claude/skills/angular-core/SKILL.md` and `angular-unit-testing/SKILL.md` | worktree |

Command counts, own turns only: main 17, Cicero 5, Noether 11. Web calls: Cicero 4, Noether 1. Cicero also listed `/tmp` and `~/.codex` for `AGENTS.md`.

**Why it left.** The worktree had no `node_modules` (03:47:02). Codex's own words at 03:47:40, session line 117: "A clean checkout at the same commit has the dependencies installed, so I'm running the Vitest suite there with file caches disabled." It had confirmed that checkout's HEAD and clean status at 03:47:19. The sub-agents' messages to it are encrypted in the session file, so what Noether told it about Vitest's writes is unreadable.

**The brief** (session line 12) was the Angular skill's text verbatim with `219e0038`. It neither asked for a test run nor forbade one, and said nothing about the directory. It did ask for review of "Vitest coverage on state-layer changes".

**Against the record:** `2026-12-17-slice-6-insgt-ops.md:21–24` says one command ran in the real tree. There were two, plus Noether's code execution from the real tree's `node_modules`. The record's count search covered only the main file (`:26`). I ran the same counts on the two sub-agent files:

- `tools/b3-scan.mjs` with `B3_TRACKED_REPO` set: 0 for each of the five counted users. The two tracked placeholders appear twice, in Cicero's file, where it ran `cat cypress.config.ts`.
- `_authToken`, `npm.fontawesome.com/:` and `@fortawesome:registry`: 0 each.
- `.npmrc` appears 8 times in Cicero's file and 0 in Noether's; `cypress.env.json` 14 and 3. All are filenames, since every content marker is 0.

Whatever the 03:47 runs wrote under the real `node_modules` can't be re-examined now. `node_modules/.package-lock.json` is dated 2026-12-17 13:54:46, so the tree was reinstalled after the review. The record's same-night `find -newermt` (`:17`) is the only check, and it found nothing newer except `.git`.

## 5. Earlier reviews (2b–5)

Session files were matched by start time and cwd. Command counts exclude history a sub-agent inherits from its parent. Where a record gives a count, they agree.

| Slice, round | Session (start UTC) | Where Codex ran | Commands | Outside its directory | Build/test/install |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 2b r1 | 12-10 15:57:27 `01a260ac` | worktree, `high` | 24 (record: 24) | reads only: real `node_modules` (40 paths; the brief pointed there), the slice plan and design in `/workspace/docs`, `/tmp` listing; 1 web call | none |
| 2b r2 | 12-10 16:56:52 `01a260e2` | worktree | 16 (16) | reads only: real `node_modules`, `/workspace/docs`, two `/tmp` evidence folders; 1 web call | none |
| 2b r3 | 12-11 13:20:00 `01a26542` | worktree | 27 (27) | reads only: real `node_modules`, `~/.npm/_cacache`, `~/.cache/Cypress`, a platform skill | none |
| 3 r1 | 12-14 17:12:32 `01a2758a` + 3 sub-agents | `git archive` copy, `ultra` | 19 + 19 + 19 + 17 | `workdir` in the sibling review folder (plan, prompt, diff) only; no `/workspace` path | none |
| 3 r2 | 12-14 18:46:15 `01a275e0` + 3 | copy | 24 + 16 + 23 + 15 | none | none |
| 4 r1 | 12-15 19:34:19 `01a27b32` | copy, `max` | 44 | none | none |
| 4 r2 | 12-15 19:50:23 `01a27b41` | copy | 35 | none | none |
| 5 | 12-16 18:38:05 `01a28025` + 3 | rsync copy (with secrets, as recorded) | 11 + 7 + 7 + 9 | none beyond `AGENTS.md` lookups in parent directories; 7 web calls (main 3, sub-agents 4) | none |

"Build/test/install" means no `vitest run`, `ng`, `npm ci/install/test/run`, `npx`, `tsc` or `cypress run`. The only hits were these words inside `rg` patterns.

A sweep of all 172 worktree-mode sessions on disk only counted explicit `workdir` arguments, so absolute-path reads without one are missed. (`~/.codex` is the Mac's, so the sweep spans other projects.) It found two more insgt cases:

- **2026-11-10** `01a1c6b0`, insgt-api: four reads with `workdir` in installed gem sources under mise.
- **2026-11-18** `01a1ef8f`, insgt-api, worktree at `c767595…`: two commands with `workdir` `/workspace/apps/insgt-app`, another repo's real tree. They read its `node_modules`, and one ran `node` with `require('jsdom')`. `docs/plans/crmls-mapping-defects.md`, which names that SHA (`:516`), never mentions jsdom.

## 6. What the verification can see

Its checks (`codex-review/SKILL.md:205–208`): worktree `status --porcelain` empty; worktree HEAD; real HEAD; real `status --porcelain`. The Rails skill has only "check `git status` afterwards" (`predeploy-review-rails/SKILL.md:118`).

In the real insgt-ops tree, `git --no-optional-locks status --porcelain --ignored` lists these present paths that `--porcelain` never shows:

```
!! .DS_Store
!! .angular/
!! .npmrc
!! cypress.env.json
!! cypress/.DS_Store
!! cypress/downloads/
!! cypress/screenshots/
!! dist/
!! node_modules/
!! src/.DS_Store
!! src/app/.DS_Store
!! src/app/marketing-sources/.DS_Store
!! src/app/marketing-sources/data-access/.DS_Store
```

Also hidden, though none exists yet: anything `.gitignore` matches, including `/tmp`, `/coverage/*`, `.env`, `/.github`, `/cypress/videos`, `.vscode/*` and `/.idea`. Also `.git/` itself, including `hooks/` and `config`, which a worktree shares with the main checkout. And everything outside the tree: home, `/tmp`, other repos.

`--ignored` alone doesn't close the gap. It reports `!! node_modules/` as one line, so 226 new files under it changed nothing in its output (§7b). `--ignored -uall` does list them, 75,089 lines on the copy, but only as new names. A changed ignored file (an edited `.npmrc`, say) looks the same before and after. Only a manifest with sizes and times, or hashes, catches that.

## 7. Options

### Measurements for b (scratch copy)

**The copy:** `rsync -a --exclude /dist --exclude /.angular --exclude /.npmrc --exclude /cypress.env.json --exclude /.env` of the real tree, with `.git` and `node_modules`.

- Checked: all 1470 `git ls-files` paths `cmp` equal, none missing; 74,779 `node_modules` files in both; no secret file in the copy.
- Each run: a manifest of path, size and mtime before and after, `git status --porcelain` and `--ignored` before and after, `/tmp`'s children before and after, and `find -newer` over home and `/tmp`.

| Run | Tests | Written in the copy | `status --porcelain` | `--ignored` |
| :-- | :-- | :-- | :-- | :-- |
| A: Codex's command (`--configLoader native --no-cache --no-fsModuleCache`) | 698 passed | nothing: 0 new, 0 changed, no directory mtime moved (run twice) | unchanged (empty) | unchanged |
| B: `vitest run` (as `npm test`), first run | 698 passed | 226 files, 6,784,159 bytes, all under `node_modules`: `.vitest-cache/` 224 files 6,777,626 B; `.vite/vitest/CACHEDIR.TAG` and `.vite/vitest/<hash>/results.json` 6,533 B; empty `.vite-temp/` | unchanged | unchanged |
| B2: the same again | 698 passed | `results.json` rewritten; `.vite-temp/` mtime moved; nothing new | unchanged | unchanged |
| Symlink: a worktree from the copy's own `.git` at `3512ad2e`, `node_modules` → the copy's | **49 of 49 suites failed, 0 tests**: `Cannot find module '/@fs/…/ops-copy/node_modules/@angular/compiler/fesm2022/compiler.mjs'` (the `setupFiles` entry resolves to its real path outside the root) | nothing | worktree empty; `check-ignore`: `.gitignore:8:/node_modules` | — |
| Symlink plus `node --preserve-symlinks --preserve-symlinks-main` | same failure | nothing | empty | — |

Outside the copy, in every run, the only change was `/tmp`'s own mtime, with no child of `/tmp` left added or removed. It appeared with caches off too, so it can't be pinned on Vitest. `~/.claude.json` changed during run A's window; that is Claude Code.

A cache-on run through the symlink was not done, since cache-off already fails. Hard links from the real tree into a `/tmp` worktree are impossible: `/tmp` is overlay and `/workspace` is VirtioFS.

### Table

| Option | Costs | Leaves open |
| :-- | :-- | :-- |
| **a.** Codex only reads. The brief forbids builds, tests, installs and type checks, and says to stay in the worktree. The session hands it the unit log from `$SHA` | Two brief edits, in `codex-review`'s brief and the Angular one, and the Rails skill once it gets a worktree. The log is free: §4 of the Angular skill already requires the session's `npm test` result at HEAD (`predeploy-review-angular/SKILL.md:71–75`). Codex loses running as a way to test its own hypotheses; in slice 6 the session ran the unit suite itself (record `:66`). Evidence the instruction is followed: 2b ("run no build or test") and 4 ("run no build, install, test, git or network command") ran none in 146 commands (67 and 79) | Enforcement is the prompt only. Reads by absolute path, the real tree's secrets included, stay possible. So do network and writes anywhere in the container |
| **b.** `node_modules` symlinked into the worktree | The suite fails 49/49 as measured. Making it run needs a Vite option (`resolve.preserveSymlinks` or `server.fs.allow`), in a tracked config or a scratch override; not tried. Cache-on runs would then write 226 files (6.78 MB) into the **real** `node_modules`, invisible to all four checks and to `--ignored`. Cache-off writes nothing | Everything a leaves open. It also gives Codex a direct, sanctioned path into the real tree, the opposite of the worktree's purpose |
| **c.** The worktree gets its own install | `npm ci` per review: about 515 MB, 74,779 files, Linux bindings; time not measured. The lock resolves 6 `@fortawesome` packages from `npm.fontawesome.com` (1011 others from `registry.npmjs.org`); three are the "sharp" icon sets. `npm ci` follows the lock's URLs, so it needs the `.npmrc` token in the worktree (removed again before Codex starts), as `scripts/rehearse-update.mjs` `buildFromCommit` already does (codebase notes `:396`), or a cache hit by integrity from `~/.npm/_cacache` (1.5 GB present; `--offline` untested). Slices 3 and 4 did this on a `git archive` copy with hard-linked `node_modules` | Reads outside (the real `.npmrc` is still at its absolute path), network, writes to home. Writes inside the worktree's own `node_modules` are invisible to the checks but harmless to the real tree |
| **d.** A real sandbox | Needs user namespaces: a seccomp profile in `docker-compose.yml` that permits `clone`/`unshare` with `CLONE_NEWUSER`, or more privilege. That reverses `codex-review:101–102` ("Do not loosen container seccomp or AppArmor to make bwrap work") and is out of this task's scope. Alternatives, all unverified: run Codex on the Mac (Seatbelt) against a Mac-side worktree; `codex exec --cloud`; setuid bwrap | Read-only blocks writes but not reads; the Angular skill already notes "a read-only run on the real tree can still read those files" (`:96–97`). Whether reads can be limited (`codex sandbox` has `--sandbox-state-readable-root`) is unchecked. Network depends on the mode |
| **e.** No change; verification extended to ignored paths | A manifest of the real tree (path, size, mtime; `.git/objects` and `.git/worktrees` excluded, `.git/hooks` and `.git/config` kept) before the run and after. The same for `~/.local/share/vitest` and `/tmp`'s children. A few lines in `codex-review`'s verification. The slice 6 record already did a version of this by hand (`find -newermt`, `:17`) | Detection after the fact, not prevention. Reads and network are unaddressed, and so are writes to other repos or home outside the listed paths |

## Recommendation

**a + e, keeping the worktree.**

- **Why a:** slice 6 is the only run in 2b–6 that executed anything in the real tree, and its brief was the only one with no rule on running. The briefs that said "run nothing" were followed, and the session already has the log Codex went looking for.
- **Why e:** it makes the after-run check able to see the 226-file class of write that it measurably can't see today.
- **Why not b:** the suite doesn't run through a plain symlink, and cache-on writes would land in the real tree.
- **Why not c:** it is heavier and needs the registry token or a warm cache, yet leaves reads where they are.
- **d:** your decision. It is the only option that enforces anything, and it reverses a written rule.

Three related gaps, outside a–e, that this turned up:

1. `predeploy-review-rails` has no worktree at all (`:94`).
2. The Angular command passes no model or effort, so `config.toml`'s `ultra` applies, and `ultra` spawns sub-agents whose session files a count search must also cover.
3. The slice 6 record should say two commands, and mention the sub-agents.

### Draft rule (not applied)

For `codex-review/SKILL.md`, *Per-repo run*, and the predeploy skills' briefs:

> **Codex works in the worktree and runs nothing.** Before the run, the session runs the unit suite at `$SHA` in the real tree (`npm test`, or `bundle exec rspec`) and writes its log to `/tmp/codex-review-$REPO-unit.log`. The brief adds: "Work only inside this directory. Its `.git` file names the main checkout: do not read, list or run anything there or anywhere else under /workspace. Do not run builds, tests, installs or type checks. The unit run at this commit is in /tmp/codex-review-$REPO-unit.log; read it instead."
>
> **Read-only verification** adds two checks. (1) A manifest of the real tree, ignored paths included, taken after the worktree is added and again after the run, with `find "$ROOT" \( -path "$ROOT/.git/objects" -o -path "$ROOT/.git/worktrees" \) -prune -o -printf '%y\t%P\t%s\t%T@\n' | sort`. Any difference fails the run. (2) Every command in Codex's session files, the main file and each sub-agent's, read for a `workdir` or path outside the worktree other than the log. Any such command fails the run, whatever it did.

## Not checked

- What the 5 November discussion said. No transcript from that date is on disk.
- Whether `workspace-write` starts, or `codex exec --worktree` or `--cloud` behave usefully here. Only `--version`, `--help` and the probe were run.
- Whether Codex's read-only sandbox can limit reads.
- Whether `npm ci --offline` in a worktree without `.npmrc` succeeds from `~/.npm/_cacache`. Also whether the three "sharp" Font Awesome packages are served only by the authenticated registry; that is from knowledge, not checked.
- Whether a Vite `resolve.preserveSymlinks` override makes option b run, and what a cache-on run through the symlink writes.
- What Codex's 03:47 `tsc` and Vitest runs wrote in the real tree, beyond the record's same-night `find`. `node_modules` was reinstalled at 13:54:46.
- What moved `/tmp`'s mtime during each measured run.
- What the sub-agents told the main session. Those messages are encrypted.
- Network use by shell commands, as opposed to `web__run` calls. Also, the sweep beyond 2b–6 caught only explicit `workdir` arguments.
- The `.git` change the slice 6 record saw after the run (`:17`), and whether the Rails reviews' sessions read untracked files.

## Evidence

Scripts and outputs are in `/tmp/claude-1000/s/390591855262/scratchpad/` (`measure/`, `outside.py`, `escapes.py`, `runs.py`, `sweep.txt`), with the scratch copy at `ops-copy/` and its worktree at `ops-copy-wt/`. The scratchpad can be cleared; the numbers above stand without it. Session files are under `~/.codex/sessions/2026/{11,12}/`.
