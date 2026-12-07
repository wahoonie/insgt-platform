# Dependency upgrade — slice 1: Angular 20

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v7) §1.3, §2, §3.1–§3.4, §4 D1–D5, D8, D15, D16, D19–D22, §6.0, §6.1 row 1, §6.2, §7.1 OD1 and OD12, §7.5; and `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 compare against. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.

## Scope

1. K7 (OD16, §7.5), first: `--from <commit>` in `scripts/rehearse-update.mjs`, and the reverse case, each proven on Angular 19 before any `ng update`.
2. D1 and D22: `ng update` core and CLI from the floors 20.3.35 / 20.3.43, then Material from 20.2.14 (`cdk`, `google-maps`, `material-moment-adapter` with it), each naming the exact version taken. Schematic edits are kept as the schematic wrote them.
3. D2: TypeScript from 5.9.3, within D22's tilde.
4. D3 column 1: NgRx 20.1.0 (six packages, via `ng update @ngrx/store@<version>`), ng-select 20.7.0, angular-fontawesome 3.0.0, ng2-file-upload 9.0.0, angularx-qrcode 20.0.0, angular-eslint 20.7.0 (five packages); D8: `@fortawesome/fontawesome-svg-core` 7.3.1. All floors (D22).
5. `overrides`: D4's `ng2-file-upload` entry deleted; D5's `vite` entry removed or rewritten; D21's `vitest` entry added.
6. §1.3: `@angular-eslint/prefer-inject` set to `"off"`, with a comment citing §1.3.
7. §3.4 "→ 20" rows and §6.0 K5: every v20 update-guide step applied or shown not to apply.
8. Write-back beyond the skill's own:
   - `insgt-ops/CLAUDE.md`'s Architecture version line and Trap 8 (D4, D5, D21);
   - the "older `browser` builder" sentence in `DEPLOY.md` (§2.4 item 1);
   - the insgt-ops cell at platform `CLAUDE.md:29` (D20);
   - a draft of the `insgt-ops-angular-developer` skill changes Angular 20 needs, shown to the engineer and not written without approval (D20).

## Out of scope — do not touch

1. Angular 21 or 22, TypeScript 6, zone.js, ESLint 10, flat config (slice 2a), Cypress, the Vitest version, Tailwind, `@types/node`, `ng2-charts`, the builder package move (D17) — later slices (§6.1).
2. Any lint finding in slice 0's baseline, the three budget warnings and the CommonJS warnings of §2.2.
3. `*ngIf` → `@if` (slice 10, D18), standalone conversion, signals, OnPush, the `inject()` migration (§1.2, §1.3). Any change to slice 0's `ErrorHandler`, rehearsal script or specs (D16), except in OD16's two commits (K7, §7.5).
4. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, the `@types/node` override, any `overrides` entry beyond Scope 5.
5. Hash routing, `ngsw-config.json`, the deploy scripts, the platform `CLAUDE.md` except the cell of Scope 8 (OD20), and writing to any skill file (Scope 8 drafts only).

## Prerequisites

1. Slice 0 merged and deployed: release `1796233756`, 2026-12-02 17:49 UTC, `a0aee685` on `main`, version 9.70.0. Its baseline window is D15 item 6's. `main` at `a0aee685` or a descendant.
2. The insgt-ops tree clean at the start, `package-lock.json` included. The 2026-12-03 prune came from container setup, since fixed (codebase notes, *The lockfile*; K2).
   - A pruned lock is restored with `git checkout -- package-lock.json && npm ci`. It is never repaired, regenerated or committed.
   - Run `git status --short package-lock.json` after every npm command (K2).
   - The lock's root `version` reads 9.69.0 against `package.json`'s 9.70.0. The first install rewrites that line, and the change belongs to that commit.
3. Start with `npm ci` in the container, before reproducing the baseline. A container created before platform commit `7a7928d` may hold a `node_modules` 13 packages short (§6.2).
4. Slice 0's results reproduced before the first change, as the codebase notes record them (*Baselines slice 1 reproduces*). A different result is a STOP.
   - Lint: exit 0 with 0 findings over 941 `.ts` and 242 `.html` files.
   - Unit: 654 tests in 44 files or more.
   - `build:prod`: exit 0, with 2.69 MB initial.
   - Cypress: exit 0, with 67 specs and 496 tests or more.
   - K2 and K3 as recorded.

## Acceptance

1. `npm ls @angular/core @angular/cli @angular/material @ngrx/store typescript @ng-select/ng-select @fortawesome/angular-fontawesome @fortawesome/fontawesome-svg-core ng2-file-upload angularx-qrcode @angular-eslint/builder vitest` prints the versions frozen at the plan gate (D22). `npm ls @fortawesome/fontawesome-svg-core` prints a single version (D8).
2. §6.0 K2: `npm ls` exit 0 with no `invalid` or `missing`; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1:
   - Lint: exit status and finding count equal to slice 0's baseline, over the files slice 0 counted. The two planted violations still fail it on an rsync copy. The count with `prefer-inject` on is reported (OD13).
   - Unit: `npm run test` at slice 0's count or more, none removed.
   - Build: `npm run build:prod` exit 0.
   - Cypress: exit 0, with no spec or test count below slice 0's.
4. §6.0 K3:
   - the four control files at the root of `dist/`, and no `dist/browser/`;
   - no inline `<script>` in `dist/index.html`, and no inline event-handler attribute but `onload="this.media='all'"` (finding 22);
   - `DEPLOY.md`'s unhashed-file `find` listing only `CONTROL` and `UNHASHED` files;
   - the initial bundle reported against 2.69 MB.
5. §6.0 K4 for each remaining `overrides` entry, and K5's table.
6. §6.0 K7 from `--from a0aee685`: the reload, open-tab and reverse cases, with their output. Also `node scripts/rehearse-update.mjs error-report` with its eight cases passing at this slice's HEAD, because slice 0's handler must report the same way on Angular 20 (D16).
7. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
8. Engineer's: §6.0 K6 smoke on the dev build. The session prepares the list of surfaces and the URL; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. OD1 is answered: D3 stands. The trial still runs, to find which packages go on each `ng update` command line together (§6.2). Every trial runs on an rsync copy in the scratchpad, never on a branch of the real tree, with the versions frozen at the plan gate (D22).
2. D5: the two advisories behind the vite override, and whether vite 7.3.7 carries the fixes.
3. Release notes, read against this repo's call sites:
   - ng-select 15–20;
   - angular-fontawesome 2.0 and 3.0;
   - Font Awesome 7's core against 6 (D8);
   - ng2-file-upload 9 and angularx-qrcode 20, beyond the peer bump (§8);
   - for each package, the releases between §4's version and the one taken (D22).
4. D21: whether npm accepts the nested `$vitest`, resolved from scratch as well as against the lock (Trap 8's `$@types/node` passed only with a lock), with `npm ls` (K2); and D21's `angular.json` check at this slice's HEAD.
5. §2.4 item 2: why `ng update` lists 20.3.9, and the command that lands the version Gap 6 picks. Every `ng update` names an exact version (D1).
6. D22: the version of each package in Scope 2–4, frozen at the plan gate. `@angular/core` 20.3.36 is admitted from 2026-12-09 16:08 UTC; whether it is a security fix is unknown (§1.1).
7. K8: whether `ng update` honours `npm_config_before` (slice 0 tested `npm install` only). Also, how the lock entries from `npm.fontawesome.com` are dated and held to seven days.
8. §3.4 → 20, `provideBrowserGlobalErrorListeners()`: whether the update adds it. Adopting it changes slice 0's listeners, so the plan takes it to the engineer at its gate.
9. K7: how `--from` checks out and installs A outside the repo, and whether Angular 20 changes `/ngsw/state`'s text. Also, whether the reverse case fits in OD16's two commits; if it does not, that is a question for the engineer at the plan gate (K7, §7.5).

## Traps for the review

1. A hand edit inside a schematic's commit, or a schematic's edit reverted without a line in the plan.
2. `moduleResolution`, `baseUrl` or any other tsconfig change beyond what the v20 guide names.
3. A lint rule turned off other than `prefer-inject` (§1.3), a spec skipped, or a budget raised to get a check green.
4. A version not on the list frozen at the plan gate, a `"latest"` or widened range, or a lock diff that touches a package no Scope item explains.
5. A `dist/` layout change (K3), or `ngsw-worker.js` patched (`insgt-ops/CLAUDE.md` Trap 2).
6. Slice 0's handler, rehearsal script or specs changed outside OD16's two commits, or changed to get a check green.
7. A lock entry younger than seven days at install without the engineer's override in the record (K8).
8. Two Font Awesome cores in the tree (D8).

## Commit sketch

In order:
1. `build: rehearse updates from production's commit` (Scope 1).
2. `build: upgrade angular to 20`: the `ng update` commits, one per command. Companions, D21's entry among them, go with the command that needs them.
3. `build: upgrade angular material to 20`.
4. `build: upgrade ngrx to 20`.
5. `build: upgrade the font awesome core to 7`.
6. `build: drop the overrides angular 20 no longer needs`.
7. `docs: record angular 20 in the repo instructions`, with the platform `CLAUDE.md` cell in a platform commit.

## Gates

**Slice character:** Visible or computed values — every screen renders through the upgraded framework; no foundation in the skill's table changes.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff and the final report. The handoff gives:
- the branch and the commits;
- D19's host command block (this repo merges locally and has no pull requests);
- the post-deploy checks of D15 items 2 and 4;
- the soak of D15 item 3, against the codebase notes' fault list (no fault as of 2026-12-05), updated at the slice's start and at its handoff;
- whether post-deploy check 5 has fired.

The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/architecture/rails-upgrade.md` §4.2 with `docs/plans/rails-upgrade-slice-1.md` for the shape of an upgrade slice's plan; `docs/runbooks/deploy-rails-upgrade-1.md` for a deploy runbook if the plan adds one.
