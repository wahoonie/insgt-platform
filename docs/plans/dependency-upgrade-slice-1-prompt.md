# Dependency upgrade — slice 1: Angular 20

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v5) §2, §3.1–§3.4, §4 D1–D5, D15, D16, D19 and D20, §6.0, §6.1 row 1, §6.2, §7.1 OD1 and OD12, §7.4 OD13–OD17, OD19 and OD20 (with §1.1's v5 note); and `docs/architecture/dependency-upgrade-codebase-notes.md`, whose recorded numbers K1–K3 compare against. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, `predeploy-review-angular`, `angular-core`, `insgt-ops-angular-developer`, `angular-unit-testing`.

## Scope

1. D1: `ng update @angular/core@20 @angular/cli@20` to 20.3.35 / 20.3.43, then `ng update @angular/material@20` to 20.2.14 (`cdk`, `google-maps`, `material-moment-adapter` with it). Schematic edits are kept as the schematic wrote them.
2. D2: TypeScript 5.9.3.
3. D3 column 1: NgRx 20.1.0 (six packages, via `ng update @ngrx/store@20`), ng-select 20.7.0, angular-fontawesome 3.0.0, ng2-file-upload 9.0.0, angularx-qrcode 20.0.0, angular-eslint 20.7.0 (five packages).
4. D4 and D5: the `ng2-file-upload` override deleted; the `@angular/build → vite` override removed or rewritten as D5 decides.
5. §3.4 "→ 20" rows and §6.0 K5: every v20 update-guide step applied or shown not to apply.
6. Write-back beyond the skill's own: `insgt-ops/CLAUDE.md` Architecture version line and Trap 8; the "older `browser` builder" sentence in `DEPLOY.md` (§2.4 item 1); a draft of the `insgt-ops-angular-developer` skill changes Angular 20 needs, shown to the engineer and not written without approval (D20).

## Out of scope — do not touch

1. Angular 21 or 22, TypeScript 6, zone.js, ESLint 10, flat config, Cypress, Vitest, Tailwind, `@types/node`, the builder package move (D17) — later slices (§6.1).
2. Any lint finding in slice 0's baseline, the three budget warnings and the CommonJS warnings of §2.2.
3. `*ngIf` → `@if` (slice 10, D18), standalone conversion, signals, OnPush (§1.2); any change to slice 0's `ErrorHandler`, rehearsal script or specs (D16).
4. A `--force` or `--legacy-peer-deps` install, a regenerated lockfile, the `@types/node` override.
5. Hash routing, `ngsw-config.json`, the deploy scripts, the platform `CLAUDE.md` (corrected before slice 0, D20), and writing to any skill file (Scope 6 drafts only).

## Prerequisites

1. Slice 0 merged, deployed and soaked (D15, D16). Deployed 2026-12-02 17:49 UTC as release `1796233756`, `a0aee685` on `main`, 9.70.0; the soak was confirmed by the engineer on 2026-12-05 (codebase notes, *The baseline window*). `main` at `a0aee685` or a descendant.
2. The insgt-ops tree clean at the start, `package-lock.json` included. npm in this repo prunes the lock on its own: it did on 2026-12-03, outside any slice, and took slice 0's lockfile repair with it. A pruned lock is restored with `git checkout -- package-lock.json && npm ci`; it is never repaired, regenerated or committed. `git status --short package-lock.json` after every npm command (K2). The lock's root `version` reads 9.69.0 against `package.json`'s 9.70.0 (codebase notes, *The baseline window*); the first install rewrites that line, and it belongs to that commit.
3. Slice 0's results, as the codebase notes record them (*Baselines slice 1 reproduces*), reproduced before the first change: lint exit 0 with 0 findings; 654 unit tests in 44 files or more; `build:prod` exit 0 with 2.69 MB initial; Cypress exit 0 with 67 specs and 496 tests or more; K2 and K3 as recorded. A different result is a STOP.
4. OD13–OD17, OD19 and OD20 answered in the design document (§7.4), and this prompt revised to carry the answers. Until then it does not run. The answers set parts of Scope, Out of scope, Acceptance and Traps: a lint rule (OD13), the Font Awesome core (OD14), an `overrides` entry (OD15), the rehearsal script (OD16), the soak rule the handoff applies (OD17), version choice (OD19), and the platform `CLAUDE.md` (OD20).

## Acceptance

1. `npm ls @angular/core @angular/cli @angular/material @ngrx/store typescript @ng-select/ng-select @fortawesome/angular-fontawesome ng2-file-upload angularx-qrcode @angular-eslint/builder` prints exactly the versions of Scope 1–3, or the versions the plan restated under Gap 6.
2. §6.0 K2: `npm ls` exit 0 with no `invalid` or `missing`; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1: lint exit status and finding count equal to slice 0's baseline, over the files slice 0 counted, with the two planted violations still failing it on an rsync copy; `npm run test` at slice 0's count or more, none removed; `npm run build:prod` exit 0; Cypress exit 0 with no spec or test fewer than slice 0's count.
4. §6.0 K3: the four control files at the root of `dist/`, no `dist/browser/`, no inline `<script>` in `dist/index.html`, `DEPLOY.md`'s unhashed-file `find` listing only `CONTROL` and `UNHASHED` files, initial bundle reported against 2.69 MB.
5. §6.0 K4 for each remaining `overrides` entry, and K5's table.
6. §6.0 K7 as OD16 answers it, with its output; and `node scripts/rehearse-update.mjs error-report` with its eight cases passing at this slice's HEAD, because slice 0's handler must report the same way on Angular 20 (D16).
7. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
8. Engineer's: §6.0 K6 smoke on the dev build. The session prepares the list of surfaces and the URL; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. OD1 is answered: D3 stands. The trial still runs, to find the package order that resolves — which packages go on the `ng update` command line together (§6.2). Run every trial on an rsync copy in the scratchpad, never on a branch of the real tree.
2. D5: the two advisories behind the vite override and whether vite 7.3.7 carries the fixes.
3. ng-select 15–20 and angular-fontawesome 2.0 breaking changes against this repo's call sites; ng2-file-upload 9 and angularx-qrcode 20 beyond the peer bump (§8).
4. Vitest 4.1.x beside `@angular/build` 20's optional `vitest ^3.1.1` peer (§5). A minimal-manifest trial already fails with `ERESOLVE` (§7.4 OD15). Apply OD15's answer on the rsync copy and show `npm ls` (K2).
5. §2.4 item 2: why `ng update` lists 20.3.9, and the command that lands the version Gap 6 picks. Every `ng update` names an exact version (D1).
6. D1 and OD19: for each package in Scope 1–3, whether a newer release than the one named exists on the day, and which one the slice takes: the newest that K8 admits. `@angular/core` 20.3.36 is admitted from 2026-12-09 16:08 UTC; whether it is a security fix is unknown (§1.1). If the versions change, the plan restates Acceptance 1's list.
7. K8: whether `ng update` honours `npm_config_before` (slice 0 tested `npm install` only). Also, how the lock entries from `npm.fontawesome.com` are dated and held to seven days, given that `@fortawesome/angular-fontawesome` resolves from there.
8. §3.4 → 20, `provideBrowserGlobalErrorListeners()`: whether the update adds it. Adopting it changes slice 0's listeners, so the plan takes it to the engineer at its gate.

## Traps for the review

1. A hand edit inside a schematic's commit, or a schematic's edit reverted without a line in the plan.
2. `moduleResolution`, `baseUrl` or any other tsconfig change beyond what the v20 guide names.
3. A lint rule turned off, a spec skipped, or a budget raised to get a check green.
4. A version outside §4's table, a `"latest"` or widened range, or a lock diff that touches a package no Scope item explains.
5. A `dist/` layout change (K3), or `ngsw-worker.js` patched (`insgt-ops/CLAUDE.md` Trap 2).
6. Slice 0's handler, rehearsal script or specs changed to get a check green.
7. A lock entry younger than seven days at install without the engineer's override in the record (K8).

## Commit sketch

`build: upgrade angular to 20` (the `ng update` commits, one per command, companions with the command that needs them) · `build: upgrade angular material to 20` · `build: upgrade ngrx to 20` · `build: drop the overrides angular 20 no longer needs` · `docs: record angular 20 in the repo instructions`.

## Gates

**Slice character:** Visible or computed values — every screen renders through the upgraded framework; no foundation in the skill's table changes.
**Pause at:** After plan and after verification.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff (branch, commits, and the command block the engineer runs on the host, beginning with `node -v` (D19) — this repo merges locally and deploys with `npm run deploy:prod`; it has no pull requests) and the final report. The handoff names what to watch in the error tracker during the soak (D15): every fault against the baseline window the codebase notes record (no fault as of 2026-12-05), under OD17's rule, and whether post-deploy check 5 has fired. The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/architecture/rails-upgrade.md` §4.2 with `docs/plans/rails-upgrade-slice-1.md` for the shape of an upgrade slice's plan; `docs/runbooks/deploy-rails-upgrade-1.md` for a deploy runbook if the plan adds one.