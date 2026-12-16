# Review record — dependency upgrade slice 5, insgt-ops

**Date:** 2026-12-16
**Branch:** `chore/dependency-upgrade-slice-5`, base `9b0e1474` (`main`, release 9.75.0, which production runs). Round 1 reviewed `9b0e1474...02d722d4`. Final HEAD `02d722d4`.
**Skill:** `predeploy-review-angular`, with the Codex step
**Rounds:** one. Neither Claude nor Codex raised a blocker, should-fix or nit, so nothing was fixed and no second round ran. Four items outside the slice's scope are recorded below and in the codebase notes, *Found, not fixed (slice 5)*.

## Run configuration

| | Round 1 |
| :-- | :-- |
| Reviewed | `02d722d4`: `package.json` (2 lines) and `package-lock.json` (256 insertions, 443 deletions); no file under `src` or `cypress` |
| Claude | §1–§5 of the skill and the prompt's seven traps, finished before Codex's output was read. Skills read: `insgt-ops-angular-developer`, `angular-core`, `clean-typescript` |
| Model, effort | `gpt-6-astra`, `ultra`, as the run header printed it (`codex exec` 0.178.0); 87,370 tokens |
| Sandbox | `danger-full-access`, `--skip-git-repo-check`, on an rsync copy of the real tree at `02d722d4` with `node_modules`, `.git` and untracked files; `dist/` and `.angular/` excluded (anchored). See *The reviewer's copy* |
| Copy checked before the run | `cmp` of every `git ls-files` path: 1470 tracked files, none differing; 75,275 `node_modules` files in both trees; `node_modules/ajv/dist/ajv.js` present |
| Time | 18:38:05–18:41:03 UTC |
| Copy after | `git status --porcelain` empty |
| Real tree after | HEAD `02d722d4`, status empty |

## The reviewer's copy

The copy should have been a `git archive` of the reviewed SHA, as the slice-implementation skill's *Trial copies* rule says and slice 4's round did, so that no untracked file reaches a reviewer. It was an rsync copy, which carried the untracked `.npmrc` (the Font Awesome registry setting) and `cypress.env.json` (the Cypress users) into the directory Codex worked in.

What Codex's session file shows (`~/.codex/sessions/2026/12/16/rollout-2026-12-16T18-38-05-….jsonl`, 714,301 bytes, searched with counts only):

- `.npmrc` appears 5 times and `cypress.env.json` 6 times. Every occurrence is a filename: an `rg --files` command line and its listing, an `ls -a` listing, and a line of the repo's `CLAUDE.md` naming the file.
- The content markers count 0: `@fortawesome:registry`, `_authToken`, `npm.fontawesome.com/:`, `always-auth`, `npm config`, and the key names of `cypress.env.example.json` (`testUser`, `email`, `password`, `adminUser`, `photographerUser`).
- Three `rg --hidden` content searches covered both files, for ESLint terms only. No output line came from either file.

So no content of either file appears in Codex's session. Whether to rotate the Font Awesome token or the Cypress users is the engineer's call. The session's memory note that gave the rsync recipe is corrected.

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| — | claude, codex | — | No blocker, should-fix or nit | — |
| O1 | claude | out of scope | `cross-spawn` 7.0.6, the one critical in `npm audit` (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f: command and argument injection on Windows), at the base and HEAD, through `cypress` and `eslint`, development only. ESLint 9.39.3 and 10.16.0 both ask `^7.0.6`; 7.1.1 (2026-11-28) is inside it | Out of scope: a lock change outside the two packages (prompt Trap 4, design D3). Design §6.9; codebase notes, *Found, not fixed (slice 5)* |
| O2 | claude | out of scope | `DEPLOY.md:75`'s unhashed-file `find` lists 180 files of `dist/` under GNU find 4.10, against 8 on the Mac's BSD find | Out of scope (prompt, Out of scope 6). Design K3 v21 gives the portable form; `DEPLOY.md` for a later docs change |
| O3 | claude | out of scope | `^10.16.0` admits 10.17.0, whose `eslint-scope ^9.1.3` cannot share `@angular-eslint/template-parser` 22.8.0's exact 9.1.2 | Design D9 v21, a later pickup |
| O4 | claude | out of scope | The real tree's `node_modules` holds Linux bindings after the container's `npm ci`; the Mac needs `npm ci` before its next build | Handoff; codebase notes |
| N1 | claude, codex | note | The cache family's lower ranges (`flat-cache ^6.1.23`, `cacheable ^2.5.0`, `@cacheable/memory ^2.2.0`, `@cacheable/utils ^2.5.0`) would admit the August releases if the registry listed them; only `file-entry-cache` is ranged around its bad version by ESLint | Recorded: design §6.9 and the codebase notes; a lock change in that subtree repeats the cache-family check |

Codex's own readings, each consistent with Claude's and the slice's evidence:

- `ng lint` exits 0 on the copy, and probes show the TypeScript and template rules still report.
- Builder 22.8.0 and the parser accept ESLint 10. The parser's new optional `@typescript/native` peer is absent.
- Engines are met on Node 22.24.0.
- 62 changed lock records, 76 artifacts: every `resolved` is the npm registry over HTTPS, and every integrity matches the downloaded tarball.
- No missing or incompatible dependency or peer edge.
- The 35 added or changed entries are all development dependencies.
- None of the cache family is at a compromised version.
- No install lifecycle hook in the added tarballs.

Codex cited a CSA advisory (AD-2026-009) and Wiz's keyv list, which this session did not read; its version table matches the six releases the session read with `npm view` and the four advisory pages (design §6.9).

Codex review: run completed, exit 0. Findings disagreed with: none. Findings marked already-intentional: none.

## Checked and clean

- The prompt's traps:
  - 1: `--print-config` for the three paths differs from the base in the parser's version line only.
  - 2: lint examines 951 and 242 files, the dot-file run holds, and the processor is present (the trio's inline-template message).
  - 3: `eslint.config.js` is unchanged and the diff adds no `eslint-disable` line.
  - 4: no package is outside the frozen list. angular-eslint is unmoved, there is no umbrella package and there is one `eslint`. Every changed or removed lock entry is in ESLint's or the parser's tree, apart from the named `minimatch` dedupe and `@isaacs/nonrecursive-glob-match`'s `peer` flag. K8 flags none.
  - 5: no `.eslintrc*`, no `ESLINT_USE_FLAT_CONFIG`, and `@eslint/eslintrc` leaves the lock.
  - 6: `version` stays 9.75.0, and D15 item 5 compared two `git archive` exports on the container's filesystem.
  - 7: no config comment changed.
- Engines: ESLint 10.16.0, `espree` 11.2.0, `eslint-scope` 9.1.2 and `@eslint/{core,config-array,plugin-kit}` ask `^20.19.0 || ^22.13.0 || >=24`. The container runs v22.24.0, and D19 keeps the host at 22.22.3 or later.
- Peers: every `@angular-eslint/*` 22.8.0 package that names ESLint peers `^9.0.0 || ^10.0.0`, and `@typescript-eslint/utils` 8.74.0 peers `^8.57.0 || ^9.0.0 || ^10.0.0`. `npm ls --all` exits 0.
- `minimatch`: at HEAD its four consumers resolve the hoisted 11.0.12 (`evidence/review/minimatch-consumers.txt`).
- Lock sources: 0 exceptions among the 35 added or changed entries. The 6 Font Awesome Pro entries from `npm.fontawesome.com` are at both ends.
- §2–§5 of the skill: no application, state or template code changed. D15 item 5 shows the build equal to production's. Unit 698 and Cypress 512 of 512 at `02d722d4`.

## Unverified

- The Mac's `npm ci` against the new lock, and the portable K3 run on the Mac.
- Codex's claims about tarball contents and OSV records beyond the two advisories the session read.

## Evidence

`/tmp/slice-dependency-upgrade-slice-5/evidence/review/` (backed up to `~/.claude/slice-backups/dependency-upgrade-slice-5/`): `round1.diff`, `claude-round1.md`, `codex-round1.md`, `codex-round1.log`, `review-copy-check.txt`, `minimatch-consumers.txt`, `cache-family-ranges.txt`.
