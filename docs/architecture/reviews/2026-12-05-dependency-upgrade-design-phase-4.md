# Review record — dependency upgrade design, Phase 4 adversarial pass

**Date:** 2026-12-05
**Document:** `docs/architecture/dependency-upgrade.md` v4 (platform `main` @ `d79b859`), attacked against insgt-ops `main` @ `a0aee685`
**Skill:** `architecture-planning` Phase 4
**Result:** 25 findings, graded by the reviewer: 11 `blocks-slice-1`, 5 `later-slice`, 9 `minor`. Each was checked against the registry or the repo before it got a disposition. v5 fixes 16. Eight become open decisions, OD13–OD20 (design §7.4). One, finding 22, is proposed for acceptance with no change. The document becomes a contract once the engineer answers OD13–OD20 and accepts finding 22 in writing (`architecture-planning` Phase 4).
**Answered:** 2026-12-05, by the engineer in writing. OD13–OD20 were accepted with additions, and finding 22 was accepted and pinned by K3. The answers are folded into the design as v7 (§7.5). OD17 (e), the Honeybadger plan's retention and quota, stays open to the engineer.

## Run configuration

| | |
| :-- | :-- |
| Reviewer | A fresh Claude subagent (general-purpose, Opus 5.5), with no context from the authoring session. Its only instruction was to attack the document: findings, not fixes, with Phase 4's checklist. |
| Access | Read-only: the document and what it cites (the codebase notes, the slice 0 plan and review record, insgt-ops at `a0aee685`); `npm view` from the session scratchpad. No npm, npx or ng command in the repo, and no git command that changes state. |
| Duration | 19 min, 85 tool calls |
| Tree after | insgt-ops `git status --short` empty |
| Triage | The authoring session, the same day. "Checked" in the table names the re-run or the read that confirmed each finding. |

## Findings

| # | Grade | Section | Finding | Checked | Disposition |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | blocks-slice-1 | K1, §6.2 | angular-eslint 20's recommended config adds `@angular-eslint/prefer-inject: "error"`. `.eslintrc.json` extends it and `src` has 355 non-spec constructors, so K1's "equal to the baseline (0)" cannot hold. Also, K1 does not include slice 0's examined-file count or the planted-violation run, so a lint run that examines nothing would still pass. | `npm pack @angular-eslint/eslint-plugin@20.7.0`: `dist/configs/recommended.json:13`. 21.1.0 (insgt-app) has the rule too; 19.8.1 does not. 355 from `grep -rn -E "constructor[(]" src --include=*.ts \| grep -v -F .spec.ts \| wc -l`. | **OD13** for the rule. K1's file count and planted run: **fixed** (K1, v5). |
| 2 | blocks-slice-1 | D3 note, D8 | angular-fontawesome 3.0.0 *depends* on `@fortawesome/fontawesome-svg-core ^7.0.0`, while the app's own core stays 6.7.2 until slice 4. That means two cores in slice 1, and `npm ls` cannot see it. | `npm view …@{2.0.1,3.0.0,4.0.0,5.1.0} dependencies` → `^6.7.2`, `^7.0.0`, `^7.1.0`, `^7.3.0` | **OD14** |
| 3 | blocks-slice-1 | §5, D3, D10 | `@angular/build` 20.3.43 has an optional peer `vitest ^3.1.1`, and the repo is on 4.1.10. Nothing in the document gets past it. | Trial on a minimal manifest: `ERESOLVE … peerOptional vitest@"^3.1.1" from @angular/build@20.3.43` (below) | **OD15** |
| 4 | blocks-slice-1 | K7, D17 | K7's "build A at the commit production is on" has two readings, and the script cannot do the one that matters: A is always the clean tree, and the copies share one `node_modules`. The slice 1 prompt asks for that run and also forbids changing the script. | `scripts/rehearse-update.mjs:7–11`, `:22–28`, `:147` | **OD16** |
| 5 | blocks-slice-1 | D1, K8, §8 | K8 says slice 0 tests `ng update` with `npm_config_before`; it tested only `npm install`. Meanwhile a bare `ng update @angular/core@20` now resolves to 20.3.36, published 2026-12-02 16:08 UTC, which K8 does not admit before 2026-12-09. | `npm view @angular/core time dist-tags` | **Fixed:** D1 names exact versions; K8 gives the `ng update` test to slice 1's plan; §1.1 dated. |
| 6 | blocks-slice-1 | K3, non-goal 5 | `DEPLOY.md` requires an unhashed-file `find` "after any Angular upgrade", and K3 leaves it out. | `DEPLOY.md:69–75` | **Fixed:** K3 includes it; a new unhashed file is a STOP. |
| 7 | blocks-slice-1 | D15, §6.3 | The soak gate is undefined in four ways. "Error class" has two readings. The window's classes are not recorded. A failed gate has no consequence. API failures all collapse into one fault. Separately, Honeybadger quota and retention after the trial are unconfirmed. | Slice 0 plan lines 155 (`NonErrorThrown`) and 360 (trial ended 2026-11-25) | **OD17** |
| 8 | blocks-slice-1 | §2.3, §3.4 | §2.3 says `tsconfig.json` is the only tsconfig; there are three, and the build reads `src/tsconfig.app.json` (`types: []`). The `moduleResolution` change sits in slice 1 (the → 20 row) and in slice 3 (the TS 6 paragraph). | `find . -name 'tsconfig*.json' -not -path './node_modules/*'`; `angular.json:28` | **Fixed** (§2.3 row, §3.4). The `rootDir` inference is labelled for slice 3. |
| 9 | blocks-slice-1 | K5, §3.4 | "Every step of the update guide" cannot be shown complete from a source the document says it could not read. | §3.4 "Limit of this section" | **Fixed:** K5 names three sources. |
| 10 | blocks-slice-1 | §6.1 row 1, K6 | Slice 1 moves five UI libraries and has no watch item. QR codes have no Cypress spec. | `grep -r -l -i -E "qrcode\|qr-code" cypress` → none, per the reviewer | **Fixed:** row 1 names the watch items. |
| 11 | blocks-slice-1 (low confidence) | K8 | Nine lock entries, angular-fontawesome among them, resolve from `npm.fontawesome.com`. Whether that registry serves `time` or honours `--before` is untested. | `package-lock.json:4274`; `grep -o -E '"resolved": "https://[^/]+' package-lock.json \| sort \| uniq -c` → 9 / 1430 | **Fixed:** K8 names it; slice 1's plan pins it. |
| 12 | later-slice | D3, D9, §3.2 | angular-eslint 21.4.0's builder and schematics peer `@angular/cli >=21 <22`, not optional, so D9's "stays 21.4.0 until slice 5" cannot install beside CLI 22 in slice 3. | `npm view @angular-eslint/builder@{19.8.1,20.7.0,21.4.0,22.8.0} peerDependencies`: only 21.4.0 has the CLI peer | **OD18** |
| 13 | later-slice | §6.1 rows 1, 8, 9 | Row 1 says every later slice needs Angular ≥ 20, and row 8 says it can run before slice 1. Slice 9's Uppy 6 likely needs `moduleResolution: bundler`. | `npm view @uppy/core@6.3.2 type main types exports` (reviewer); inference, not run | **Fixed:** row 1 seam; row 9 prerequisite. |
| 14 | later-slice | D11 | How Angular runs Tailwind 4 (PostCSS plugin package, loading the JS config) has no source. | `grep -c @tailwindcss/postcss` on the document → 0 | **Fixed:** labelled `UNVERIFIED`, owned by slice 7's plan. |
| 15 | later-slice | D13, D10, §2.3 | Counts are wrong or carry no command: `uuid` is imported in 3 files, not 12; `Cypress.env(` is 16 calls on 12 lines; `?.` is 252 lines and 458 occurrences. | `grep -r -l -E "from 'uuid'" src \| wc -l` → 3; `grep -r -o -F "Cypress.env(" cypress \| wc -l` → 16; `grep -r -o -F "?." src --include=*.html \| wc -l` → 458 | **Fixed** |
| 16 | later-slice | §1.1, §4, D1 | Non-Angular targets can be read as exact or as the latest on the day; for example knip 6.49.0 against 6.51.1. | `npm view knip dist-tags.latest` → 6.51.1 | **OD19** |
| 17 | minor | header | Status says "not yet deployed", says the notes do not exist, and says both prompts are at v3. | — | **Fixed** |
| 18 | minor | §2.2, §6.3, §2.4, §5 | Stale body text: 2.63 MB; §6.3's `UNVERIFIED` list, all settled; `app.module.ts:59` is now `:60`; eslint is installed at 9.39.3, not 9.39.5. | `grep -n ServiceWorkerModule src/app/app.module.ts` → `:60`; `package-lock.json:11460` | **Fixed** |
| 19 | minor | D1, §6.2, §3.2 | D1 fixes a command order that §6.2 calls unknown. §3.2's "exactly one major" is false for Material. | `npm view @angular/material@19.2.19 peerDependencies.@angular/core` → `^19.0.0 \|\| ^20.0.0` | **Fixed** |
| 20 | minor | D5 | Commit `2f320e0c` gives no advisory IDs. | `git log -1 2f320e0c` | **Fixed** |
| 21 | minor | §3.4, D16 | `provideBrowserGlobalErrorListeners()` is decided "by the 20 hop" in the notes only. | `grep -c` on the document → 0 | **Fixed:** §3.4 row; slice 1 prompt gap. |
| 22 | minor | K3 | `dist/index.html` has an inline `onload="this.media='all'"`, which the `<script>` grep cannot see. | reviewer | **Proposed: accept, no change.** The attribute sets a stylesheet's `media` and calls nothing that can throw. |
| 23 | minor | §2, "How to read" | The slice 0 evidence directory is gone; pages in §8 carry no read date. | `ls /tmp/slice-dependency-upgrade-slice-0` → none | **Fixed** |
| 24 | minor | D20 | The platform `CLAUDE.md:29` table says insgt-ops is "Angular 19", and no slice owns that cell. | `grep -n -F insgt-ops /workspace/CLAUDE.md` | **OD20** |
| 25 | minor | §1.1 | Stale: 20.3.36 was published under `v20-lts` on 2026-12-02, after the LTS end the section gives. | `npm view @angular/core dist-tags` | **Fixed** |

## Trials run in triage

On minimal manifests in the session scratchpad, not on the repo's tree.

- `{"@angular/build":"20.3.43","vitest":"4.1.10"}`, `npm install --package-lock-only --ignore-scripts` → exit 1:
  ```
  npm error ERESOLVE could not resolve
  npm error While resolving: @angular/build@20.3.43
  npm error Found: vitest@4.1.10
  npm error Could not resolve dependency:
  npm error peerOptional vitest@"^3.1.1" from @angular/build@20.3.43
  ```
- The same manifest with `"overrides": {"@angular/build": {"vitest": "4.1.10"}}` → exit 0, lock holds `vitest` 4.1.10. `npm ls` on the real tree with this override is not tested.
- `@angular-devkit/build-angular@20.3.43` has no `vitest` peer of its own (`npm view … peerDependencies`, no match).

## Not verified

- Whether `npm.fontawesome.com` serves `time` or honours `--before` (finding 11). Reading its `.npmrc` was denied to the reviewer.
- Font Awesome 7's rendering changes against 6 (finding 2), Uppy 6's types under `moduleResolution: node` (finding 13), the TypeScript 6 `rootDir` effect (finding 8), Tailwind 4's integration (finding 14). Each is assigned to the slice that meets it.

## Checked and found sound by the reviewer

D3's library list is complete for slice 1, and its peer ranges match the registry. Slice 1's targets are all older than seven days (core 20.3.35, 2026-11-02; CLI 20.3.43, 2026-11-12; Material 20.2.14, 2025-11-19). The §2.3 counts 244/237/43, 946/151/39 and 615 re-derive exactly. ng-select 20.7.0 still ships `themes/material.theme.css` (`angular.json:40`). K7's description matches the script. `dist/` at HEAD matches `deploy.sh`'s file lists.
