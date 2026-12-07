# Dependency Upgrade — insgt-ops, Angular 19.2.19 → 22.3.0 and every other package to latest compatible

**Repo:** `apps/insgt-ops` · **Platform:** S3 + CloudFront, deployed from the Mac with `npm run deploy:prod` (`DEPLOY.md`)
**Status:** v8 — slice 1 implemented and reviewed on insgt-ops `chore/dependency-upgrade-slice-1` (2026-12-07), not yet merged or deployed. Its gate answers are folded in (D3, §1.3, K1–K3, K7, §6.2), and OD17 (e) is answered, so no decision is open (§7.5). v7 — v6 with the engineer's answers of 2026-12-05 to OD13–OD20 and finding 22 folded in (§7.5). The adversarial pass (`architecture-planning` Phase 4) ran on v4 on 2026-12-05 and raised 25 findings (`reviews/2026-12-05-dependency-upgrade-design-phase-4.md`). Each is now fixed (v5), answered (OD13–OD20) or accepted in writing (finding 22), so **from v7 the document is a contract**. One part of one answer stays with the engineer: OD17 (e), the Honeybadger plan's retention and monthly quota. Until it is reported, the codebase notes' fault list is the only durable record of the baseline. v6 rewrote D15: the soak gates the next deploy, not the next slice's work. Slice 0 is deployed, and the two-working-day minimum of its baseline window is met; the window stays open until slice 1 deploys (D15 item 6). It went out on 2026-12-02 as release `1796233756` (insgt-ops `a0aee685`, 9.70.0); the engineer confirmed the soak on 2026-12-05 (`dependency-upgrade-codebase-notes.md`, *The baseline window*). The 2026-12-03 lock prune is explained: container setup ran `npm install --legacy-peer-deps`, and `7a7928d` on `main` fixes it (§6.2, K2).
**Version:** 8 · **Last updated:** 2026-12-07
**Baseline:** `main` @ `9e98c73e`, app version 9.69.0, working tree clean (§2). insgt-ops `main` is now at `a0aee685`, slice 0 included.
**Supersedes:** the scheduling decision in `apps/insgt-ops/docs/angular-upgrade-assessment.md` §0 (deferred 2026-08-08). That document's analysis stands and is cited below as "assessment §n"; its counts are from 2026-08-07 and are re-derived here where used.
**Companion files:** `docs/plans/dependency-upgrade-slice-0-prompt.md` (slice 0 prompt, v3, done), `docs/plans/dependency-upgrade-slice-1-prompt.md` (slice 1 prompt, revised to v7 on 2026-12-05), `docs/plans/dependency-upgrade-slice-1.md` (slice 1's plan, with the engineer's gate answers; *v8*), and `dependency-upgrade-codebase-notes.md` (the recorded numbers and `file:line` map, from slice 0 on).

**How to read this document.** A *fact* carries its source: a `file:line`, an `npm view` field read on 2026-12-01, or a dated page. *Assumption*, *estimate* and `UNVERIFIED` are labelled. Nothing was installed and no code was changed to write it. Slice prompts cite section numbers; they do not restate rules. v2 and v3 were revised from the engineer's answers on copies, without access to either repo: they hold no new measurement except the host's Node version, which the engineer pasted (§2.3). Whatever they add about slice 0 that a command would have to confirm is labelled `UNVERIFIED` and pinned by slice 0's plan. v6's D15 was revised the same way, on a copy of v5 and without repo access; what it says about the build output that a command would have to confirm is labelled where it appears.

---

## 1. Purpose and non-goals

### 1.1 Purpose

Move insgt-ops from Angular 19 to Angular 22, and every other package in `package.json` to the latest stable version that is mutually compatible, in slices that each deploy alone.

The beneficiary is the engineer, not the user of the app: no slice is meant to change what staff see. What it buys:

- Angular 19 is out of support ("Angular versions v2 to v19 are no longer supported", angular.dev/reference/releases, read 2026-12-01). Angular 20's LTS ended 2026-11-28. Angular 22 is the only major in active support (to 2027-06; LTS to 2028-06).
- ESLint 9 has been end-of-life since 2026-08-06 (eslint.org/version-support).
- The re-evaluation triggers the August deferral set have fired: `@ngrx/store` 22.0.1 is stable (published 2026-09-10), and November 2026 has passed.
- Angular 19 receives no security fixes. CVE-2026-88060 was fixed in 20.3.30, 21.2.22 and 22.1.4, and the excerpt lists no 19.x fix (tenable.com/cve/CVE-2026-88060, read 2026-12-01 as a search-result excerpt, not the advisory). Slice 1's target, 20.3.35, is past that fix, but Angular 20's LTS has ended, so slice 1 does not restore patch coverage. Slice 2 restores it only if Angular 21 is still in LTS on the day it deploys, which this document has not checked (`UNVERIFIED`); slice 3 does. The engineer's instruction of 2026-12-01 is that the upgrade starts now for this reason (OD9). *v5:* both LTS lines still publish. 20.3.36 went out under the `v20-lts` tag on 2026-12-02 16:08 UTC, and 21.2.27 under `v21-lts` the same day (`npm view @angular/core time dist-tags`, 2026-12-05), so Angular 21 is in LTS. Whether 20.3.36 is a security fix is unknown. K8 admits it from 2026-12-09 16:08 UTC.

### 1.2 Non-goals

1. *Withdrawn in v2 (OD4).* The control-flow migration (`*ngIf` → `@if`) is slice 10 (D18). Until that slice it stays out of scope: 946 `*ngIf`, 151 `*ngFor` and 39 `ngSwitch` hits remain in templates (§2.3); the directives are deprecated since v20 with no stated removal version (§3.4).
2. No NgModule → standalone conversion, no zoneless, no signal migrations, no OnPush adoption.
3. No Angular Material theming redesign (assessment §6 covers what changed between 19 and 21).
4. No CI and no staging environment (assessment §8 "tests must come first"). The engineer answered OD2 with a narrow slice 0 (D16): error reporting, a service-worker update rehearsal, and Cypress specs for the smoke surfaces that automate. Nothing else of the assessment's pre-work is in scope, and that remains the largest risk the plan accepts.
5. No change to hash routing, the service worker deploy invariants, or `DEPLOY.md`'s file classes.
6. No Node major change. The container's Node 22.23.5 satisfies every target (§3.1), and the host that deploys is on the same version (D19).
7. No other repo. insgt-app, insgt-photographers, insgt-disclosure-gallery and `lib/insgt-ui` are untouched.

### 1.3 Deferred past this upgrade

*v7 (OD13).* These are lint rules the upgrade turns off and leaves off. This list is their record, so the config comment is not the only one. Nothing in this plan turns either rule back on.

| Rule | Turned off in | Why | Follow-up |
| :-- | :-- | :-- | :-- |
| `@angular-eslint/prefer-inject` | slice 1 (OD13) | angular-eslint 20's recommended config makes it an error, and `src` has 355 non-spec constructors (Phase 4 finding 1). Slice 1's plan records the finding count with the rule on | Angular's schematic, `ng generate @angular/core:inject`, as work of its own |
| `@angular-eslint/prefer-on-push-component-change-detection` | slice 3 (D9; slice 5 before v7) | angular-eslint 22 makes it recommended; OnPush adoption is non-goal 2 | none named |

*v8 (slice 1's plan gate, 2026-12-07).* Two things that are not lint rules join the list. Nothing in this plan adopts either.

| Item | Deferred in | Why | Follow-up |
| :-- | :-- | :-- | :-- |
| `provideBrowserGlobalErrorListeners()` | slice 1 (its Q4) | Angular 20 offers it (§3.4); the engineer did not adopt it. Slice 0's `ErrorReporter.listen()` already reports `window` `error` and `unhandledrejection` events (D16, codebase notes) | none named |
| Font Awesome 7's fixed icon width | slice 1 (its G1) | Font Awesome 7 gives every icon `width: var(--fa-width, 1.25em)`; 6 set 1.25em only with `fa-fw`. `src/styles.css`'s `:root { --fa-width: auto }` keeps 6's natural width (insgt-ops `92edcc2a`) | Delete that line, with K6 over the screens that show icons |

`prefer-control-flow` is not on the list, because slice 2 turns it off and slice 10 turns it back on (D9, D18).

---

## 2. Baseline (2026-12-01, `main` @ `9e98c73e`)

Each check was run the way the repo runs it (`package.json` scripts; `README.md` §Build; there is no CI — `ls .github/workflows` → "No such file or directory"). Logs are in the session scratchpad and are not durable; slice 0 re-runs the baseline first and stores it under `/tmp/slice-dependency-upgrade-slice-0/evidence/`. *v5:* that directory is gone, because `/tmp` does not survive a container rebuild. The durable record of slice 0's numbers is `dependency-upgrade-codebase-notes.md`.

### 2.1 Checks

| Check | Command | Exit | Result |
| :-- | :-- | :-- | :-- |
| Lint | `npm run lint` (`ng lint`) | **1** | **Does not run.** `Failed to load plugin '@angular-eslint' … Cannot find module '@typescript-eslint/utils'`. No file was linted, so the number of lint findings is unknown. |
| Unit | `npm run test` (`vitest run`, Vitest 4.1.10) | 0 | 43 files, 625 tests passed, 14.3 s |
| Production build | `npm run build:prod` | 0 | 18 s; 9 warnings (§2.2) |
| Cypress | `xvfb-run -a npm run test:e2e` (`cypress run`, 64 spec files) against `bin/dev api ops` | 0 | 64 specs, 489 tests, all passed, 18 min 03 s (1,134 s wall clock) |

**The lint failure is in the committed lockfile, not only in this container.** `@angular-eslint/utils@19.8.1` declares the peer `@typescript-eslint/utils ^7.11.0 || ^8.0.0` (`package-lock.json:598–610`), and the lock holds no `node_modules/@typescript-eslint/utils` entry (`grep -c '"node_modules/@typescript-eslint/utils"' package-lock.json` → `0`; the only `@typescript-eslint/*` package entry is `parser`). `npm config get legacy-peer-deps` → `false`. Slice 0 repairs this first (D16, §6.3), because a slice cannot prove "lint unchanged" against a check that does not run.

*v4, from slice 0:* the diagnosis above was incomplete. `npm ci` on an rsync copy of `9e98c73e` exits 1 with `EUSAGE` ("package.json and package-lock.json … are in sync"). It names 38 missing entries — the seven `@typescript-eslint/*@8.74.0` packages with their dependencies, and `vitest/node_modules/esbuild@0.28.2` with 26 platform packages — and `brace-expansion@5.0.4` as too old; the lock's root version also lagged `package.json` (9.68.1 against 9.69.0). The repair (`60bd2db0`) added all of it and changed no direct dependency. After it, lint runs with exit 0 and 0 findings over 941 `.ts` files and 242 templates.

### 2.2 Build warnings that already exist

| Warning | Source |
| :-- | :-- |
| `bundle initial exceeded maximum budget. Budget 2.00 MB was not met by 627.64 kB with a total of 2.63 MB` | build log |
| `schedule-dashboard.page.css exceeded maximum budget` (10.39 kB of 6 kB) and `photo-grids.css` (6.79 kB of 6 kB) | build log |
| Six `is not ESM` CommonJS warnings: `moment`, `qrcode`, `namespace-emitter`, `@transloadit/prettier-bytes`, `mime-match`, `retry` | build log |
| Tailwind: `@tailwindcss/line-clamp` plugin "is now included by default" | build log; `tailwind.config.js:586` |

Initial bundle: 2.63 MB raw. This is the number every slice compares against. *v5:* until slice 0; from slice 0 on the number is 2.69 MB (K3).

### 2.3 Where the app is

| Fact | Value | Source |
| :-- | :-- | :-- |
| Angular framework | 19.2.19 (`^19.2.10`) | `npm ls --depth=0` |
| CLI / builder package | 19.2.22, `@angular-devkit/build-angular` | `npm ls` |
| Builder | `@angular-devkit/build-angular:application` (esbuild), flat output (`outputPath.browser: ""`) | `angular.json:18–22` |
| Bootstrap | `platformBrowserDynamic().bootstrapModule(AppModule)` | `src/main.ts:11` |
| TypeScript | 5.5.4 (`~5.5.4`) | `npm ls` |
| tsconfig | Three files. `tsconfig.json`: `moduleResolution: node` (`:11`), `baseUrl: ./` (`:4`), `module: es2020`, `target: ES2022`, `typeRoots`, no `types`. `src/tsconfig.app.json`, which the build reads (`angular.json:28`): extends it, `"types": []` (`:8`), `angularCompilerOptions` commented out (`:3–5`). `cypress/tsconfig.json` for Cypress. *v5:* v1–v4 called `tsconfig.json` the only one. | `find . -name 'tsconfig*.json' -not -path './node_modules/*'`, 2026-12-05 |
| Node / npm | 22.23.5 / 10.9.9; `.tool-versions` → `nodejs 22` | `node -v`, `npm -v` |
| Node on the host that deploys | 22.23.5, after `mise upgrade node` moved it from 22.23.4 on 2026-12-01 | the engineer's terminal output, pasted 2026-12-01 |
| RxJS / zone.js | 7.8.2 / 0.15.1 | `npm ls` |
| NgRx | 19.2.1, six packages, pinned exact | `package.json` |
| Lint config | `.eslintrc.json` (legacy format); no `eslint.config.*` | `ls` |
| Components | 244 `@Component(`, 237 `standalone: false`, 43 with an explicit `changeDetection:` | grep over `src`, 2026-12-01 |
| Templates | 946 `*ngIf`, 151 `*ngFor`, 39 `ngSwitch`, 615 lines opening `@if/@for/@switch`, 252 lines with `?.` (458 occurrences, `grep -r -o -F "?." src --include=*.html \| wc -l`, 2026-12-05) | grep over `src/**/*.html`, 2026-12-01 |
| Not used | `reportProgress`, `ComponentFactoryResolver`, `provideRoutes`, Hammer, `provideZoneChangeDetection`, `ErrorHandler`, NgRx `act(`, `tapResponse` — 0 hits each | grep over `src/**/*.ts` |

### 2.4 Contradictions found

1. **`DEPLOY.md` says "older `browser` builder"; `angular.json:18` says `application`.** The output is flat either way because `outputPath.browser` is `""`. The deploy scripts depend on the flat layout, not on the builder name. Slice 1 corrects the sentence at write-back.
2. **`ng update` (CLI 19.2.22) offers `@angular/core 19.2.19 -> 20.3.9`; the registry's newest 20.x is 20.3.35** (CLI 20.3.43). `UNVERIFIED` why the CLI lists an older patch. Slices name exact versions (§4) and verify the installed version, not the CLI's suggestion.
3. **`@tailwindcss/{aspect-ratio,forms,line-clamp,typography}` are specified as `"latest"`** in `package.json`, so their versions are whatever the lock last resolved. D14 pins them.
4. **`insgt-ops/CLAUDE.md` Trap 8 expects `ERESOLVE` without the `@types/node` override "via `@angular-devkit/build-angular`".** That chain changes at every Angular hop; each Angular slice re-tests it rather than assuming it (§6.0 K4).
5. **v1's K6 asked for "the refresh dialog after a deploy" on the dev build, before deploy.** A dev build cannot show an update from one deployed build to the next, and a service worker is normally registered only in production builds (`UNVERIFIED` for this repo — slice 0's plan reads the registration call). v2 moves that check to K7 (§6.0). *v4:* resolved by slice 0 — the worker registers only in production builds (`app.module.ts:60` at `a0aee685`; `:59` before slice 0), and it does register for a production build served on `localhost`. *v6:* there is no refresh dialog to check on any build: updates are silent and deferred (K7).

---

## 3. Constraints

All ranges are `npm view <pkg>@<version> peerDependencies engines`, read 2026-12-01, unless a page is named.

### 3.1 Angular's supported ranges

| Angular | Node | TypeScript | RxJS | zone.js (optional peer) |
| :-- | :-- | :-- | :-- | :-- |
| 20.3.35 | `^20.19.0 \|\| ^22.12.0 \|\| >=24.0.0` | `>=5.8 <6.0` | `^6.5.3 \|\| ^7.4.0` | `~0.15.0` |
| 21.2.26 | same | `>=5.9 <6.1` (compiler-cli); `>=5.9 <6.0` (`@angular/build`, `build-angular` 21.2.31) | same | `~0.15.0 \|\| ~0.16.0` |
| 22.3.0 | `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0` | `>=6.0 <6.1` | same | `~0.15.0 \|\| ~0.16.0` |

angular.dev/reference/versions agrees on every row. Consequences:

- **Node 22.23.5 satisfies all three.** The host that runs `npm run deploy:prod` is on 22.23.5 as of 2026-12-01 (§2.3, D19), above the 22.22.3 floor slice 3 needs.
- **TypeScript 5.9.3 serves both Angular 20 and 21; 6.0.3 is required at 22.** TypeScript 7.0.2 is excluded (§5 H1).
- **RxJS 7.8.2 is already the latest stable** and inside every range.
- Update path is one major at a time: 19 → 20 → 21 → 22 (angular.dev/reference/releases).

### 3.2 Peer ranges on `@angular/core`, per library

| Library | Installed (peer) | For Angular 20 | For Angular 21 | For Angular 22 | Latest |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `@angular/material`, `cdk`, `google-maps`, `material-moment-adapter` | 19.2.19 | 20.2.14 (`^20 \|\| ^21`) | 21.2.14 (`^21 \|\| ^22`) | 22.3.0 (`^22 \|\| ^23`) | 22.3.0 |
| `@ngrx/*` (6 packages) | 19.2.1 (`^19`) | 20.1.0 (`^20.0.0`) | 21.1.1 (`^21.0.0`) | 22.0.1 (`^22.0.0`) | 22.0.1 |
| `@ng-select/ng-select` | 14.9.0 (`^19.0.0`) | 20.7.0 (`^20.0.0`) | 21.8.2 (`^21.0.0`) | 24.2.1 (`^22.0.0`, plus `@angular/cdk ^22.0.0`) | 24.2.1 |
| `@fortawesome/angular-fontawesome` | 1.0.0 (`^19.0.0`) | 3.0.0 (`^20.0.0`) | 4.0.0 (`^21.0.0`) | 5.1.0 (`^22.0.0`) | 5.1.0 |
| `ng2-file-upload` | 8.0.0 (`^19.0.0`, held installable by an override) | 9.0.0 (`^20.0.0`) | 10.0.0 (`^21.x.x`) | 12.0.0 (`^22.x.x`) | 12.0.0 |
| `angularx-qrcode` | 19.0.0 (`^19.0.0`) | 20.0.0 (`^20.0.0`) | 21.0.5 (`^21.0.0`) | 22.0.1 (`>=22.0.0 <23.0.0`) | 22.0.1 |
| `angular-calendar` | 0.31.1 (`>=15.0.0`) | 0.31.1 still fits | 0.31.1 still fits | 0.31.1 still fits; 0.32.2 needs `>=20.2.0` | 0.32.2 |
| `ng2-charts` | 6.0.1 (`>=17.0.0`) | 6.0.1 still fits | 6.0.1 still fits | 6.0.1 still fits; 11.0.0 needs `>=22.0.0` | 11.0.0 |
| `@angular-eslint/*` (5 packages) | 19.8.1 (no Angular peer; bundles its own compiler) | 20.7.0 | 21.4.0 | 22.8.0 | 22.8.0 |

**Rows two to six peer on exactly one Angular major.** With `legacy-peer-deps` off, an Angular major bump that leaves any of them behind does not resolve. That is why D3 moves them with Angular instead of in a later slice. *v5:* v1–v4 said "the first six rows". Material's range spans two majors (19.2.19 accepts `^19.0.0 || ^20.0.0`, `npm view`, 2026-12-05), so it alone could lag one hop; D1 moves it with Angular regardless. The angular-eslint row's "no Angular peer" holds for 19.8.1, 20.7.0 and 22.8.0. It does not hold for 21.4.0, whose builder and schematics peer `@angular/cli >= 21.0.0 < 22.0.0`, not optional (OD18). *v7:* so 22.8.0 moves into slice 3 with CLI 22 (D9).

### 3.3 Tooling ranges

| Package | Constraint | Source |
| :-- | :-- | :-- |
| `@typescript-eslint/parser` 8.74.0 | `typescript >=4.8.4 <6.1.0`; `eslint ^8.57.0 \|\| ^9.0.0 \|\| ^10.0.0` | npm |
| `@angular-eslint/*` 20.7.0 | `eslint ^8.57.0 \|\| ^9.0.0` | npm |
| `@angular-eslint/*` 21.4.0 | `eslint ^8.57.0 \|\| ^9.0.0 \|\| ^10.0.0` | npm |
| `@angular-eslint/*` 22.8.0 | `eslint ^9.0.0 \|\| ^10.0.0`; **flat config only** ("drop support for eslint v8 and legacy eslintrc config format (#3056)", angular-eslint CHANGELOG 22.0.0) | npm; changelog |
| `eslint` 10.16.0 | Node `^20.19.0 \|\| ^22.13.0 \|\| >=24`; **`.eslintrc*` no longer read** (eslint.org/docs/latest/use/migrate-to-10.0.0) | npm; page |
| `@angular/build` (inside `build-angular`) | ships `vite` 7.3.7 (20.3.43), 7.3.8 (21.2.31), 8.3.8 (22.3.0); peer `vitest ^3.1.1` (20), `^4.0.8` (21), `^4.0.8 \|\| ^5.0.0` (22), optional | npm |
| `vitest` 5.1.2 | Node `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0`; `vite ^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`; `@types/node ^22.0.0 \|\| >=24.0.0` (optional) | npm |
| `cypress` 16.5.0 | Node `^22.0.0 \|\| ^24.0.0 \|\| >=26.0.0` | npm |
| `jsdom` 31.0.1 | Node `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` | npm |
| `tailwindcss` | builder peer `^2.0.0 \|\| ^3.0.0 \|\| ^4.0.0` at every Angular version | npm |
| `@uppy/file-input` 4.2.2 (its latest, 2025-08-01) | `@uppy/core ^4.5.2` | npm |
| `@uppy/aws-s3` 6.3.1 | `@uppy/core ^6.3.1` | npm |
| `angular-calendar` 0.32.2 | `angular-draggable-droppable ^9.0.1`, `angular-resizable-element ^8.0.0`, `date-fns ^4.0.0` (optional) | npm |

### 3.4 What the update guides require

**Limit of this section.** angular.dev/update-guide renders nothing to a fetch, and its data file (`adev/src/app/features/update/recommendations.ts`) was readable only as a paraphrase for v20–v22. The step lists below are therefore paraphrased, not quoted. Each Angular slice's plan reads the guide for its hop and reconciles it against this section (§6.0 K5); a step found there and missing here is a plan gap to pin, not a reason to skip it.

Steps that match something in this repo (§2.3):

| Hop | Step (paraphrased) | Hits here |
| :-- | :-- | :-- |
| → 20 | TypeScript ≥ 5.8 | 5.5.4 today |
| → 20 | Set `moduleResolution` to `bundler` | `tsconfig.json` has `node` |
| → 20 | Template parentheses are now respected; `in`/`void` as property names need `this.` | `UNVERIFIED` — plan greps |
| → 20 | AsyncPipe errors go to `ErrorHandler`; listener errors rethrown in tests | no `ErrorHandler` in the app at the baseline (assessment §0.1.5, not executed); slice 0 adds one (D16), so from slice 1 on these errors reach the tracker |
| → 20 | `ngIf`/`ngFor`/`ngSwitch` deprecated | 1136 hits; migrated in slice 10 (D18) |
| → 20 | *v5:* `provideBrowserGlobalErrorListeners()` (new) registers `window` `error` and `unhandledrejection` listeners that forward to `ErrorHandler` | Slice 0 already installs its own two (`dependency-upgrade-codebase-notes.md`, *Error reporting*), and the notes leave the choice between them to this hop. Adopting it changes slice 0's listeners, so slice 1's plan takes that to the engineer at its gate. If the update adds it unasked, a `window` error is reported twice; the plan shows whether it does, with the error-report rehearsal |
| → 21 | Zone-based apps add `provideZoneChangeDetection()` to root providers (a v21 migration exists: "Add migration for zoneless by default") | NgModule bootstrap, `src/main.ts:11`; 0 hits today |
| → 21 | TypeScript ≥ 5.9 | covered by slice 1 (D2) |
| → 21 | CDK overlays may use the native top layer; `OVERLAY_DEFAULT_CONFIG` restores the old stacking | Material dialogs, menus, selects throughout |
| → 21 | Host-binding type checks on; `FormArray`/`formArray` directive name conflicts | `UNVERIFIED` — plan greps |
| → 22 | Node ≥ 22.22.3; TypeScript 6.0 | §3.1 |
| → 22 | Components default to OnPush; `ng update` adds `ChangeDetectionStrategy.Eager` where none is set | 244 components, 43 with an explicit strategy → about 201 edited by the migration (estimate) |
| → 22 | `strictTemplates` defaults to true; `fullTemplateTypeCheck` removed | no `angularCompilerOptions` in effect (commented out in `src/tsconfig.app.json:3–5`) — whether the migration writes an explicit `false` is `UNVERIFIED` (OD5) |
| → 22 | `?.` in templates returns `undefined`; new nullability diagnostics | 252 `?.` in templates |
| → 22 | `FetchBackend` is the default; upload progress needs `provideHttpClient(withXhr())` | 0 `reportProgress`; uploads go through ng2-file-upload and Uppy, which use their own transport (assumption — plan confirms) |
| → 22 | `paramsInheritanceStrategy` defaults to `always` | router is used app-wide; plan audits route params |
| → 22 | Webpack builders deprecated; "move application builds to `@angular/build`" | already on the `application` builder through the `build-angular` package; slice 2 has already moved it to `@angular/build` by then (D17) |
| → 22 | `data-*` attributes no longer bind inputs; duplicate bindings and multiple matching selectors are compile errors | `UNVERIFIED` — the build finds them |

TypeScript 6.0 (devblogs.microsoft.com, 2026-03-23, partly read as a summary): `types` defaults to `[]`, `rootDir` defaults to the tsconfig directory, `strict` defaults to true; `moduleResolution: node` and `baseUrl` are deprecated (errors in 7.0, silenced in 6.0 by `"ignoreDeprecations": "6.0"`). `tsconfig.json` sets `baseUrl`, `moduleResolution: node` and no `strict`, so slice 3 touches all of these. *v5:* `moduleResolution` belongs to slice 1 when the v20 step above changes it (K5), and slice 3 takes whatever slice 1 left. `src/tsconfig.app.json` already sets `types: []` (§2.3). *Inference, not run:* with `rootDir` defaulting to the build tsconfig's directory (`src/`), two files that import `package.json` from outside it (`src/app/app.component.ts:14`, `src/app/core/errors/error-reporter.ts:6`) may fail; slice 3's plan checks.

NgRx (ngrx migration guides v20/v21/v22, raw markdown): `ng update @ngrx/store@<major>` exists for each. Breaking for the packages used here: v20 `getInitialState` is type-safe (`@ngrx/entity`, 5 import sites) and the `act` operator is removed (0 hits); v22 `selectId` return type is inferred, callback-style `tapResponse` removed (0 hits). v21 lists none for these packages.

---

## 4. Decisions

Numbered; slice prompts cite them. "Target" is the exact version to install; the `package.json` range style of each line is kept (caret where it has one, exact for NgRx and `angularx-qrcode`). *v7:* a target is a floor, not the exact version: D22 (OD19).

**D1 — Angular lands on 22.3.0, through 20 and 21, one major per slice.** Framework packages `@angular/{animations,common,compiler,compiler-cli,core,forms,language-service,platform-browser,platform-browser-dynamic,router,service-worker}`: 20.3.35 → 21.2.26 → 22.3.0. `@angular/cli` and `@angular-devkit/build-angular`: 20.3.43 → 21.2.31 → 22.3.0. `@angular/{material,cdk,google-maps,material-moment-adapter}`: 20.2.14 → 21.2.14 → 22.3.0. Each hop runs `ng update @angular/core@N @angular/cli@N` then `ng update @angular/material@N`, and lets the schematics edit the code. If a newer patch of the same major exists when the slice starts, the slice takes it and records it at write-back. *v5:* every `ng update` names the exact version the slice takes, never a bare major: on 2026-12-05 a bare `@angular/core@20` resolves to 20.3.36, which K8 does not admit until 2026-12-09. The two commands above name the packages each hop moves. Which packages go on each command line together is §6.2's trial. *v7:* D22 extends the newer-patch rule to every package and sets the range it applies within.

**D2 — TypeScript: 5.9.3 in slice 1, unchanged in slice 2, 6.0.3 in slice 3.** 5.9.3 is the newest version inside Angular 20's `>=5.8 <6.0` and also satisfies 21, so the compiler moves once per boundary it has to cross.

**D3 — Libraries that peer on exactly one Angular major move in the same slice as that major.** These are NgRx, ng-select, angular-fontawesome, ng2-file-upload, angularx-qrcode (§3.2), and angular-eslint (through 21 until v7; through 22 from v7, OD18). No slice uses `--force` or `--legacy-peer-deps`, and every slice ends with `npm ls` reporting no invalid or missing peer. This departs from "Angular first, coupled libraries after" as a strict order; the alternative leaves two deployed states whose dependency tree npm itself rejects. The engineer accepted this on 2026-12-01 (OD1); slice 1's trial run still happens, to record the command-line order (§6.2), not to reopen the decision. *v8 (slice 1's Q1, answered 2026-12-07, for every Angular hop):* the one `ng update` command may install with its own `--force`. `@angular/cli` 20.3.43 always adds it under npm 7 or later and offers no way to turn it off (`packageManagerForce()`, `src/commands/update/cli.js:810–826`), and a non-forced install cannot make the move at all (slice 1 plan, F1 and F3). The end state is proven three ways: `npm ls --all` exits 0, a non-forced reinstall leaves the lock byte-identical, and `npm ci` succeeds on a copy. Every other install stays non-forced, and "`npm ls`" above reads `npm ls --all` (K2). All of a hop's packages go on that one command line: a second `ng update` runs the CLI the first one installed, whose clean reinstall broke angular-eslint's migration in slice 1's trial (plan, F6). `@angular/google-maps` is its own `ng-update` package group, so `ng update @angular/material` does not move it (§6.2).

| Library | Slice 1 (Angular 20) | Slice 2 (Angular 21) | Slice 3 (Angular 22) |
| :-- | :-- | :-- | :-- |
| `@ngrx/{effects,entity,operators,router-store,store,store-devtools}` | 20.1.0 | 21.1.1 | 22.0.1 |
| `@ng-select/ng-select` | 20.7.0 | 21.8.2 | 24.2.1 |
| `@fortawesome/angular-fontawesome` | 3.0.0 | 4.0.0 | 5.1.0 |
| `ng2-file-upload` | 9.0.0 | 10.0.0 | 12.0.0 |
| `angularx-qrcode` | 20.0.0 | 21.0.5 | 22.0.1 |
| `@angular-eslint/{builder,eslint-plugin,eslint-plugin-template,schematics,template-parser}` | 20.7.0 | 21.4.0 | 22.8.0 (*v7*, OD18; D9) |

`@fortawesome/angular-fontawesome` 2.0.1 also fits Angular 20; 3.0.0 is chosen because it is the newest for that major and "otherwise backwards compatible with 2.x" (its CHANGELOG). 2.0.0 converted the components to signal inputs and OnPush and changed the programmatic API; 46 files import the package.

*v5, from the Phase 4 pass:*

- angular-fontawesome 3.0.0 *depends* (not peers) on `@fortawesome/fontawesome-svg-core ^7.0.0`. 2.0.1 depends on `^6.7.2`, 4.0.0 on `^7.1.0` (`npm view … dependencies`, 2026-12-05). The app's own core stays 6.7.2 until D8, so slice 1 as written runs two cores, and `npm ls` cannot see it: **OD14**. *v7:* answered; the core moves into slice 1 (D8).
- angular-eslint is not peer-forced at 20: the 19.8.1 and 20.7.0 builders have no `@angular/cli` peer. It is peer-forced from 21 (§3.2, OD18).
- 20.7.0's recommended config adds `@angular-eslint/prefer-inject` as an error (`dist/configs/recommended.json:13`); 19.8.1's has no such rule: **OD13**. *v7:* answered; slice 1 turns it off, with a comment (§1.3).

**D4 — The `ng2-file-upload` override is deleted in slice 1.** It exists only to keep 8.0.0 installable against a newer Angular (`insgt-ops/CLAUDE.md` Trap 8); from 9.0.0 the package's own peer matches.

**D5 — The `@angular/build → vite ^6.4.3` override is removed in slice 1, if and only if the installed vite carries the two fixes it was added for.** `@angular/build` 20.3.43 depends on `vite 7.3.7`, so a `^6.4.3` override would force a major downgrade inside the builder. The plan finds the advisories for the two vulnerabilities named by the commit that added the override, and shows `npm audit` clean for them on 7.3.7. *v5:* that commit, `2f320e0c` (2026-08-30), describes the vulnerabilities but gives no advisory IDs; `insgt-ops/CLAUDE.md` Trap 8 names them as the optimized-deps path traversal and the dev-server WebSocket file read. if it is not clean, the override is rewritten to the patched 7.x and stays.

**D6 — `rxjs` stays `^7.4.0` (7.8.2 installed, the latest stable). `zone.js` moves to 0.16.3 in slice 4**, the first slice after Angular 21 makes `~0.16.0` legal.

**D7 — `angular-calendar` 0.32.2 and `date-fns` 4.4.0 move together, in slice 4,** with `angular-draggable-droppable` 9.0.1 and `angular-resizable-element` 8.0.3 added as direct dependencies. The calendar uses the date-fns adapter (`src/app/app.module.ts:9`), and 0.32.0 states "date-fns v4 is now required", so the two cannot be separated. date-fns is imported in 8 files, angular-calendar in 5.

**D8 — `ng2-charts` 11.0.0 lands in slice 4; `@fortawesome/fontawesome-svg-core` 7.3.1 lands in slice 1 (*v7*, OD14).** The three icon packs are already 7.3.1; the core is the one Font Awesome package still on 6. *v7:* v1–v6 put the core in slice 4. angular-fontawesome 3.0.0 depends on core `^7.0.0` (D3 notes), so the core moves with it and the tree holds one core. K2 passes with two, so slice 1 also shows that `npm ls @fortawesome/fontawesome-svg-core` prints a single version. Icons are a slice 1 watch item (§6.1).

**D9 — Lint stack: flat config, then angular-eslint 22.8.0 and ESLint 10.16.0, in slice 5.** angular-eslint 22 and ESLint 10 both refuse `.eslintrc.json`, so the config conversion is the slice. Until then angular-eslint stays at 21.4.0, the newest version that still reads the legacy format, and ESLint stays on 9. Rule drift on the way is handled where it arrives: angular-eslint 21 adds `prefer-control-flow` to the recommended template config, which slice 2 sets to `"off"` with a comment citing slice 10 (D18), and which slice 10 removes again in whatever config format exists by then; angular-eslint 22 makes `prefer-on-push-component-change-detection` recommended, which slice 5 sets to `"off"` (non-goal 2). `@typescript-eslint/parser` → 8.74.0 in slice 5. *v5:* 21.4.0 peers `@angular/cli >= 21.0.0 < 22.0.0`, so it cannot stay installed beside slice 3's CLI 22.3.0. Where the flat-config conversion and angular-eslint 22 go is **OD18**.

*v7 (OD18):* the lint stack is split across three slices, and the heading's "in slice 5" now holds for ESLint 10 alone.
- **Slice 2a**, new, between slices 2 and 3, converts `.eslintrc.json` to `eslint.config.js` on angular-eslint 21.4.0 and ESLint 9.39.3, changing no version. That both read flat config is `UNVERIFIED`; slice 2a's plan confirms it. The proof of equivalence: `eslint --print-config` for one `.ts` file and one `.html` file, before and after, shows the same rules at the same severities, and K1's examined-file count and planted violations hold. Slice 1's `prefer-inject` line (§1.3) and slice 2's `prefer-control-flow` line carry over.
- **Slice 3** installs angular-eslint 22.8.0 (D3 column 3) and sets `prefer-on-push-component-change-detection` to `"off"` (§1.3).
- **Slice 5** keeps ESLint 10.16.0 and `@typescript-eslint/parser` 8.74.0 only.

**D10 — Test stack in slice 6: Cypress 16.5.0, Vitest 5.1.2, jsdom 31.0.1, `@types/node` 22.20.7, dotenv 18.0.10, knip 6.49.0.** Cypress 16 removes `Cypress.env()` (16 calls on 12 lines in 4 files under `cypress/`: `grep -r -o -F "Cypress.env(" cypress | wc -l`, 2026-12-05; v1–v4 said 12 calls. The removal is from the Cypress 16.0.0 changelog entry, read only in part, §8); the slice moves them to the replacement the Cypress 16 migration guide names. `@types/node` changes in `devDependencies` and in `overrides` in one commit (Trap 8: the two specs must be string-identical).

**D11 — Tailwind 4.3.5 in slice 7, as its own slice.** `@tailwindcss/line-clamp` and `@tailwindcss/aspect-ratio` are removed (both are core utilities in v4, and neither plugin's peer range names v4); `@tailwindcss/forms` 0.5.11 and `@tailwindcss/typography` 0.5.20 stay and are pinned with carets. Nothing in the dependency graph forces this slice; it is here because the target is "latest", and it is the one slice whose purpose is visual risk. The engineer kept it in the upgrade as slice 7 (OD7). *v5:* this document has no source for how Angular's builder runs Tailwind 4: whether it needs a PostCSS plugin package, and how the 589-line `tailwind.config.js` is loaded (`UNVERIFIED`). Slice 7's plan pins it from Tailwind's and Angular's documentation, and any package that needs is in slice 7's scope.

**D12 — Patch and minor bumps of everything else are one slice (8):** `@fancyapps/ui` 6.1.15, `chart.js` 4.6.2, `js-cookie` 3.0.8, `libphonenumber-js` 1.13.17, `lodash-es` 4.18.1, `moment` 2.31.0, `postcss` 8.5.34, `autoprefixer` 10.7.1, `tslib` 2.9.1, `jquery` 3.8.0, `@types/google.maps` 3.67.0. Already at latest and untouched: `animate.css` 4.1.1, `blueimp-load-image` 5.16.0, `@types/lodash-es` 4.17.12, `rxjs` 7.8.2.

**D13 — `uuid` 14.0.3 and Uppy 6 are slice 9.** `uuid` is imported in 3 files (`grep -r -l -E "from 'uuid'" src | wc -l`, 2026-12-05; v1–v4 said 12). Uppy is one file (`src/app/floorplans/store/floor-plan-uploader.service.ts:7–14`): `@uppy/core` 6.3.2, `@uppy/aws-s3` 6.3.1, `@uppy/locales` 5.3.2, and `@uppy/file-input` **removed** — it was deprecated in Uppy 5 ("Remove `@uppy/file-input` from your dependencies", uppy.io migration guide), has no release after 4.2.2, and its peer pins `@uppy/core` to 4.x. `@uppy/aws-s3` 6 is a rewrite (one `signRequest` callback replaces `getUploadParameters` and the multipart callbacks), so this is a code change against the insgt-api signing endpoint, not a version bump. The engineer confirmed it goes ahead (OD8).

**D14 — Every specifier in `package.json` is a version range, never a dist-tag.** The four `"latest"` entries are replaced with caret ranges in the slice that touches them (slice 7).

**D15 — One slice, one deploy, one soak; the soak gates the next deploy, not the next slice's work (rewritten in v6).** A slice is deployed with `npm run deploy:prod` from the host Mac, never from the container (D19), and rolled back with `npm run rollback -- <release>` (`DEPLOY.md`).

*Why v6 changed it.* v1–v5 held the start of each slice until the previous one had been in production for two working days, about 20 working days of waiting in sequence across the upgrade. The engineer asked on 2026-12-02 for that to be cut and adopted the rule below on 2026-12-05. A first draft of it was written on 2026-12-02 on a copy of v3 and never reached the repo, where slice 0's v4 was written the same day; v6 applies it to v5 with two corrections (items 2 and 5). The two days were a proxy for exposure, and a weak one here: insgt-ops has a few staff users, so a quiet window shows mainly that nobody opened a broken screen. A regression's cost is bounded, because a rollback restores a static build in one command and no slice changes stored data or the API. Across an Angular hop that rollback is itself a service-worker update, from the new worker back to the old build, and K7 as written rehearses only the forward direction: whether it gains the reverse one is part of OD16's answer. *v7:* it does, for slices 1–3 (K7). Meanwhile every working day spent waiting is a day longer on an Angular line without assured security fixes (§1.1). v6 keeps the slice order and the one-deploy-per-slice attribution, and changes what the soak gates and how long it lasts:

1. *What waits.* Slice N+1's session may start as soon as slice N is merged to `main`, and it branches from that merge. The engineer merges and deploys N+1 only after N's soak has passed (item 3). If N's soak does not pass, item 3 says what happens (*v7*, OD17). Whenever N changes after N+1 has branched, by a fix or by a rollback, N+1 rebases onto the result in a session that re-runs K1–K3 and K7 and gives a new handoff; a handoff given before the rebase is void. A fix to N is deployed as N and starts N's soak again.
2. *Production check right after the deploy.* Within the first hour, the engineer opens the production app and confirms that a tab is running the slice's build. There is no refresh dialog to accept: updates are silent and deferred (K7). A reload, or the app's own 5-minute check in a tab left open, applies the update, and `localStorage['insgt-ops.app-update.log']` then holds a `reloading` entry with `fromHash ≠ toHash`. This is the production counterpart of K7's two cases. The engineer then goes through the slice's watch items (§6.1) and the K6 surfaces. The handoff lists these checks with the slice's other post-deploy checks, and says how to tell which build a tab is running. A failure here is a rollback, not a soak finding. (The 2026-12-02 draft had the engineer "accept the refresh dialog"; slice 0 had not yet found that none exists.)
3. *Passing the soak.* One full working day of normal staff use in production after the deploy, with no staff report and no error class in the tracker that the baseline window did not show (D16). *v7, OD17 answered:*
   - (a) An error class is a Honeybadger fault.
   - (b) The codebase notes list the window's faults at each slice's start and at its handoff.
   - (c) A new fault holds the next slice's deploy until it is fixed, rolled back, or recorded by the engineer as pre-existing and newly visible, which adds it to the baseline. A fault counts as pre-existing only if it reproduces on the Angular 19 build (K7's `--from a0aee685` build is one), or the engineer records why that cannot be tried. Angular 20 newly sends AsyncPipe errors to `ErrorHandler` (§3.4), so slice 1 may surface some.
   - (d) API failures all reach the tracker as one fault: `ApiService` rethrows the response body, reported as `NonErrorThrown`. So an API regression cannot show as a new class. That is accepted as a limit through slice 2, with staff reports and K6 to catch one. Slice 3's prompt reopens it, because slice 3 makes `FetchBackend` the default (§3.4).
   - (e) Whether the Honeybadger plan's retention and monthly quota cover the window is the engineer's to check, and open. Until it is reported, the codebase notes' list is the only durable record of the baseline. *v8:* answered 2026-12-07 (§7.5): the quota is ample, and retention is listed at 90 days, so the notes' list stays the durable record.

   A deploy before the working day starts lets the decision be made at its end. The day is a floor for exposure, not a measure of safety, which is why item 4 exists.
4. *Rarely used paths are exercised on purpose.* A watch item that staff do not use every day (floor-plan upload in slice 9, for instance) is exercised in production on the soak day, by the engineer if staff will not. The handoff names which watch items need this. A longer wait does not test a screen nobody opens.
5. *Nothing to deploy.* Slices 2a, 5 and 6 are expected to ship no runtime code, and a slice that changes nothing in the build output has nothing to deploy and nothing to soak. That is shown by comparing builds, not assumed. The 2026-12-02 draft asked for a `dist/` "identical file for file" to production's, which no slice can show, for two reasons. First, the bundle imports `package.json` (`src/app/app.component.ts:14`, `src/app/core/errors/error-reporter.ts:6`; §3.4) and takes the app version from it, so a version bump changes a chunk, that chunk's hashed name, and `index.html` and `ngsw.json` after it. Second, `ngsw.json` carries a build `timestamp`, so two builds of one commit already differ in that file (an Angular issue thread, read on 2026-12-05 as a search-result excerpt, says the build timestamp in `ngsw.json` changes when the build input does not; not run here). The test is therefore in three parts. (a) *No version bump first:* the comparison is made while the slice's `package.json` still carries the `version` of the commit production is on. (b) *Two clean builds:* production's commit and the slice's HEAD are each built with `npm run build:prod` from a clean checkout with its own `npm ci`, on the same Node and in the same build environment; K7's build A under OD16's answer is such a build of production's commit. (c) *The comparison:* `diff -r` of the two `dist/` directories, leaving out `ngsw.json`, reports nothing, and the two `ngsw.json` files are equal once `timestamp` is removed from each; the output is kept as the slice's evidence. A slice that passes (a)–(c) is merged with no version bump, is not deployed and has no soak, and it does not hold the next slice's deploy. Its commits reach production with the next slice that deploys, whose handoff says so. A slice that fails any part, or whose two builds of one commit are not reproducible enough to compare, is bumped, deployed and soaked like any other. `UNVERIFIED`, pinned by the first slice that tries: how much of `package.json` the bundle takes. If the import brings in the whole manifest and not only `version`, any `devDependencies` edit changes the bundle: slices 5 and 6 then cannot pass, and slice 2a cannot if its conversion adds a package; `grep -l '@angular-eslint/builder' dist/*.js` on a production build lists a file if it does.
6. *Slice 0's window is longer, at no calendar cost.* Slice 0's soak is also the Angular 19 error baseline (D16), so it runs until slice 1 deploys, with a minimum of two working days. The minimum was met on 2026-12-05 (§6.3). The window is still open: an error class first seen in production before slice 1 deploys joins the baseline. For slice 0's own soak the comparison set is that soak, so its error half could not fail. That is by design: slice 0's soak is the baseline.
7. *Filling the gaps.* Slice 8 depends only on slice 0 (§6.1), so it is the slice to build when the next slice in order is waiting on something other than a soak: a decision, or a release K8 does not yet admit. It still deploys alone, with its own soak, and a slice that branched before it rebases onto it (item 1).

**D16 — Slice 0 goes in front of slice 1 and makes the checks trustworthy before any version moves (OD2, answered 2026-12-01).** It has four parts, in this order:

1. *Lockfile repair.* Moved here from slice 1, so that slice 0's own code is linted and its one `npm install` starts from a lock npm accepts. The rules of §6.3 apply. The lint exit status and finding count it records are the baseline for every later slice (K1).
2. *Error reporting.* An `ErrorHandler` that reports uncaught errors to an error tracker and keeps the console output Angular's default handler gives. It ships on Angular 19, and its soak window runs until slice 1 deploys (D15 item 6), so the error classes of that window are the Angular 19 baseline. It has to precede slice 1 rather than ride with it: Angular 20 starts sending AsyncPipe errors to `ErrorHandler` (§3.4), and a handler first installed during the upgrade could not tell an old error from a new one. The tracker is Honeybadger (OD10).
3. *Service-worker update rehearsal* (K7). The slice writes the script and runs it once, from the baseline build to a second build of the same commit that differs in one file, to prove the rehearsal itself works.
4. *Cypress specs for the smoke surfaces that automate:* one Material dialog, one date picker, the schedules screen, one upload. They are written and green on Angular 19 at the baseline commit, because a spec written after a hop cannot say what Angular 19 did. The map stays with K6 and the service-worker update with K7. *v6:* v2–v5 wrote "the refresh dialog" here; there is none (K7).

Slice 0 changes the version of no existing dependency. It adds at most one direct dependency, Honeybadger's browser package (`@honeybadger-io/js` as far as this document knows; `UNVERIFIED`), at a version its plan pins from the registry. It is deployed like any other slice; its soak is the longer window of D15 item 6.

*v4, as built:* `@honeybadger-io/js` 6.17.4, imported from `@honeybadger-io/js/dist/browser/honeybadger`, because the package's default typings need `node:stream`, which `@types/node@12` lacks. The client comes from `Honeybadger.factory()`, with no plugins: `configure()` would wrap every timer and `addEventListener` app-wide. Two plain `window` listeners, `error` and `unhandledrejection`, catch what happens outside Angular's zone; the second sees native promises only. Part 4 added two specs, not four: the dialog and the date picker were already covered and were broken on purpose against their existing specs instead.

**D17 — The builder package moves from `@angular-devkit/build-angular` to `@angular/build` in slice 2 (OD6 and OD11, answered 2026-12-01).** The slice runs `ng update @angular/cli --name use-application-builder` after the Angular 21 update, as a commit of its own. v1 made the move conditional on a clean diff; it is unconditional, with two hard conditions: the flat `dist/` of K3 survives (if the migration rewrites `outputPath`, the slice restores `browser: ""`), and Trap 8's `@types/node` chain is re-tested under K4 on the new tree. Any `overrides` entry keyed on `@angular/build` that D5 left is re-checked in the same commit, because `@angular/build` becomes a direct dependency. It is in slice 2 rather than slice 3 so that a `dist/` or service-worker regression is not confounded with slice 3's change-detection and TypeScript 6 changes; K7 is the check that matters most for this commit. From then on D1's `@angular-devkit/build-angular` line reads `@angular/build`, 22.3.0 in slice 3. `UNVERIFIED` that CLI 21 offers the migration: slice 2's plan runs it on an rsync copy first, and if it is not offered, that is a gap the plan reports at its gate, not a reason to defer the move silently.

**D18 — The control-flow migration is slice 10 (OD4, answered 2026-12-01).** `ng generate @angular/core:control-flow` converts the 1,136 `*ngIf` / `*ngFor` / `ngSwitch` uses (§2.3; the slice re-derives the count). It needs slice 3, because its output is reviewed under whatever OD5 decided about `strictTemplates`. It changes no dependency version, so the proposed order puts it after the slices that do; that order is not a dependency. Its last commit removes the `prefer-control-flow` `"off"` line of D9.

**D19 — The host that deploys stays on the container's Node line, managed with mise (OD3, answered 2026-12-01).** The host moved from 22.23.4 to 22.23.5 with `mise upgrade node` on 2026-12-01 (§2.3). Deploys run from the host only. `.tool-versions` pins `nodejs 22`, a major and not a patch, so the pin alone does not prove the floor: every slice's handoff command block begins with `node -v`, and from slice 3 on the expected output is 22.22.3 or later. *v7 (2026-12-05):* from slice 1 on, the block then runs `npm ci` and checks that `git status --porcelain` prints nothing, before `npm run deploy:prod`. K1–K7 verify the container's `node_modules`, and what ships is built from the Mac's. `deploy:prod` does neither: it is `npm run build:prod && ./scripts/deploy.sh` (`package.json:18`), and `scripts/deploy.sh:53–54` warns on a dirty tree and deploys anyway (insgt-ops `a0aee685`).

**D20 — The instructions that contradict this plan change now, not at slice 3 (OD9, answered 2026-12-01).** The platform `CLAUDE.md` sentence that insgt-ops "is on 19 and is not being upgraded right now" is corrected in a docs commit of its own before slice 0 starts, pointing at this document. `insgt-ops/CLAUDE.md`'s version line changes at every Angular slice's write-back, as in v1. The `insgt-ops-angular-developer` skill cannot describe Angular 22 before the code is on it: each Angular slice's write-back drafts the skill changes its hop needs, for the engineer's approval, and slice 3 drafts the rewrite for 22. *v5:* the platform `CLAUDE.md` table still lists insgt-ops as "Angular 19" (`CLAUDE.md:29`), and no slice owns that cell: **OD20**. *v7:* each Angular slice's write-back updates that cell in a platform docs commit, as it updates `insgt-ops/CLAUDE.md`'s version line (OD20).

**D21 — A temporary `overrides` entry lets Vitest 4 sit beside `@angular/build` 20 (OD15, answered 2026-12-05).** `@angular/build` 20.3.43 peers `vitest ^3.1.1` (optional). The repo runs Vitest 4 (`"vitest": "^4.0.8"`, 4.1.10 installed), and npm refuses the pair (Phase 4 finding 3). Slice 1 adds `"@angular/build": { "vitest": "$vitest" }` to `overrides`, on the same key as D5's `vite` entry if that survives. The `$` form keeps the entry from drifting from `devDependencies`. Slice 2 deletes it, because `@angular/build` 21 peers `^4.0.8` (§3.3).
- *The `$` form.* The existing `ng2-file-upload` entry already uses the nested `$` form, for packages in `dependencies` (`package.json:73–76`). Whether npm accepts it for a package in `devDependencies` is the rsync trial's to show. If it does not, the entry names the installed version literally. The trial resolves from scratch as well as against the lock. `insgt-ops/CLAUDE.md` Trap 8 records that `$@types/node`, also in `devDependencies`, fails a from-scratch resolve (`Unable to resolve reference $@types/node`) and only appears to work while a lockfile exists.
- *Why it is safe.* Nothing runs tests through Angular's own test builder. At `a0aee685`, `angular.json` has no test target: its builders are `application`, `dev-server`, `extract-i18n` and `lint` (`angular.json:18,92,103,109`). Slice 1's plan shows that this still holds at its HEAD.
- *Trap 8.* `insgt-ops/CLAUDE.md` Trap 8 gains the entry and the slice that removes it.

**D22 — §4's versions are floors: a slice takes the newest release K8 admits (OD19, answered 2026-12-05).** For every package, Angular's included (D1), a slice takes the newest release K8 admits within a range set by how `package.json` writes the §4 target:
- *A caret line:* the caret range of the §4 version. That is not "the target's major", which for a 0.x package such as `angular-calendar` would admit every breaking 0.y minor.
- *TypeScript:* the tilde range of the §4 version.
- *An exact pin (NgRx, `angularx-qrcode`):* the same major as the §4 version. Exact is how the version taken is written, not a freeze on §4's number. All six NgRx packages take one version.

The version list is frozen at the plan gate, so the trial on the rsync copy and the real install use the same versions. The plan reads the release notes between §4's version and the one it takes, and the write-back records what was taken. On 2026-12-05 the newest 20.x releases were `@ngrx/store` 20.1.0 and `angularx-qrcode` 20.0.0 (`npm view <pkg> versions`), the §4 versions.

---

## 5. Held-back packages

A package is held back when its target is lower than the registry's `latest`.

| # | Package | Latest | Target | What holds it |
| :-- | :-- | :-- | :-- | :-- |
| H1 | `typescript` | 7.0.2 | **6.0.3** | `@angular/compiler-cli@22.3.0`, `@angular/build@22.3.0` and `@angular-devkit/build-angular@22.3.0` peer `typescript >=6.0 <6.1`; `@typescript-eslint/parser@8.74.0` peers `<6.1.0`. TypeScript 7.0 is the native compiler and "does not ship with an API" (devblogs.microsoft.com, 2026-07-08), which Angular's compiler and typescript-eslint both need. |
| H2 | `@types/node` | 26.6.11 | **22.20.7** | Not a peer conflict: type definitions follow the runtime, and the runtime is Node 22 (`.tool-versions`). 26.x would type APIs that do not exist where the code runs. Vitest 5's optional peer `^22.0.0 \|\| >=24.0.0` accepts it. |
| H3 | `jquery` | 4.1.0 | **3.8.0** | The vendored `vendor/js/jquery-ui-1.12.1.custom/jquery-ui.min.js` and `jquery.ui.touch-punch.min.js` (`angular.json:46–47`). Assumption, not verified by a run: jQuery UI 1.12 calls APIs jQuery 4 removed. No automated test covers the `window`-scoped jQuery UI behaviour (assessment §8), so a trial cannot prove it safe. Lifting it means replacing the vendored jQuery UI — a follow-up, not this upgrade. |
| H4 | `@uppy/file-input` | 4.2.2 | **removed** (D13) | Listed because until slice 9 lands it holds `@uppy/core`, `@uppy/aws-s3` at 4.x and `@uppy/locales` at 4.8.4. The engineer confirmed slice 9 (OD8), so the hold is temporary. |
| H5 | `@tailwindcss/aspect-ratio`, `@tailwindcss/line-clamp` | 0.4.2, 0.4.4 | **removed** (D11) | At latest already; removed because Tailwind 4 supersedes them. Until slice 7 they stay. |

Held temporarily, by slice order rather than at the end: `@angular-eslint/*` at 21.4.0 and `eslint` at 9.39.3 until slice 5 (D9; 9.39.3 is the installed version, `package-lock.json:11460`, and v1–v4's 9.39.5 is installed by no slice; 21.4.0's hold is OD18); `vitest` at 4.1.x until slice 6 — `@angular/build@20.3.43` peers `vitest ^3.1.1` (optional), and this repo runs Vitest standalone (`vitest.config.mts` header), so the plan for slice 1 confirms npm accepts 4.1.x beside it. *v7:* angular-eslint is held at 21.4.0 only until slice 3, and ESLint 9 until slice 5 (D9, OD18). npm does not accept Vitest 4.1.x beside `@angular/build` 20 without D21's override (OD15).

Nothing else is held back: every other target in §4 equals the registry's `latest` on 2026-12-01.

---

## 6. Delivery slices

### 6.0 Verification kit — every slice

- **K1 Checks.** `npm run lint`, `npm run test`, `npm run build:prod`, and `xvfb-run -a npm run test:e2e` against `bin/dev api ops`, each captured with its exit status. Expected: lint's exit status and finding count equal to the slice-0 baseline (v1 wrote "exit 0", which the baseline may not be); unit and build exit 0; Cypress exit 0 with all specs passing. The floors are the counts slice 0 records after adding its specs, never lower than §2.1 (625 unit tests; 64 specs, 489 tests). *v4:* slice 0 recorded lint exit 0 with 0 findings, 654 unit tests in 44 files, and 67 specs with 496 tests (`dependency-upgrade-codebase-notes.md`). *v5:* lint's other two baselines are part of K1, because a lint run that examines nothing also exits 0. First, lint examines the files slice 0 counted (941 `.ts`, 242 `.html`, counted as the notes describe), adjusted for files the slice adds or removes. Second, the two planted violations still fail it, on an rsync copy. *v7:* a rule this plan turns off (§1.3) leaves the baseline at 0; slice 1's plan also reports the finding count with `prefer-inject` on, as a record, not a baseline (OD13). *v8:* the examined-file count is 945 `.ts` and 242 `.html` from slice 0's commit `77545e48` on, not 941: the notes counted before slice 0 added four files (slice 1's Q3). Slice 1 adds and removes none, so its baseline is 945 / 242 with 0 findings; with `prefer-inject` on, 839 findings, all that rule.
- **K2 Tree.** `npm ls` exits 0 with no `invalid` or `missing`; `npm ci` succeeds on an rsync copy of the repo in the scratchpad; `git status --short package-lock.json` is checked after every npm command. *v7:* v1–v6 gave the reason as npm pruning this lock on its own, which it does not. The 2026-12-03 prune came from container setup's `npm install --legacy-peer-deps`, fixed on `main` by `7a7928d` (codebase notes, *The lockfile*). The check stays. *v8:* `npm ls` reads `npm ls --all`. Plain `npm ls` exited 0, with no `invalid` line, on a slice 1 trial tree that `npm ls --all` rejected (slice 1 plan, F4). At `a0aee685` and at slice 1's HEAD `npm ls --all` exits 0; its `UNMET OPTIONAL` lines are not problems.
- **K3 Build output.** The four control files (`index.html`, `ngsw.json`, `ngsw-worker.js`, `manifest.webmanifest`) exist at the root of `dist/` and no `dist/browser/` directory appears (`DEPLOY.md` file classes). Initial bundle size is reported against 2.63 MB until slice 0 lands, then against the size slice 0 records (it adds the tracker's package): 2.69 MB. *v4:* `dist/index.html` holds no inline `<script>` (`grep -o -E '<script[^>]*>' dist/index.html | grep -v -c 'src='` → `0`). A frame of an error raised in inline script names the document URL, query included, and the error reporter does not strip it (§6.3); slice 2 changes the builder that writes this file. *v5:* `DEPLOY.md`'s after-upgrade check is part of K3. `find dist -maxdepth 1 -type f ! -regex '.*[-.][A-Z0-9]\{8\}\.\(js\|css\)$'` lists only files in `deploy.sh`'s `CONTROL` or `UNHASHED` lists (`DEPLOY.md:69–75`; 4 and 5 files at `a0aee685`). Any other file is a STOP: the fix `DEPLOY.md` prescribes changes the file classes, which non-goal 5 excludes. *v7 (finding 22, accepted 2026-12-05):* `dist/index.html` carries exactly one inline event-handler attribute, `onload="this.media='all'"`. It sets a stylesheet's `media` and calls nothing that can throw. `grep -o -i -E '[[:space:]]on[a-z]+=[^[:space:]>]*' dist/index.html` prints that one attribute and nothing else. Any other inline event-handler attribute is a STOP. The attribute is pinned, not accepted as a class, because slice 2 changes the builder that writes the file. *v8:* in the container, run that `find` with GNU find's `-regextype posix-basic`, or with the shell's own `find` (bfs). GNU find 4.10's default emacs syntax has no `\{8\}`, so the expression matches nothing and every file is listed: 182 at slice 1's HEAD, against 9 the other two ways. The Mac's BSD find reads it as written, so `DEPLOY.md` is unchanged.
- **K4 Overrides.** Each entry of `package.json` `overrides` is either still needed (shown by removing it on the rsync copy and pasting the failure) or deleted in this slice.
- **K5 Guide reconciliation.** Angular slices only: the plan lists every step of angular.dev/update-guide for the hop, marks each *done by schematic*, *done by hand*, or *not applicable* with the grep that shows it. *v5:* the guide does not render to a fetch (§3.4), so "every step" is shown against three sources, each listed in the plan. (1) The guide, as far as it can be read. (2) The update migrations that actually run, from `node_modules/@angular/core/schematics/migrations.json` and `node_modules/@schematics/angular/migrations/migration-collection.json` at the new version, read on the rsync copy. (3) The breaking-changes sections of the framework's `CHANGELOG.md` (github.com/angular/angular) for the major. A step in any of them that §3.4 lacks is a plan gap.
- **K6 Engineer smoke.** The engineer clicks through the surfaces no test loads, on the dev build before deploy: the map (`/#/map`) and the slice's watch items (§6.1). Until slice 0's specs are green the list also holds schedules, one upload, one Material dialog and one date picker. This row is typed `engineer` in every slice's coverage table. The same surfaces are checked again in production right after the deploy (D15 item 2).
- **K7 Service-worker update rehearsal.** *v4, rewritten from slice 0.* `node scripts/rehearse-update.mjs` (insgt-ops) builds HEAD and a copy differing in one `<meta>` line of `index.html`, serves both on `localhost` and runs `cypress/rehearsal/service-worker-update.cy.ts`. A slice whose question is "does the deployed build reach staff" points build A at the commit production is on and build B at the slice. The session runs it in the container; the engineer can run the same command on the host. Expected, in two cases, each on a fresh origin with the worker in control and finished caching A:
  - *Reload:* the files are swapped and the page is reloaded once. `localStorage['insgt-ops.app-update.log']` gains a `reloading` entry with `trigger: 'navigation'` and `fromHash ≠ toHash`; build B's marker is present; nothing calls `console.error`.
  - *Open tab:* the files are swapped with no reload and no navigation. At the app's own 5-minute check the log gains `trigger: 'idle'`, with the same conditions.
  
  There is no refresh dialog: since insgt-ops v9.55.0 updates are silent and deferred (`AppUpdateService`, `DEPLOY.md` Rollback). The worker offers an update only to a tab it has mapped, by that tab's first request through it, so the open-tab case sends one request first (`dependency-upgrade-codebase-notes.md`, *The K7 rehearsal*). Slice 0 also added `node scripts/rehearse-update.mjs error-report`, which proves the production error report the same way.

  *v5:* **OD16** asks which slices count as "a slice whose question is 'does the deployed build reach staff'". It also asks how such a slice builds A from production's commit. The script builds A from the clean tree (`scripts/rehearse-update.mjs:147`), and its copies share the repo's one `node_modules`, so it cannot build an Angular 19 commit once the tree is on 20.

  *v7 (OD16):* slices 1, 2 and 3 rehearse from production's commit.
  - *`--from`.* Slice 1's first commit adds `--from <commit>` to `scripts/rehearse-update.mjs`. Build A is then that commit, checked out and built with its own `npm ci` outside the repo directory, so K1's file counts and `git status` never see it. The option is proven before any `ng update`, by reproducing slice 0's results with `--from a0aee685`.
  - *The reverse case.* For slices 1–3 the rehearsal adds one: a tab controlled by the slice's worker updates back to production's build. Rollback is D15's remedy, and across a major it is itself a service-worker update. Whatever change the case needs is proven like `--from`: on Angular 19, before any `ng update`. Whether it fits in the two commits below is slice 1's plan's to show; if it does not, that is a question for the engineer at the plan gate.
  - *The parser.* If Angular 20 changes `/ngsw/state`'s debug text, the spec's parser changes in a commit of its own.
  - *The ban.* The slice 1 prompt's ban on changing slice 0's script and specs is lifted for those two commits only.

  *v8 (slice 1).* `--from` and the reverse case are insgt-ops `f1e0f168`, proven on Angular 19 before any `ng update`. The parser commit was not needed: the function that writes the worker's debug text is identical in 19.2.19 and 20.3.35 (slice 1 plan, F17). Results are in the codebase notes. Slice 1's review raised two findings on the rehearsal that the ban puts outside slice 1, and they go to slice 2's plan, which also rehearses from production's commit (`reviews/2026-12-07-slice-1-insgt-ops.md`):
  - `--from` with `--skip-build` reuses whatever builds the work directory holds, with nothing checking which commit they came from. `--patch` with `--skip-build` has been silent the same way since slice 0.
  - No case shows that the app boots after the swap, only which `index.html` the worker serves. A rendered sign-in control would show it.

  Whether slice 2 may change the script and spec for them is the engineer's call at its plan gate.
- **K8 Release age (OD12, adopted 2026-12-01).** Every lock entry a slice adds or changes was published at least seven days before the install, read from the registry's `time` field; the plan lists the entries with their dates. D1's "takes the newer patch" means the newest patch that old, and a §4 target younger than that on the day is replaced by the previous patch and recorded at write-back. **Override:** the engineer may admit a younger release that fixes a published advisory. The override is given in chat, for a named package and version, and the plan records the advisory it answers; a session never grants it to itself, and a too-young release without one is a STOP. Enforcement: slice 0's plan tests on an rsync copy whether `npm install --before=<date>`, and `ng update` with `npm_config_before` set, refuse a too-young version (`UNVERIFIED`). If they do, installs run that way; either way the dated list is the evidence. *v5:* slice 0 tested `npm install --before` only, and it works (§8 v4). Whether `ng update` honours `npm_config_before` is slice 1's plan's to test. Until it is shown, D1's exact versions are what keep `ng update` inside K8. Also, nine lock entries resolve from `npm.fontawesome.com`, not the public registry (`grep -o -E '"resolved": "https://[^/]+' package-lock.json | sort | uniq -c` → 9 and 1430). Among them is `@fortawesome/angular-fontawesome` (`package-lock.json:4274`), which slice 1 moves. Whether that registry serves `time` and honours `--before` is untested; slice 1's plan pins it. The reason is the other half of the security picture: an upgrade to latest also pulls the newest releases, and in July 2026 stolen credentials were used to publish malware in the AsyncAPI and Jscrambler packages (csoonline.com, 2026-07-15, read as a search-result excerpt). *Assumption:* a compromised release is usually found within days of publication.

### 6.1 Slice table

Every slice lives in `insgt-ops` alone and has no cross-repo deploy ordering. **"Visible" is "nothing intended" for all twelve** (eleven before v7 added 2a): that is the nature of an upgrade, not a sequencing defect, and it is why K6 exists.

| # | Slice | Scope | Prerequisite | What becomes visible | Dependency seam |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 0 | Trustworthy checks (D16) | (1) Repair the lockfile so `ng lint` runs; record the true lint baseline. (2) An `ErrorHandler` reporting to Honeybadger (OD10). (3) The K7 rehearsal script. (4) Cypress specs for one Material dialog, one date picker, schedules, one upload. | Baseline §2 reproduced; platform `CLAUDE.md` corrected (D20) | Nothing to staff; errors now reach Honeybadger | Every later slice compares against its lint baseline, test floors and error baseline |
| 1 | Angular 20 | (1) `ng update` core + CLI to 20.3.35 / 20.3.43, Material to 20.2.14. (2) TypeScript 5.9.3. (3) D3 column 1, D4, D5. (4) v20 guide steps. *v7:* (5) `--from` for K7, first (OD16). (6) `fontawesome-svg-core` 7.3.1 (D8), the vitest override (D21), `prefer-inject` off (§1.3). Versions are floors (D22) | 0 deployed and soaked; its recorded results reproduced; *v5:* OD13–OD17, OD19 and OD20 answered (*v7:* answered, §7.5) | Nothing intended; *v5:* the watch items are what it moves: icons (`fa-icon` and the three direct core imports, OD14), QR codes (no Cypress spec), ng-select, file upload | Slices 2, 2a, 3–7, 9 and 10 build on it; 8 does not need it |
| 2 | Angular 21 | `ng update` to 21.2.26 / 21.2.31, Material 21.2.14; D3 column 2; `provideZoneChangeDetection()`; `prefer-control-flow` off (D9); CDK overlay top-layer check; the builder package move (D17); *v7:* D21's `vitest` override deleted | 1 deployed and soaked | Nothing intended; overlay stacking is the watch item, then the `dist/` layout and the service-worker update (K7) | zone.js 0.16 and Angular 22 need 21 |
| 2a | Tooling: flat config (*v7*, OD18) | D9: `.eslintrc.json` → `eslint.config.js` on angular-eslint 21.4.0 and ESLint 9.39.3, no version change; `eslint --print-config` before and after, and K1 | 2 | Nothing — no runtime code ships (D15 item 5) | Slice 3's angular-eslint 22.8.0 reads flat config only |
| 3 | Angular 22 | `ng update` to 22.3.0 (all four groups, the builder as `@angular/build`); TypeScript 6.0.3 with the tsconfig changes of §3.4; D3 column 3 (*v7:* angular-eslint 22.8.0, with `prefer-on-push-component-change-detection` off, D9); the Eager migration; OD5's `strictTemplates` answer. *v7:* its prompt reopens OD17 (d) (D15 item 3) | 2 deployed and soaked; *v7:* 2a; host on Node ≥ 22.22.3 (met 2026-12-01, D19; re-checked at the handoff) | Nothing intended; change-detection behaviour is the watch item | Slices 4–6 and 10 need Angular 22 and TypeScript 6 |
| 4 | Angular-coupled libraries | D6 zone.js 0.16.3; D7 angular-calendar 0.32.2 + date-fns 4.4.0 + the two new peers; D8 ng2-charts 11.0.0 (*v7:* the core moved to slice 1) | 3 | Nothing intended; the scheduler calendar and the KPI charts are the watch items | — |
| 5 | Tooling: lint | D9 as v7 splits it: ESLint 10.16.0, `@typescript-eslint/parser` 8.74.0 (flat config is slice 2a; angular-eslint 22.8.0 is slice 3) | 3 | Nothing — no runtime code ships | — |
| 6 | Tooling: tests and types | D10 | 3 (Vitest 5 beside `@angular/build` 22; `@types/node` 22 beside the 22 builder) | Nothing — no runtime code ships | — |
| 7 | Tooling: Tailwind 4 | D11, D14 | 3; independent of 4–6 | Nothing intended; **every screen is the watch item** (utility renames, default border colour, browser floor Safari 16.4 / Chrome 111 / Firefox 128) | — |
| 8 | The rest: patch and minor | D12 | 0 — can run at any point after it, including before slice 1 | Nothing intended | — |
| 9 | The rest: majors | D13: uuid 14.0.3; Uppy 6 with `@uppy/file-input` removed | 8, and 1 (*v5:* `@uppy/core` 6.3.2 publishes an `exports` map with no `main` or `types`, which `moduleResolution: node` likely cannot resolve; inference, not run) | Nothing intended; floor-plan upload is the watch item | insgt-api's S3 signing endpoint is read, not changed — if the plan finds it must change, that is a cross-repo slice and a STOP |
| 10 | Control-flow migration | D18: `ng generate @angular/core:control-flow`; remove the `prefer-control-flow` `"off"` line | 3; proposed last, after 9 | Nothing intended; **every template is the watch item** | — |

Slices 4, 5, 6, 7 and 10 are independent of each other once 3 has landed; the table's order is the proposed order, not a dependency.

**A prerequisite of "N deployed and soaked" gates the deploy, not the start (D15 item 1).** The slice may be planned and built once N is merged to `main`; the engineer merges and deploys it only after N's soak has passed. Where the prerequisite column names a slice number alone ("3"), it means the same. Whether slices 2a, 5 and 6 deploy at all is D15 item 5's test.

### 6.2 Slice 1 notes

- **The lockfile repair is no longer here.** v2 moved it to slice 0 (§6.3); slice 1 starts from a lint check that runs.
- **ng-select crosses six majors (14.9.0 → 20.7.0)** and its changelog could not be read for this document (§8). The plan reads the release notes for 15 through 20 and greps the 2 import sites.
- **angular-eslint 20** removes `component-class-suffix` and `directive-class-suffix` from the recommended config; `.eslintrc.json` already sets both to `"off"`, so nothing changes. It also stops suppressing template parse errors by default.
- **Order inside the slice.** `ng update` refuses to move Angular while a peer-locked library is behind, and the libraries refuse the old Angular. The plan's trial run on an rsync copy establishes the order that resolves — which packages go on the `ng update` command line together — and pastes it.
- **v7 — the answers that shape slice 1** (§7.5):
  - `prefer-inject` is off, and the count with it on is reported (§1.3, K1).
  - The tree holds one Font Awesome core (D8).
  - The vitest override is in (D21).
  - `--from` comes first, and the rehearsal gains the reverse case (K7).
  - Its handoff applies D15 item 3's soak rule.
  - Its versions are frozen at the plan gate (D22).
  - Its write-back updates the platform `CLAUDE.md` cell (D20).
  - K3 checks the inline handler (finding 22).
- **v7 — the lock prune explained.** The engineer's test of 2026-12-05 found the cause of the 2026-12-03 prune: `.devcontainer/setup.sh` ran `npm install --legacy-peer-deps` on every container create. Platform commit `7a7928d`, on `main`, makes it run `npm ci` instead (codebase notes, *The lockfile*). A container created before that commit may still hold a `node_modules` 13 packages short, so slice 1 runs `npm ci` in the container before it reproduces the baseline.
- **v8 — what slice 1 found** (plan `docs/plans/dependency-upgrade-slice-1.md`; insgt-ops `a0aee685..77979767`, 11 commits):
  - *Taken (D22):* core 20.3.35, CLI 20.3.43, Material, CDK, `material-moment-adapter` and `google-maps` 20.2.14, TypeScript 5.9.3, NgRx 20.1.0, ng-select 20.7.0, angular-fontawesome 3.0.0 with `fontawesome-svg-core` 7.3.1, ng2-file-upload 9.0.0, angularx-qrcode 20.0.0, angular-eslint 20.7.0. angular-eslint's migration raised the `package.json` floors of `@typescript-eslint/parser` (^8.33.1) and `eslint` (^9.28.0); the installed versions did not move.
  - *`ng update` forces its install,* and everything goes on one command line (D3, v8).
  - *`@angular/google-maps` is its own package group.* `ng update @angular/material` left it at 19.2.19, whose peer range also admits core 20, so `npm ls --all` stayed clean and S2 caught it. Slice 1 installed 20.2.14 non-forced in a commit of its own; its v20 migration is a no-op. Slices 2 and 3 name it. `UNVERIFIED`: whether it can join the one `ng update` command line.
  - *`moduleResolution: bundler`.* The CLI's `update-module-resolution` migration sets it, and ng2-charts 6's typings then fail on `chart.js/dist/types/utils`, which chart.js's `exports` map hides. A `tsconfig.json` `paths` entry maps it (slice 1's Q2); slice 4 revisits it when it moves ng2-charts.
  - *D5 and D21.* D5's `vite` entry went with the core command: beside the new `vitest` entry it reached vitest's own vite (plan, F7 and F9). npm refuses D21's `$vitest` form, so the entry names `4.1.10` (F8). `insgt-ops/CLAUDE.md` Trap 8 records both.
  - *angular-fontawesome 3 rethrows a missing icon on every change detection.* `renderedIconHTML` is a `computed`, and `findIconDefinition` throws inside it, for an undefined icon or for a name the library lacks; 1.0 threw once, in `ngOnChanges`. A `faPen` that `user-account-list` had left undefined since `b0522e77` became a teams table with empty rows (fixed in `beda84aa`). Slice 1's review traced every way a name reaches `<fa-icon>` (codebase notes). An icon name bound from data must be registered in `icon.module.ts`.
  - *Font Awesome 7's icon width* is held at 6's (§1.3). *ng-select 20* defaults `fixedPlaceholder` to `true`; the tag-photo select sets it `false`.
  - *Node.* CLI 20 needs Node `^20.19.0 || ^22.12.0 || >=24.0.0`. The host is on 22.23.5 (D19).

### 6.3 Slice 0 notes

- **Lockfile repair first, alone, before anything else in the slice.** The commit adds what the lock is missing so that `ng lint` loads its plugin; it changes no version of any direct dependency. If lint then reports findings, that count is the baseline and is not fixed in this slice. If repairing the lock requires a decision beyond "let npm add the missing peer" — a direct `devDependency` on `@typescript-eslint/utils`, or a regenerated lock — the plan pins it (the `overrides` block is load-bearing; Trap 8).
- **The tracker install comes after the repair, in its own commit.** v1 had the repair in slice 1. With slice 0 adding a dependency, an install on the unrepaired lock could write the missing peer into the same lock diff as the new package, and the repair would no longer be a commit that changes nothing else. This is an assumption about npm's behaviour, which is why the order is fixed rather than tested.
- **The handler must not change what staff see.** No dialog, no toast, no redirect: the error is reported and then logged as it is today. Whether the tracker needs a key in the bundle, and where that key comes from at build time, is pinned by the plan against `DEPLOY.md`.
- **The Honeybadger project and its key are the engineer's.** The session creates no account, project or key. The plan names what it needs — a browser API key for an insgt-ops project — and the engineer supplies it. *Assumption:* a browser key ships in the bundle and is public by design; the plan confirms that against Honeybadger's documentation. The plan also pins what a notice may carry: the error, the route and the app version, and no token, request body or form value.
- **Reporting is on in production builds only.** The dev build and Cypress runs send nothing, so the baseline window holds production errors only.
- **The error baseline is a window, not a count.** The slice's handoff names the first production hour the handler was live; the error classes seen from then until slice 1 deploys, at least two working days (D15 item 6), are what D15 compares against. That window may show errors that have always been there: they are recorded, not fixed in this slice.
- **Bundle size.** The tracker's package adds to an initial bundle already over its warning budget (§2.2). The plan reads the `maximumError` budget in `angular.json` before the install; the size slice 0 reports replaces 2.63 MB as the comparison number (K3).
- **v4 — what a notice carries, as built and reviewed:** the error's class, message and stack, a `<class>: <message>` fingerprint (hashed build-file names replaced), the page URL with both query strings removed and secret-bearing routes cut, the app version, the environment and the user agent. Never: cookies, params, session, context, headers, breadcrumbs, the referrer, anything thrown that is not an `Error` beyond its type, or a `SyntaxError`'s quoted input excerpt. The library logs nothing to the console, a page load sends at most 25 notices, and stack-frame URLs are sent as they are (the engineer, 2026-12-02; K3's inline-script check is why that holds).
- **Specs follow the repo's existing Cypress conventions**, as the `insgt-ops-angular-developer` skill and the 64 existing specs state them; the slice adds no test tooling.
- **`UNVERIFIED`, pinned by the plan:** where the service worker is registered and under what condition; whether any provider already replaces `ErrorHandler` (§2.3 found 0 hits for the token); the tracker package's version and peers; that `insgt-api` reports to Honeybadger; whether production stack traces are readable without a source-map upload, which would touch the deploy scripts and is reported at the plan gate, not added. *v5:* all five were settled in slice 0's plan (`docs/plans/dependency-upgrade-slice-0.md`); what they established is in the codebase notes and in D16's v4 paragraph.
- **v5 — deployed and soaked.** Release `1796233756`, 2026-12-02 17:49:16 UTC, `a0aee685`, 9.70.0. The engineer confirmed the soak on 2026-12-05: no staff report, release still live, and no Honeybadger fault but the deploy check `135960390`. Post-deploy check 5 still waits for a notice raised by app code. The window and the checks are recorded in the codebase notes. *v6:* that confirmation is the two-working-day minimum of D15 item 6, not the end of the window. The baseline window stays open until slice 1 deploys, and an error class first seen in it before then joins the baseline. *v7:* fault `135960390` exercised the `window` `error` listener, not `HoneybadgerErrorHandler`. No production notice has yet gone through the handler or the `unhandledrejection` listener (codebase notes, *The baseline window*).

---

## 7. Open decisions

No decision was open as of v3. OD5's method is accepted and its outcome is decided in slice 3's plan (§7.1). *v5:* OD13–OD20 are open (§7.4). The Phase 4 pass raised them on 2026-12-05. *v6:* D15 was rewritten outside the OD list, from the engineer's request of 2026-12-02 and his adoption of it on 2026-12-05; D15 records why. *v7:* OD13–OD20 were answered and finding 22 accepted on 2026-12-05 (§7.5). One part stays open: OD17 (e), which the engineer checks. *v8:* OD17 (e) was answered on 2026-12-07 (§7.5); no decision is open.

### 7.1 Answered on 2026-12-01

| # | Answer | Recorded in |
| :-- | :-- | :-- |
| OD1 | Accepted: D3 stands. | D3 |
| OD2 | A narrow slice 0 goes first: error reporting on Angular 19, a service-worker update rehearsal, and specs for the smoke surfaces that automate. No staging, no CI. | D16, K7, §6.3 |
| OD3 | The host is updated with mise and is the only place deploys run from. Done 2026-12-01: 22.23.5. | D19, §2.3 |
| OD4 | Yes, as its own slice. | D18, slice 10 |
| OD5 | Method accepted: slice 3's plan measures, then the engineer decides. The decision itself is still to be made there. | §6.1 row 3 |
| OD6 | Yes, move to `@angular/build`. | D17 |
| OD7 | Tailwind 4 stays in the upgrade as slice 7. | D11 |
| OD8 | Uppy 6 goes ahead. | D13, H4 |
| OD9 | Now, not at slice 3: the upgrade starts immediately because an unsupported Angular receives no security fixes. | D20, §1.1 |
| OD10 | Honeybadger. | D16, §6.3 |
| OD11 | Yes: the builder package move goes in slice 2. | D17 |
| OD12 | Adopted, with the engineer's override for critical patches. | K8 |

### 7.2 The questions as v1 asked them

Kept for the record; the answers are in §7.1. Each carries what would answer it, what each answer implies, and what waits.

| # | Question | How to answer | Implies | Blocks |
| :-- | :-- | :-- | :-- | :-- |
| OD1 | D3 moves the single-major libraries with Angular. The brief asked for Angular core and CLI first, coupled libraries after. Accept D3? | On an rsync copy: `ng update @angular/core@20 @angular/cli@20` alone, and paste whether npm resolves without `--force`. Slice 1's plan does this. | If it resolves alone: D3 can be undone and slices 1–3 shrink. If not (expected, §3.2): D3 stands or the intermediate deploys run on a forced tree. | Slice 1 scope |
| OD2 | The August assessment concluded "tests must come first" (staging, a CI canary, specs for map / schedules / refresh dialog, an `ErrorHandler`). This design proceeds without them and relies on K6 and a soak. Accept, or put a slice 0 in front? | Engineer's judgment; assessment §8 and §0.1.5 are the evidence. The soak length in D15 is part of the same answer. | Slice 0 would add roughly the assessment's WS-0 (28–56 h, its estimate). Without it, a regression on an untested route is found by staff. | Nothing technically; the risk posture of every slice |
| OD3 | Which Node does the Mac that runs `npm run deploy:prod` have? | `node -v` on the Mac. | Below 22.22.3: upgrade it before slice 3. The container is fine (22.23.5). | Slice 3 deploy |
| OD4 | Run the control-flow migration (`ng generate @angular/core:control-flow`) as a slice of this upgrade? | No removal version is published; lint will ask for it from angular-eslint 21 on (D9 turns the rule off). | Yes: one more slice after 3, about 1,136 template edits by codemod, reviewed with `strictTemplates` (OD5). No: non-goal 1 stands and the rule stays off. | Nothing |
| OD5 | Angular 22 makes `strictTemplates` default to true and this repo sets no `angularCompilerOptions`. Keep the old behaviour explicitly, or take strict templates in slice 3? | Slice 3's plan runs the v22 migration on an rsync copy and reports (a) whether it writes `strictTemplates: false`, (b) the error count with it on. | A small count: fix in slice 3. A large one: write `false` explicitly in slice 3 and open a follow-up. | Slice 3 scope |
| OD6 | Replace `@angular-devkit/build-angular` with `@angular/build` (`ng update @angular/cli --name use-application-builder`)? v22's guide says to move application builds to `@angular/build`; the app already uses the `application` builder through the old package. | Slice 3's plan runs the migration on the copy and diffs `angular.json`, the lock size and `dist/`. | Yes: the webpack tree leaves `node_modules`, and Trap 8's `@types/node` ERESOLVE chain may go with it. Must keep the flat `dist/` (K3). No: stays on a deprecated package that still publishes 22.3.0. | Nothing; proposed for slice 3 if the diff is clean |
| OD7 | Tailwind 4 (slice 7) inside this upgrade, or held at 3.4.19 as a separate project? | Engineer's judgment. `npx @tailwindcss/upgrade` on a copy gives the diff size. | Held: `tailwindcss` joins §5 as held back by choice, D14's pinning moves to slice 8. | Slice 7 |
| OD8 | Uppy 6 (slice 9) rewrites `@uppy/aws-s3` usage. Do it, or hold Uppy at 4.x? | Slice 9's plan reads `floor-plan-uploader.service.ts` against the Uppy 6 migration guide and the insgt-api endpoint it calls. | Hold: H4 becomes permanent for now and three Uppy packages stay at 4.x on a line that last published 2025-08. | Slice 9 |
| OD9 | The platform `CLAUDE.md` says insgt-ops "is on 19 and is not being upgraded right now", and the `insgt-ops-angular-developer` skill is written for Angular 19. When do they change? | Engineer's call; proposed: both are edited at slice 3's write-back, and `insgt-ops/CLAUDE.md`'s version line at every Angular slice. | Until then a session reading `CLAUDE.md` is told not to do what this document plans. | Nothing |

### 7.3 The questions v2 added

Kept for the record; the answers are in §7.1.

| # | Question | How to answer | Implies | Blocks |
| :-- | :-- | :-- | :-- | :-- |
| OD10 | Which error tracker does slice 0 report to? | Engineer's call. Proposed: Honeybadger, which `insgt-api` adopted ahead of the Rails upgrade (`UNVERIFIED` in this document; slice 0's plan confirms it from the `insgt-api` Gemfile). | The same tracker in both repos gives one place to read a soak. Another tracker makes slice 0 larger; a hand-rolled reporting endpoint in `insgt-api` would make it cross-repo, which is a STOP. | Slice 0 |
| OD11 | D17 puts the builder package move in slice 3, the heaviest slice. Move it to slice 2 instead? | Slice 2's plan runs `use-application-builder` on an rsync copy at Angular 21 and diffs `angular.json`, the lock and `dist/`. `UNVERIFIED` that the migration is offered at 21. | Slice 2: a `dist/` or service-worker regression is not confounded with slice 3's change-detection and TypeScript 6 changes. Slice 3: as answered under OD6. | Nothing; slice 3 unless changed |
| OD12 | Adopt K8, the seven-day release-age rule? | Engineer's judgment. | Yes: a target in §4 may be too young on the day its slice starts, and the slice takes the previous patch and records it. No: K8 is deleted and D1's clause stands as written. | Nothing; applies from slice 0 if adopted |

### 7.4 The questions v5 added

Raised by the Phase 4 pass on 2026-12-05 (`reviews/2026-12-05-dependency-upgrade-design-phase-4.md`; "finding n" refers to that record). Each "Proposed" is the author's recommendation, not a decision. *v7:* kept for the record; the answers are in §7.5.

| # | Question | How to answer | Implies | Blocks |
| :-- | :-- | :-- | :-- | :-- |
| OD13 | angular-eslint 20's recommended config adds `@angular-eslint/prefer-inject` as an error (finding 1). `.eslintrc.json:17–20` extends that config, and `src` has 355 non-spec constructors, so K1's "equal to the baseline" fails, and the slice 1 prompt treats turning a rule off as a trap. Holding angular-eslint at 19.8.1 (not peer-forced at 20) only moves the question to slice 2: 21.1.0's config has the rule too. Turn it off, or migrate? | Engineer's call. Proposed: `"@angular-eslint/prefer-inject": "off"` in slice 1, with a comment, as D9 does for `prefer-control-flow`. The `inject()` migration stays out of the upgrade, like the conversions of non-goal 2. Slice 1's plan reports the finding count with the rule on, so the size of what is deferred is recorded. | Off: K1's baseline stays 0, and the deferral is written down. Migrate: a codemod over roughly 200 files, as its own slice reviewed like slice 10. Neither: K1 cannot pass. | Slice 1 |
| OD14 | angular-fontawesome 3.0.0 *depends* on `@fortawesome/fontawesome-svg-core ^7.0.0`, while the app's own core stays 6.7.2 until D8 (finding 2). Slice 1 would ship two cores, one for `fa-icon` and one for the direct imports at `scheduler/map/scheduler-map.pipe.ts:4`, `shared/ui/buttons/fab-button.component.ts:5` and `shared/notice/notice.component.ts:6`. 2.0.1 depends on `^6.7.2`, but slice 2's 4.0.0 needs `^7.1.0`, so it only defers the split by one slice. | Engineer's call. Proposed: move D8's core half, `@fortawesome/fontawesome-svg-core` 7.3.1, into slice 1. The three icon packs are already 7.3.1, so the core is the odd one out. Icons become a slice 1 watch item (K6); ng2-charts stays in slice 4. | Move: one core. Font Awesome 7's rendering changes (not read, §8) land in slice 1, which K6 watches. 2.0.1: slice 2 faces the same choice. Two cores: a state no check sees, in production for three slices. | Slice 1 |
| OD15 | `@angular/build` 20.3.43 (inside `build-angular`) has an optional peer `vitest ^3.1.1`, and the repo runs Vitest 4.1.10 (finding 3). On a minimal manifest this fails with `ERESOLVE … peerOptional vitest@"^3.1.1" from @angular/build@20.3.43`. D3 forbids `--force` and `--legacy-peer-deps`, no decision allows a new override, and Vitest 5 (slice 6) is also outside `^3.1.1`. | Engineer's call. Proposed: an `overrides` entry `"@angular/build": { "vitest": "<the installed version>" }` in slice 1, on the same key as D5's `vite` entry if that survives, explained in Trap 8, and deleted in slice 2, where `@angular/build` 21 peers `^4.0.8`. On a minimal manifest it resolves: exit 0, vitest 4.1.10. `npm ls` with it on the real tree is untested; slice 1's plan runs it on an rsync copy (K2). | Override: one temporary, documented override. Vitest 3.2 for one slice: the unit runner changes under K1's comparison and changes back in slice 2. | Slice 1 |
| OD16 | K7 for an Angular hop (finding 4): which slices need build A at production's commit, and how is A built? The script builds A from the clean tree and shares one `node_modules` (`scripts/rehearse-update.mjs:147`, `:174`). The slice 1 prompt asks for that run and also forbids changing the script. A second risk: if Angular 20 changes `/ngsw/state`'s debug text, the spec fails loudly (codebase notes) and has to be changed, which is also forbidden. | Engineer's call. Proposed: slices 1, 2 and 3 all need it, slice 2 most (D17). Slice 1's first commit adds a `--from <commit>` option that builds A in its own worktree with its own `npm ci`, proven by reproducing slice 0's results with `--from a0aee685`. If Angular 20 changes `/ngsw/state`'s text, the spec's parser is changed in a commit of its own. The prompt's ban on changing slice 0's script and specs is lifted for those two commits only. | `--from`: each hop is rehearsed before it deploys. Script unchanged: K7 proves only a same-version update, and the hop is first exercised by the production deploy (post-deploy check 4), with rollback as the remedy. A hand-built A run with `--skip-build`: no script change, but it depends on the script's internal layout. | Slice 1 |
| OD17 | D15's error gate (finding 7). (a) Does "error class" mean the JS class or the Honeybadger fault, fingerprinted `<class>: <message>` (slice 0 plan)? (b) Where are the window's faults recorded? (c) What does a new fault in a soak do? (d) API failures all reach the tracker as one fault: `ApiService` rethrows the response body, which is reported as `NonErrorThrown` (slice 0 plan, line 155), so an API regression cannot show up as a new class. (e) The Honeybadger trial ended 2026-11-25 (slice 0 plan, line 360); do quota and retention cover the window? | Engineer's call; (e) from the Honeybadger account. Proposed: (a) a Honeybadger fault. (b) The codebase notes list the window's faults at each slice's start and handoff; as of 2026-12-05 there is none but the deploy check. (c) The next slice waits until each new fault is fixed, rolled back, or recorded by the engineer as pre-existing and newly visible, which adds it to the baseline. Angular 20 newly sends AsyncPipe errors to `ErrorHandler` (§3.4), so slice 1 may surface some. (d) Accepted as a limit: staff reports and K6 catch API regressions. | Without (a)–(c), the gate is a judgment made at the end of a soak with no rule. Without (e), the window can disappear before it is compared. | Slice 1's handoff, which names what to watch |
| OD18 | `@angular-eslint/builder` and `schematics` 21.4.0 peer `@angular/cli >= 21.0.0 < 22.0.0`, and the peer is not optional (finding 12). D9 keeps 21.4.0 until slice 5, but slice 3 installs CLI 22.3.0 and D3 forbids `--force`. angular-eslint 22 needs flat config, which is slice 5, whose prerequisite is slice 3: the order is circular. | Engineer's call. Proposed: split slice 5. The flat-config conversion moves before slice 3, with prerequisite 2: angular-eslint 21 and ESLint 9 read flat config (`UNVERIFIED`; that slice's plan confirms). angular-eslint 22.8.0 joins slice 3's D3 column. ESLint 10 and `@typescript-eslint/parser` 8.74.0 stay in slice 5. | Without a change, slice 3 cannot install. | Slice 2's prompt (it installs 21.4.0) and slice 3 |
| OD19 | §1.1 says "latest stable" and §4 says "'Target' is the exact version to install", but D1's newer-patch rule covers Angular only (finding 16). On 2026-12-05, knip's target 6.49.0 is behind 6.51.1. For non-Angular targets, does a slice take §4's version or the newest that K8 admits? | Engineer's call. Proposed: D1's rule for every package. A slice takes the newest release K8 admits within the §4 target's major and records it at write-back; §4's version is the floor. | Floor: targets stay current without a document revision per slice. Exact: a slice can install a version already behind on its day. | Slice 1 (TypeScript and the D3 libraries) |
| OD20 | The platform `CLAUDE.md` table lists insgt-ops as "Angular 19" (`CLAUDE.md:29`). D20 corrected the sentence only, and the slice 1 prompt puts the platform `CLAUDE.md` out of scope (finding 24). Who keeps the cell current? | Engineer's call. Proposed: each Angular slice's write-back updates the cell in a platform docs commit, as it updates `insgt-ops/CLAUDE.md`'s version line (D20). | Otherwise the cell is wrong from slice 1's deploy until someone notices. | Slice 1's write-back |

Finding 22 (K3's grep cannot see the inline `onload="this.media='all'"` attribute in `dist/index.html`) is proposed for acceptance with no change: the attribute sets a stylesheet's `media` and calls nothing that can throw.

*v6:* in OD17's proposal (c), "the next slice waits" reads "the next slice's deploy waits" (D15 item 1).

### 7.5 Answered on 2026-12-05

Given by the engineer in writing. Each answer accepts the proposal in §7.4, with the additions listed.

| # | Answer | Recorded in |
| :-- | :-- | :-- |
| OD13 | Accepted: `prefer-inject` is `"off"` in slice 1, with a comment, and the plan reports the finding count with the rule on. *Added:* a list of what is deferred past this upgrade, so the config comment is not the only record. It names `ng generate @angular/core:inject` as the follow-up for this rule, and nothing in the plan turns either listed rule back on. | §1.3, D3, K1 |
| OD14 | Accepted: `@fortawesome/fontawesome-svg-core` 7.3.1 moves into slice 1; ng2-charts stays in slice 4. *Added:* slice 1's acceptance shows `npm ls @fortawesome/fontawesome-svg-core` printing a single version, because K2 passes with two. | D8, §6.1 rows 1 and 4 |
| OD15 | Accepted: a temporary `overrides` entry in slice 1, deleted in slice 2. *Added:* it is written as `"@angular/build": { "vitest": "$vitest" }`, or as the literal installed version if the rsync trial shows npm refuses the nested `$` form. The plan shows that no `angular.json` target runs tests through Angular's own test builder. | D21, §5, §6.1 row 2 |
| OD16 | Accepted: slices 1, 2 and 3 rehearse from production's commit. Slice 1's first commit adds `--from <commit>`, proven with `--from a0aee685` before any `ng update`. A `/ngsw/state` parser change is a commit of its own. The ban on changing slice 0's script and specs is lifted for those two commits only. *Added:* build A is made outside the repo directory, and slices 1–3 add a reverse case. *Clarified the same day:* whatever change the reverse case needs is proven on Angular 19, before any `ng update`. | K7, D15 |
| OD17 | (a)–(c) accepted, read with v6's D15. (d) is accepted through slice 2 only. (e) is the engineer's, and open (*v8:* answered 2026-12-07, below). *Added:* the rule for recording a fault as pre-existing; (d) reopened in slice 3's prompt; the notes' list is the only durable record until (e) is reported; and a statement of what fault `135960390` exercised, which the authoring session gave. | D15 item 3, §6.1 row 3, §6.3, codebase notes |
| OD18 | Accepted now, not at slice 2's prompt: the flat-config conversion is slice 2a, between 2 and 3. angular-eslint 22.8.0 joins slice 3. ESLint 10 and the parser stay in slice 5. *Added:* the proof of equivalence is `eslint --print-config` for one `.ts` and one `.html` file, before and after, plus K1's examined-file count and planted violations. | D9, D3, §3.2, §5, §6.1 |
| OD19 | Accepted: a slice takes the newest release K8 admits, and §4's version is the floor. *Added:* the range follows how `package.json` writes the target (caret; tilde for TypeScript), not the target's major. The list is frozen at the plan gate, and the plan reads the release notes in between. *Clarified the same day:* an exact pin is how the version is written, not a freeze on §4's number. NgRx and `angularx-qrcode` take the newest release K8 admits in the same major, written exact, with all six NgRx packages at one version. | D22, D1, §4 |
| OD20 | Accepted: each Angular slice's write-back updates the cell at platform `CLAUDE.md:29`. *Added:* the slice 1 prompt names that cell as the exception to its platform-`CLAUDE.md` exclusion. | D20 |
| Finding 22 | Accepted: the inline `onload="this.media='all'"` attribute stays. *Added:* it is pinned, not accepted as a class: K3 checks it is the only inline event-handler attribute, and any other is a STOP. | K3 |

Also decided on 2026-12-05:
- The slice 1 prompt is brought in line with v6's D15: the production check (item 2), the watch items to exercise on purpose (item 4), and a one-working-day soak.
- The engineer found why the lock was pruned: container setup's `npm install --legacy-peer-deps`. `7a7928d` fixes it, and npm does not prune this lock on its own (§6.2, K2, codebase notes).
- The handoff command block gains `npm ci` and a clean-tree check (D19).

---

*v8 — OD17 (e), answered at slice 1's plan gate, 2026-12-07,* verbatim: "Checked 2026-12-07: the Honeybadger account is on the Team plan, 50,000 errors a month across all projects; 180 reported in the past month, 0% of December's quota used. Retention is not shown on the subscription page; Team is listed at 90 days." A fault from the window's first day may leave Honeybadger in early March 2027, so the codebase notes' list stays the durable record of the baseline.

## 8. Sources and their limits

- **Registry:** `npm view` for all 74 direct dependencies plus candidates, 2026-12-01 19:01 UTC. `npm outdated --long` and `ng update` output were captured the same hour.
- **Read in full** (for v1, 2026-12-01, the only version before v5 that read pages, apart from v2's two excerpts): angular.dev/reference/versions, angular.dev/reference/releases, angular.dev/tools/cli/build-system-migration, angular.dev/reference/migrations/control-flow, the NgRx v20/v21/v22 migration guides, angular-fontawesome's CHANGELOG, eslint.org's v10 migration guide and version-support page, the angular-calendar CHANGELOG, tailwindcss.com/docs/upgrade-guide, vitest.dev/guide/migration.
- **Read only as a paraphrase or in part:** Angular's update-guide data for v20–v22 (§3.4), the TypeScript 6.0 and 7.0 announcements, the Cypress 16.0.0 changelog entry, the Uppy migration guide's 6.x section, angular-eslint's CHANGELOG (headings and entry titles).
- **Not read — `UNVERIFIED`, pinned by the slice that needs them:** ng-select's changelog for majors 15–24 (slice 1, 2, 3); jsdom 28–31 (slice 6); ng2-charts 7–11 and zone.js 0.16 (slice 4); ng2-file-upload 9–12 and angularx-qrcode 20–22 beyond their peer bumps (slices 1–3); uuid 9–14 and Uppy 5.0 (slice 9); dotenv 17–18 (slice 6); whether `@angular-eslint/builder` 22 needs anything beyond a flat config file (slice 5).
- **Not run:** any install, any `ng update` other than the listing, any migration. Every statement about what a schematic will do is from documentation.
- **v2 (2026-12-01):** revised from the engineer's answers on a copy of v1. No file of either repo was read and no command was run for it; the August assessment was not re-read. The two security sources (§1.1, K8) were read as search-result excerpts only.
- **v3 (2026-12-01):** the same basis as v2: the engineer's answers to OD10–OD12, no repo access, no command run. The `--before` behaviour K8 names is from memory of npm's documentation, not from a run.
- **v4 (2026-12-02):** slice 0's runs in insgt-ops, recorded in `docs/plans/dependency-upgrade-slice-0.md`, its review record and `dependency-upgrade-codebase-notes.md`. K8's `--before` refusal was run: `npm install <pkg>@<version> --before=<date>` exits 1 with `ETARGET` for a too-young version.
- **v5 (2026-12-05):** two sources. First, the Phase 4 pass: a fresh read-only session against v4, insgt-ops at `a0aee685`, and `npm view` on 2026-12-05 (`reviews/2026-12-05-dependency-upgrade-design-phase-4.md`). Second, the author's triage of its findings the same day: `npm view`; `npm pack @angular-eslint/eslint-plugin@20.7.0`, read and not run; greps at `a0aee685`; and two `npm install --package-lock-only --ignore-scripts` trials on minimal manifests in the scratchpad, not the repo's tree (the vitest peer, OD15). The soak facts are the engineer's answers of 2026-12-05. No page was read. `@fortawesome/sharp-*` packages return E404 from the public registry, so the v1 line "`npm view` for all 74 direct dependencies" did not hold for the Pro icon packs.
- **v6 (2026-12-05):** D15 rewritten from the engineer's request of 2026-12-02 and his adoption of it on 2026-12-05, on a copy of v5: no repo access, no command run, no page read. It restores a draft written on 2026-12-02 on a copy of v3, which never reached the repo. Two statements in D15 item 5 are not from a run and are labelled there: that `ngsw.json` carries a build `timestamp` (a search-result excerpt of an Angular issue thread, 2026-12-05), and that a JSON import may bundle the whole of `package.json` (from memory, `UNVERIFIED`).
- **v7 (2026-12-05):** the engineer's written answers to OD13–OD20 and finding 22, a second message clarifying OD16 and OD19, and the engineer's test of the lock prune (an rsync copy of `a0aee685`, Node 22.23.5, npm 10.9.9). Checked the same day in the repos:
  - Platform `7a7928d`'s diff to `.devcontainer/setup.sh` (`:42`, `:50`), and `devcontainer.json:6`.
  - `insgt-ops/CLAUDE.md` Trap 8.
  - insgt-ops at `a0aee685`: `package.json`'s specifiers and `overrides`; `angular.json`'s builders; `scripts/deploy.sh:53–54`; and the error path of fault `135960390` (`error-reporter.ts`, `src/polyfills.ts`, check 3 in the slice 0 plan).
  - Platform `CLAUDE.md:29`.
  - `npm view` for the 20.x releases of `@ngrx/store` and `angularx-qrcode`.
  - K3's handler grep, tried on the `dist/` left in the container by a 2026-12-02 build to test the command. Slice 1 runs it on its own build.

  No install and no build was run, and no page was read.

---

## 9. Change log

| Version | Date | Change |
| :-- | :-- | :-- |
| 1 | 2026-12-01 | First version. Baseline at `9e98c73e`; targets from the registry as of this date; nine slices; OD1–OD9 open. |
| 2 | 2026-12-01 | OD1–OD9 answered (§7.1). Slice 0 added in front (D16, §6.3), and the lockfile repair moved into it from slice 1. Control-flow migration added as slice 10 (D18); non-goal 1 withdrawn. Builder package move made unconditional in slice 3 (D17). Host Node recorded (D19). Instruction changes brought forward (D20). K1's lint wording corrected; K6 narrowed; K7 added; K8 proposed. OD10–OD12 opened. |
| 3 | 2026-12-01 | OD10–OD12 answered (§7.1): Honeybadger is the tracker (D16); the builder package move goes to slice 2 (D17, §6.1 rows 2 and 3); K8 adopted with the engineer's override. Slice 0 prompt written. No decision open. |
| 4 | 2026-12-02 | Slice 0 implemented and reviewed. §2.1's lock diagnosis completed (`npm ci` refused the lock; 38 entries missing). §2.4 item 5 resolved. K1 floors and K3's size recorded; K3 gains the no-inline-script check. K7 rewritten: no refresh dialog exists, the rehearsal is `scripts/rehearse-update.mjs` with a reload case and an open-tab case. D16 records the package, the import path, `factory()` and the two listeners. §6.3 records what a notice carries after review. |
| 5 | 2026-12-05 | Slice 0 deployed (2026-12-02) and its soak confirmed (§6.3). Phase 4 pass run on v4: 25 findings. Fixed here: §1.1 (LTS dates); §2 intro (evidence directory gone); §2.2 (2.69 MB); §2.3 (three tsconfigs, `?.` count); §2.4 item 5 (line); §3.2 (Material's range, angular-eslint 21's CLI peer); §3.4 (`provideBrowserGlobalErrorListeners` row, `moduleResolution` ownership, `rootDir` inference); D1 (exact versions in `ng update`); D3 notes; D5 (no advisory IDs); D9; D10 and D13 (counts); D11 (Tailwind 4 integration `UNVERIFIED`); §5 (eslint 9.39.3); K1 (examined files, planted violations); K3 (unhashed-file check); K5 (three sources); K7; K8 (`ng update` test owned by slice 1, the Font Awesome registry); §6.1 rows 1 and 9; §6.3. Opened OD13–OD20 (§7.4). Finding 22 proposed for acceptance. Slice 1 prompt revised to v5. |
| 6 | 2026-12-05 | D15 rewritten at the engineer's request: the soak gates the next deploy, not the next slice's work; one working day of staff use instead of two; a production check within an hour of each deploy; rarely used watch items exercised on purpose; a slice whose build output is unchanged is not deployed and not soaked; slice 0's baseline window runs until slice 1 deploys, at least two working days (met 2026-12-05). Two corrections to the 2026-12-02 draft of this rule: no refresh dialog exists (D15 item 2; also D16 part 4 and §2.4 item 5), and the unchanged-output test no longer asks for a file-for-file identical `dist/`, which the compiled-in app version and `ngsw.json`'s timestamp rule out (D15 item 5). D16, K6, §6.1, §6.3, §7 and §7.4 aligned. OD13–OD20 are not folded in. The slice 1 prompt predates this D15. |
| 7 | 2026-12-05 | OD13–OD20 answered and finding 22 accepted (§7.5); the document is a contract, with OD17 (e) open to the engineer. New: §1.3 (rules deferred past the upgrade), slice 2a (flat config, between 2 and 3), D21 (the temporary vitest override, with Trap 8's warning about the `$` form), D22 (§4's versions are floors; an exact pin takes the newest in its major, written exact). K2 drops the claim that npm prunes this lock on its own: the 2026-12-03 prune was container setup, fixed by `7a7928d`. Changed: D3 (angular-eslint 22.8.0 into slice 3) and its notes; D8 (the Font Awesome core into slice 1); D9 (the lint stack split across 2a, 3 and 5); D15 items 1, 3 and 5 (OD17's rule; 2a named with 5 and 6); D19 (`npm ci` and a clean tree before deploy); D20 (the platform `CLAUDE.md` cell); §3.2, §4, D1, §5; K1 (the count with `prefer-inject` on); K3 (the one inline handler); K7 (`--from`, the reverse case, proven on Angular 19); §6.1 rows 1–5 and the note under it; §6.2 (the prune explained); §6.3 (what fault `135960390` exercised). Slice 1 prompt revised to v7. |
| 8 | 2026-12-07 | Slice 1 implemented and reviewed (not merged). Its gate answers folded in: D3 (`ng update`'s own forced install allowed for the one command of each Angular hop, proven three ways; everything on one command line; `@angular/google-maps`'s package group); §1.3 (`provideBrowserGlobalErrorListeners()` and Font Awesome 7's fixed width deferred); K1 (945 `.ts`, not 941); K2 (`npm ls --all`); K3 (running the unhashed-file `find` with GNU find); K7 (slice 1's results, and two review findings for slice 2's plan); §6.2 (what slice 1 found, the versions taken, angular-fontawesome 3's rethrow); OD17 (e) answered (§7, §7.5). |
