# Dependency upgrade — slice 1: Angular 20

**Repo:** `insgt-ops`. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope, and they live in the platform repo (`/workspace/docs/`), beside the design document.
**Contract:** `docs/architecture/dependency-upgrade.md` (platform repo, v3) §2, §3.1–§3.4, §4 D1–D5, D15, D16, D19 and D20, §6.0, §6.1 row 1, §6.2, §7.1 OD1 and OD12. Read them; they are the rules.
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

Slice 0 merged, deployed and soaked (D15, D16); `main` at slice 0's merge commit or a descendant. Slice 0's results, as `dependency-upgrade-codebase-notes.md` records them, reproduced before the first change: lint exit status and finding count; unit count (625 or more); `build:prod` exit 0 with its initial bundle size; Cypress exit 0 with its spec and test counts (64 specs and 489 tests or more). A different result is a STOP.

## Acceptance

1. `npm ls @angular/core @angular/cli @angular/material @ngrx/store typescript @ng-select/ng-select @fortawesome/angular-fontawesome ng2-file-upload angularx-qrcode @angular-eslint/builder` prints exactly the versions of Scope 1–3, or the versions the plan restated under Gap 6.
2. §6.0 K2: `npm ls` exit 0 with no `invalid` or `missing`; `npm ci` exit 0 on an rsync copy.
3. §6.0 K1: lint exit status and finding count equal to slice 0's baseline; `npm run test` at slice 0's count or more, none removed; `npm run build:prod` exit 0; Cypress exit 0 with no spec or test fewer than slice 0's count.
4. §6.0 K3: the four control files at the root of `dist/`, no `dist/browser/`, initial bundle reported against the size slice 0 recorded.
5. §6.0 K4 for each remaining `overrides` entry, and K5's table.
6. §6.0 K7: the rehearsal run from slice 0's production build to this slice's build, with its output.
7. §6.0 K8: the publish date of every lock entry the slice added or changed, each seven days or older at install, or covered by an override the engineer gave in chat.
8. Engineer's: §6.0 K6 smoke on the dev build. The session prepares the list of surfaces and the URL; the line stays open at the handoff.

## Model spend

None — no model calls in this slice.

## Gaps the plan must pin

1. OD1 is answered: D3 stands. The trial still runs, to find the package order that resolves — which packages go on the `ng update` command line together (§6.2). Run every trial on an rsync copy in the scratchpad, never on a branch of the real tree.
2. D5: the two advisories behind the vite override and whether vite 7.3.7 carries the fixes.
3. ng-select 15–20 and angular-fontawesome 2.0 breaking changes against this repo's call sites; ng2-file-upload 9 and angularx-qrcode 20 beyond the peer bump (§8).
4. Whether Vitest 4.1.x installs cleanly beside `@angular/build` 20's optional `vitest ^3.1.1` peer (§5).
5. §2.4 item 2: why `ng update` lists 20.3.9, and the command that lands 20.3.35.
6. D1: whether a newer 20.x patch than Scope 1 names exists on the day, and which one the slice takes: the newest that K8 admits. If the versions change, the plan restates Acceptance 1's list.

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
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff (branch, commits, and the command block the engineer runs on the host, beginning with `node -v` (D19) — this repo merges locally and deploys with `npm run deploy:prod`; it has no pull requests) and the final report. The handoff names what to watch in the error tracker during the soak (D15). The end gate is this handoff, not a pause before writing it; the merge, push and deploy are the engineer's.

## Reference pattern

`docs/architecture/rails-upgrade.md` §4.2 with `docs/plans/rails-upgrade-slice-1.md` for the shape of an upgrade slice's plan; `docs/runbooks/deploy-rails-upgrade-1.md` for a deploy runbook if the plan adds one.