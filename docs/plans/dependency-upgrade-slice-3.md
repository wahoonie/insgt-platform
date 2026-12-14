# Dependency upgrade — slice 3: Angular 22

**Prompt:** `docs/plans/dependency-upgrade-slice-3-prompt.md` (platform `23307d1`). **Contract:** `docs/architecture/dependency-upgrade.md` v12 and its codebase notes.
**Repos:** insgt-ops `chore/dependency-upgrade-slice-3`, base `4525d342` (empty status at the cut). Platform `docs/dependency-upgrade-slice-3`, base `435f51c6` (empty status at the cut).
**Gates:** after plan, after verification. **Slice character:** visible or computed values. No plan review: the gate table gives this row none.
**Status:** approved at the plan gate on 2026-12-09, with the engineer's answers and six conditions, all folded in (*Answers at the plan gate*). Q1 (a): the calendar moves first, in slice 2b on Angular 21. Slice 3 is re-cut from 2b's HEAD once 2b passes its verification gate. Q12 and Q13 were answered after the gate (2026-12-09): the host has Node 22.23.5, and U3 is dropped. Changed after the verification gate (2026-12-12 to 2026-12-14), on the engineer's decisions: U4's check, A3's and A5's file counts, A5's acceptance wording, A7's pass condition, A10's added check, three commits and a post-deploy check (*Plan change after the verification gate*). Changed again on 2026-12-14 after review round 1, on the engineer's decision: four hand-written wrappers on the account-merge page, B3 and commit 9 (*Plan change after review round 1*).

Evidence: `/tmp/slice-dependency-upgrade-slice-3/evidence/` (Phase 0) and the session scratchpad `/tmp/claude-1000/s/239817559545/scratchpad/` (`trial-NN-*.txt`, the trial copy `trial/`, `k8-dated-list.tsv`, the `npm pack` extracts in `packs/`, and `exp/` for the conditions' runs). The trial copy is an rsync of insgt-ops at `4525d342`, committed there as `a4e85bd`. Cutoff `2026-12-02T10:00:00Z`.

## Scope and out of scope

As the prompt states them, Scope 1–6 and Out of scope 1–7. One collision: Out of scope 1 keeps `angular-calendar` for slice 4, and Angular 22 cannot run the version installed (F5, Q1).

## Phase 0 — survey

### Prerequisites — checked

- **P1.** insgt-ops `main` is `4525d342`, the merge of slice 2a's `27e859e7` into `f80db282`. Production is on `f80db282` (9.72.1). Slice 2's soak is still open. It gates this slice's merge and deploy, not its start (D15 item 1).
- **P2.** The tree was clean.
  - `npm ci` exit 0, lock `8ddc8894109b…`.
  - A non-forced reinstall left the lock identical.
  - `npm ls --all` exit 0 (`evidence/00`, `06`, `07`).
- **P3. Baselines, reproduced:**
  - Lint: exit 0, 0 findings over 945 `.ts` and 242 `.html`.
  - Unit: 654 tests in 44 files.
  - `CI=true npm run build:prod`: exit 0, 2.77 MB, 10 warnings.
  - K3: 4 control files, no `dist/browser`, 0 inline scripts, one `onload`, 4 control plus 5 unhashed files (`evidence/01`–`05`).
  - Cypress:
    - Run 1: 492 of 500. The floorplan race failed at `:134`, and two specs timed out loading the page in `signIn`'s `beforeEach`. Those two specs then passed alone, 7 of 7 (`evidence/09`, `10`).
    - Run 2: 499 of 500, the race at `:147` only (`evidence/11`).
    - The 8-run reading: 3 of 8 pass, and every failure carries the clipped text, so this is the race under K1 v10 (`evidence/race-base`).
    - Run 1's timeouts are reported, not explained: the API log shows a gap at 13:45, and `memory.events` shows `oom_kill 0`.
- **P4.** The host's `node -v`, in its insgt-ops folder, prints `v22.23.5` (the engineer, 2026-12-09, Q12). That meets 22.22.3 or later (§3.1, D19). The handoff's command block checks it again.

### Fresh facts the plan rests on

- **F1 — The command.** It ran on the trial with `--create-commits` and exited 0 (*The `ng update` command* below; `trial-01`).
  - TypeScript moved through the CLI itself: "Updating package.json with dependency typescript to version 6.0.3", written `~6.0.3`.
  - `@angular/google-maps` joined.
  - angular-eslint 22.8.0 resolved.
  - Unchanged: `@typescript-eslint/parser` 8.68.0, ESLint 9.39.3, Vitest 4.1.10, zone.js 0.15.1, `angular-calendar` 0.31.1, `ng2-charts` 6.0.1.
  - `package.json` changed only in versions: the 13 `@angular/*` runtime packages and `compiler-cli`/`language-service` to `^22.3.2`, CLI and build to `^22.3.0`, six `@ngrx/*` to `22.0.1` exact, ng-select `^24.2.3`, angular-fontawesome `^5.1.0`, ng2-file-upload `^12.0.0`, angularx-qrcode `22.0.1` exact, five `@angular-eslint/*` to `^22.8.0`, TypeScript `~6.0.3`. Ranges are as written before (D22).
- **F2 — K2.** After the forced install, `npm ls --all` exits 1: `@oxc-parser/binding-linux-arm64-musl@0.143.0` is invalid. A non-forced `npm install --before=<cutoff>` repairs `node_modules`, and the lock stays byte-identical. Its sha256 is `ec37ad4a02f40893ba2a6c723560d7bd01fdd23e0a932e13d9731157e2ae1cf3` in both cases. `npm ls --all` then exits 0 (`trial-02` to `04`). This is slice 1's pattern: a non-forced reinstall before `npm ls`.
- **F3 — The migrations** (`trial-01`).
  - Ran with edits:
    - `change-detection-eager`: 201 files, +406/−202. The import list is extended in place, plus one `changeDetection: ChangeDetectionStrategy.Eager,` line per component. 0 spec files touched; no spec declares a component.
    - `http-xhr-backend`: `withXhr()` and its import in `app.module.ts`.
    - `safe-optional-chaining`: 19 `.html` files, 53 lines changed.
    - `strict-safe-navigation-narrow`: writes `extendedDiagnostics.checks` `nullishCoalescingNotNullable` and `optionalChainNotNullable` as `"suppress"` into `src/tsconfig.app.json`.
    - `strict-templates-default`: `"strictTemplates": false` in the same file.
  - Ran with no changes: CDK, google-maps and Material v22; `canMatch` third argument; incremental hydration; duplicate outputs; the CLI's three (`istanbul-lib-instrument`, `trustProxyHeaders`, workspace config).
  - Optional, not run: `migrate-karma-to-vitest`, `use-application-builder`, `use-library-builder`.
- **F4 — TypeScript 6's defaults on the trial.** The release notes were read at typescriptlang.org's 6.0 page on 2026-12-09.
  - As `ng update` leaves it, the build has 2041 errors. All come from `strict` now defaulting to true: TS2564 790, TS2322 374, TS2531 313, TS18048 167, TS7006 113, TS2345 111, and others. On top of those: TS5101 ("Option 'baseUrl' is deprecated… Specify compilerOption '"ignoreDeprecations": "6.0"'") and TS2305 (F5) (`trial-05`).
  - **`baseUrl` is the only option `ignoreDeprecations: "6.0"` silences here.** `trial-05` holds one TS5101 line and no TS5107 line. With `ignoreDeprecations` removed from the proposed set, `tsc -p` on each of the three tsconfigs prints exactly one deprecation: TS5101 for `baseUrl`, and no TS5107 (`exp/e1-tsc-*.txt`). None of the three sets `moduleResolution: node10`, `downlevelIteration`, `target: ES5`, `outFile` or another option TypeScript 6 deprecates. So §1.3 needs `baseUrl` alone.
  - With `strict: false` and `ignoreDeprecations: "6.0"`, two errors remain: NG4003 ("'extendedDiagnostics' is configured, however 'strictTemplates' is disabled") and TS2305 (`trial-06`).
  - `rootDir` now defaults to the tsconfig's own directory. `tsc -p cypress/tsconfig.json` then gives 59 TS6059 errors (`trial-17`). On the base, TS 5.9 exits 0 (`base-tsc-cypress.txt`).
  - Removing `baseUrl` breaks Cypress's webpack preprocessor: "Can't resolve '@app/shared/models/account.model'" (`trial-26`). With `baseUrl` kept, the same spec passes 4 of 4 (`trial-23`). The app's own `tsc` passes either way (`trial-15`).
  - TS 5.9 rejects `ignoreDeprecations: "6.0"` with TS5103. It accepts `strict: false`, `noUncheckedSideEffectImports: false`, and `rootDir: ".."` for Cypress, each exiting 0 on the base tree (`base-tsc-*.txt`).
  - No `@typescript/lib-*` package is installed, so `libReplacement` acts on nothing.
  - The §3.4 inference does not hold. Both `package.json` imports (`src/app/app.component.ts:14`, `src/app/core/errors/error-reporter.ts:6`) compile: `tsc -p src/tsconfig.app.json` exits 0 (`trial-14`, `trial-19`).
- **F5 — `angular-calendar` 0.31.1 cannot run on Angular 22.**
  - `CalendarTooltipDirective`'s factory injects `i0.ComponentFactoryResolver` (`node_modules/angular-calendar/fesm2020/angular-calendar.mjs:645`), and core 22.3.2 exports no such symbol.
  - The trial's bundle compiles that factory as `new(e||t)(I(se),I(bn),I(Ce),I(void 0),I(ct),I(Ge))` (`dist/chunk-LQENWNHR.js`).
  - Core 22.3.2's token lookup calls `Object.hasOwn(token, NG_ELEMENT_ID)` (`@angular/core/fesm2022/_debug_node-chunk.mjs:770–775`), which throws on `undefined`. So every element carrying `[mwlCalendarTooltip]` fails to create. The scheduler calendar binds it on each event (`src/app/scheduler/calendar/scheduler-calendar.component.html:210`). *Inferred from source and the bundle, not run in a browser.*
  - The build passes only with `skipLibCheck`; without it the calendar's `.d.ts` gives TS2305.
  - The schedules dashboard escapes the bug: its week view passes its own `[eventTemplate]` (`schedule-dashboard.page.html:61`). `schedule-dashboard.cy.ts` passes 3 of 3 on the trial's build (`trial-24`).
  - 0.32.2 has no `ComponentFactoryResolver`. It peers core `>=20.2.0`; `angular-draggable-droppable` 9.0.1 and `angular-resizable-element` 8.0.3 peer `>=20.0.0` (`packs/x-calendar`; §3.2's rows). So D7 can land on Angular 21.
  - A scan of the trial's `node_modules` for the other symbols removed in 22 found no other user.
  - The design missed this:
    - §3.2 (`dependency-upgrade.md:149`) says 0.31.1 "still fits" 22, judging by its peer range only.
    - §2's "Not used" row (`:108`) grepped `src/**/*.ts` only.
- **F6 — K3 fails as written. Angular 22's build changes two things.**
  - **Chunk names.**
    - `@angular/build` 22.3.0 runs a Rolldown chunk-optimizing pass by default whenever there are 3 or more lazy chunks. The only switch is the `NG_BUILD_OPTIMIZE_CHUNKS` environment variable (`src/utils/environment-options.js:153–176`, `src/builders/application/execute-build.js:198–209`). 21.2.31 made it opt-in (`environment-options.js:130–132`), and the 22.3.0 application schema has no option for it.
    - Its `[hash]` is mixed-case base64url (`chunk-optimizer.js:243`), so 112 of 117 chunks miss `[A-Z0-9]{8}`, e.g. `chunk--YZUQxOq.js`. K3's `find` then lists 120 files (`DEPLOY.md:75`).
    - The same pattern fails in `DEPLOY.md:152`'s chunk grep, and in the Honeybadger fingerprint's `HASHED_BUILD_FILE` (`src/app/core/errors/honeybadger-report.ts:26`). Faults naming a chunk would then regroup on every deploy.
    - `deploy.sh` still classifies correctly: everything outside `CONTROL`/`UNHASHED` is immutable (`scripts/deploy.sh:60–63`, `:83–85`).
    - With `NG_BUILD_OPTIMIZE_CHUNKS=false`, the names are esbuild's again, 168 chunks as on the base. The initial bundle is 2.82 MB, 605.98 kB transfer. With the pass on, it is 2.84 MB and 570.59 kB (`trial-12`, `trial-08`).
    - Only the exact strings `false` and `0` turn the pass off (`@angular/build` 22.3.0, `src/utils/environment-options.js:163–176`). Unset gives the threshold 3. `true` and `1` force it on. Any other value, `FALSE`, `no` and the empty string included, falls through `parseInt` to the threshold 3 and leaves it on.
  - **The critical-CSS swap.**
    - Beasties is now configured with `preload: 'media-script'`; 21.2.31 used `'media'` (`src/utils/index-file/inline-critical-css.js:72` against 21's `:89`).
    - `dist/index.html` therefore drops `onload="this.media='all'"`. In its place is one inline script, `document.querySelectorAll('link[data-beasties-media]').forEach(function(l){l.media=l.getAttribute('data-beasties-media');l.removeAttribute('data-beasties-media')})`, at `:74`, after the `main` tag.
    - It runs while the page is parsed, before `main.js` installs Honeybadger. There is no CSP (`docs/plans/dependency-upgrade-slice-0.md:67`).
    - No option restores `'media'`. `optimization.styles.inlineCritical: false` removes both the attribute and the script.
  - **`prerendered-routes.json`** is no longer emitted, so K3's `find` lists 4 control files and 4 unhashed ones. `deploy.sh:98` skips a missing `UNHASHED` file.
  - Unchanged: the four control files at the root, no `dist/browser`, a flat `outputPath`.
- **F7 — OD5's count.** With strict templates on: 98 errors in 50 files, counted by each error's first location. TS2339 54, TS2551 13, NG8002 11, TS2322 6, TS2345 5, TS2739 4, TS2554 3, TS2367 1, NG8007 1. The largest files are `notification-form.component.html` with 12 and `scheduler-calendar.component.html` with 9 (`trial-07`). Several NG8002 entries are known dead bindings: `[spin]` (codebase notes `:254`), and `printSectionId`, `useExistingCss`, `printDelay` on a `button`.
  - **With and without the `extendedDiagnostics` block.** Trial 7's `src/tsconfig.app.json` was not saved, so the record does not show whether the block was in place. Both runs were therefore repeated on the final TypeScript set (Q5): with the block, 98 errors in 50 files; without it, 98 in 50, with the same breakdown (`exp/e4a-…`, `exp/e4b-…`, counted by `count-template-errors.mjs`, which reproduces trial 7's numbers). The block silences two extended diagnostics, which are warnings. Neither run printed an NG warning while the errors stood, so the warning count without the block is not known until the follow-up fixes the errors.
- **F8 — Lint.**
  - angular-eslint 22.8.0's `dist/configs/ts-recommended.js` is the 12 rules copied from 21.4.0, plus `prefer-on-push-component-change-detection: 'error'`. `template-recommended.js` is the copied 4, unchanged (`packs/x-angular-eslint-22.8.0`).
  - The lists live in the `angular-eslint` package, which is not a dependency. `@angular-eslint/eslint-plugin` 22.8.0 ships no `dist/configs/`.
  - With the copied lists, lint on the trial: exit 0, 0 findings, 945 / 242 (`trial-09`, `trial-20`).
  - With `prefer-on-push` on: 201 findings in 201 files, exactly the Eager components (`trial-11`).
- **F9 — Unit:** 654 pass on the trial (`trial-10`, `trial-22`).
- **F10 — The dev server's port.** `@angular/build` 22.3.0 lets `process.env.PORT` override even an explicit `--port` (`src/builders/dev-server/options.js:75–83`). foreman sets `PORT=5400` for ops (read from `/proc/<pid>/environ`). So `Procfile.dev:19` (`ng serve --host 0.0.0.0 --port 4300`) would serve on 5400, and Cypress (`baseUrl` 4300) would fail.
- **F11 — The router.**
  - 22.3.2's default is `'always'` (`DEFAULT_PARAMS_INHERITANCE_STRATEGY`); 21's is `'emptyOnly'`.
  - `getInherited` (`@angular/router/fesm2022/_router-chunk.mjs:1251`) already inherits under `'emptyOnly'` when the path is empty or the parent has no `component`/`loadComponent`.
  - Every `children` array in `src` sits under a componentless parent: `matterports.routes.ts:35`, `photo-scene-types.routes.ts:14`, `users.routes.ts:21`, `marketing-sources.routes.ts:24`, `reset-password.module.ts:13`. Lazy `loadChildren` parents have no component. The three `loadComponent` routes (`account-routing.module.ts:18`, `cities.routes.ts:16`, `order-type-routing.module.ts:19`) have no children. Top-level routes sit under the root, whose params and data are empty.
  - So the two strategies give the same params and data on every route here.
  - The only reader of route `data` is `AuthGuardService` (`auth-guard.service.ts:45,64`), and nothing reads `.parent` (grep).
- **F12 — HTTP.**
  - The migration's `withXhr()` keeps 21's transport.
  - ng2-file-upload 12 uses its own `XMLHttpRequest` (3 uses in its `fesm2022`).
  - Uppy: `src` imports `@uppy/core` and `@uppy/file-input`. The installed `@uppy/aws-s3` uses `XMLHttpRequest`, and `@uppy/utils/lib/fetcher.js` uses it too. Neither goes through `HttpClient`.
- **F13 — Safe navigation.** Inside `$safeNavigationMigration(...)` the compiler keeps 21's `null` result. Outside it, `a?.b` compiles to native optional chaining, which gives `undefined` (`@angular/compiler/fesm2022/compiler.mjs:9850–9860`). Type-checking treats the wrapper as transparent (`:27725`). compiler-cli 22 also has a global switch, `angularCompilerOptions.legacyOptionalChaining`, default `false` (`compiler-cli/src/ngtsc/core/api/src/public_options.d.ts:349`, `compiler.mjs:5400`). It was not found on angular.dev.
- **F14 — The service worker.** `ngsw-worker.js` at 22.3.2 differs from 21.2.26 only in a `pushsubscriptionchange` comment and `Object.hasOwn`. `/ngsw/state`'s text and the client mapping are unchanged, so the K7 script needs no change.
- **F15 — K4.** With `overrides` removed: ERESOLVE. `vitest@4.1.10` peers `@types/node ^20.0.0 || ^22.0.0 || >=24.0.0`, against the root's `@types/node@12.20.55` (`trial-13`). The entry stays. `@angular/build` 22.3.0 peers `vitest ^4.0.8 || ^5.0.0` and `typescript >=6.0 <6.1`, so Trap 8's text needs that range.
- **F16 — K8.** 288 lock entries were added or changed. All were published before the cutoff. The newest is `@angular/material@22.3.2`, 2026-12-02T09:53:45Z. One entry, `@fortawesome/angular-fontawesome@5.1.0` (2026-07-02), resolves from `npm.fontawesome.com`, dated by `npm view` from the trial directory (`k8-dated-list.tsv`).
- **F17 — Support status.** `npm view @angular/core dist-tags` on 2026-12-09:
  - `latest` 22.3.2;
  - `next` 22.4.0-next.0;
  - `v21-lts` 21.2.27;
  - no `v22-lts`.

  So 22 is the active major and 21 is in LTS.
- **F18 — The libraries, against this repo's call sites:**
  - **angular-fontawesome 5.1.0:**
    - The missing-icon path is unchanged from 4.0.0: `renderedIconHTML` is a `computed` (`:315`), with `faWarnIfIconSpecMissing` (`:93`) and `findIconDefinition` (`:344`).
    - New: a `CSP_NONCE` on the injected CSS, and `!= null` for `size`/`pull`.
    - There is still no `spin` input.
  - **ng-select 24.2.3:** every binding on the one `ng-select` (`tag-photo-dialog.html:65–77`: `items`, `addTag`, `multiple`, `bindLabel`, `loading`, `clearable`, `disabled`, `fixedPlaceholder`, `hideSelected`, `typeahead`, `(change)`) is still an input or output. Strict templates flag none (F7).
    - The panel now renders in a CDK overlay, so `OVERLAY_DEFAULT_CONFIG` (`app.module.ts:74`) applies to it.
    - `typeahead` emits only for a valid term (`fesm2022`, `filter()`). The tag pipeline already filters empty terms (`tag-photo-dialog.ts:184–212`).
  - **ng2-file-upload 12:** `onFileDrop`/`onFileSelected` are now typed `FileList` (0 uses), and the components are standalone. Only `ng2FileSelect`/`FileUploadModule` are used.
  - **angularx-qrcode 22:** no breaking notes.
  - **NgRx 22:** callback `tapResponse` removed (0 uses); `selectId` inferred.
  - **Forms 22:** `MinValidator` still parses strings (`toFloat`, `forms.mjs:1595`). The one `min="1"` (`order-photos.html:168`) sits on an input with no form directive, so no validator applies.
  - **Material 22:** still forwards `./core/m2` as `m2-*`. `migration-v22` made no change.
- **F19 — The proposed TypeScript set on the trial.** The set as proposed at the gate: `strict: false`, `ignoreDeprecations: "6.0"`, `types: ["*"]`, `noUncheckedSideEffectImports: false`; Cypress `rootDir: ".."`; `strictTemplates: false` without the `extendedDiagnostics` block; `NG_BUILD_OPTIMIZE_CHUNKS=false`. Results, with `skipLibCheck` still set for F5 only:
  - `tsc` on the app and on Cypress, both exit 0;
  - lint exit 0, 0 findings, 945 / 242;
  - build exit 0, 2.82 MB, 10 warnings;
  - unit 654 (`trial-18` to `22`).

  **The final set (Q5)** leaves `noUncheckedSideEffectImports` unset, so TypeScript 6's `true` applies. On it: `tsc` on the app and on Cypress exit 0, and the build exits 0 at 2.82 MB with the same 10 warnings (`exp/e2-*`). Those runs still had `types: ["*"]` at the root, which reaches only ESLint's program: the app sets `types: []` and Cypress `["cypress"]`. With Q13 the final set is U2's tree, without `types` and without the option, and lint there gives 0 findings (F20).
- **F20 — What U3 changes (`types: ["*"]`).**
  - Lint on U2's tree, without `types` and without `noUncheckedSideEffectImports`: exit 0, 0 findings, 945 `.ts` / 242 `.html` (`exp/e3-lint.*`). So U3 does not fold into U2.
  - What U3 changes is the program ESLint builds from `tsconfig.json` (`eslint.config.js:55`). `tsc -p tsconfig.json --listFilesOnly` lists 2186 files without it and 2261 with it. The 75 extra files are the declarations of 14 transitive `@types` packages: `aws-lambda` (62 files), `body-parser`, `connect`, `esrecurse`, `estree`, `gensync`, `http-errors`, `jsesc`, `json-schema`, `qs`, `range-parser`, `retry`, `send`, `tmp` (`exp/u3-files-*.txt`). Neither `src` nor `cypress` imports any of them (a `git grep` printed nothing).
  - That program has the same 6 errors with and without it, all in spec files: `account.reducers.spec.ts:497,499`, `account-list-url.spec.ts:314`, `user-directory.reducer.spec.ts:66` and `daily-tasks-video.spec.ts:11,42`. TypeScript 5.9 reports the same six on the base (`exp/base-tsc-root.txt`), beside 34 errors in `node_modules` declarations that the trial's `skipLibCheck` hides. No script type-checks that program, and Vitest does not type-check. They are recorded, not fixed (Out of scope 4).
  - So U3 changes no finding and no error. **Q13, answered:** U3 and its commit are dropped, and TypeScript 6's default `[]` stands. The six spec errors join the codebase notes' *Found, not fixed* list at write-back, because nothing type-checks specs and no gate sees them.

### What the survey changes

- **The calendar (F5)** contradicts §3.2 and D7's slice. **Q1.**
- **K3 (F6)** cannot be met as A4 words it. **Q2.**
- **The dev server (F10)** needs the untracked `Procfile.dev` changed. **Q3.**
- **No commit with TypeScript 6 and `baseUrl` builds** without `ignoreDeprecations: "6.0"`, and with `strictTemplates: false` the narrow migration's block raises NG4003. The update commit therefore needs two hand edits, against Trap 1. **Q4.**

## Phase 1 — plan

The plan is written for the recommended answers. Where an answer changes it, the question says how.

### Gaps pinned

**Gap 1 — the frozen list (D22).** Proposed for freezing at this gate, with cutoff `2026-12-02T10:00:00Z`:

| Package(s) | Version | Written as | Published |
| :-- | :-- | :-- | :-- |
| the 11 framework packages (nine runtime `@angular/*`, `compiler-cli`, `language-service`) | 22.3.2 | `^22.3.2` | 2026-12-01T22:08Z (no 22.3.1 exists) |
| `@angular/cli`, `@angular/build` | 22.3.0 | `^22.3.0` | 2026-11-19T00:40Z / 00:41Z |
| `@angular/{material,cdk,material-moment-adapter,google-maps}` | 22.3.2 | `^22.3.2` | 2026-12-02T09:53Z / 09:51Z / 09:51Z / 09:50Z |
| six `@ngrx/*` | 22.0.1 | `22.0.1` exact | 2026-09-10 |
| `@ng-select/ng-select` | 24.2.3 | `^24.2.3` | 2026-12-01T20:43Z |
| `@fortawesome/angular-fontawesome` | 5.1.0 | `^5.1.0` | 2026-07-02 |
| `ng2-file-upload` | 12.0.0 | `^12.0.0` | 2026-10-07 |
| `angularx-qrcode` | 22.0.1 | `22.0.1` exact | 2026-07-24 |
| five `@angular-eslint/*` | 22.8.0 | `^22.8.0` | 2026-11-18 |
| `typescript` | 6.0.3 | `~6.0.3` | 2026-04-16 |
| unchanged | parser 8.68.0, ESLint 9.39.3, Vitest 4.1.10, zone.js 0.15.1, `@types/node` 12.20.55 | — | — |

Every entry was seven days old by 2026-12-09T09:54Z (K8). The release notes against this repo are in F18. **Q11, answered:** frozen at this cutoff. At the re-cut, `npm view <pkg> time` runs again over every package in the table. The cutoff stays unless a security release of one of them has been published since. If one has, the session stops and asks before any install.

**Gap 2 — the command line.** As trial 1 ran it (*The `ng update` command* below). TypeScript is not on the line, because the CLI moves it (F1). google-maps joins, and angular-eslint resolves.

**Gap 3 — TypeScript 6's defaults.** Each changed default, against the three tsconfigs:

| Default | 5.9 → 6.0 | This repo | Pinned |
| :-- | :-- | :-- | :-- |
| `strict` | false → true | unset; 2041 errors (F4) | `"strict": false` in `tsconfig.json`, before the update |
| `noUncheckedSideEffectImports` | false → true | unset; no errors either way (F19) | not set: TypeScript 6's `true` is taken (Q5's answer). It gives no error in the app, Cypress or the build, so by Gap 8's reasoning the default stands |
| `rootDir` | inferred → the tsconfig's directory | Cypress: 59 TS6059; app: none (F4) | `"rootDir": ".."` in `cypress/tsconfig.json`, before the update; a no-op on 5.9, which infers the same root |
| `types` | every `@types` → `[]` | the app sets `[]` and Cypress `["cypress"]`; the root is read by ESLint's typed program (`eslint.config.js:55`) | not set: TypeScript 6's `[]` is taken (Q13's answer). Restoring 5.9's program with `["*"]` changes no lint finding and no type error (F20) |
| `baseUrl` | deprecated (TS5101) | `"./"`; Cypress's preprocessor needs it (F4) | kept, with `"ignoreDeprecations": "6.0"` in `tsconfig.json`. 5.9 rejects the value, so it lands in the update commit. It is the only option the setting silences (F4) |
| `libReplacement` | true → false | no `@typescript/lib-*` installed | not set: it has nothing to act on |
| `module`, `target`, `esModuleInterop` | new defaults; interop can no longer be false | set explicitly (`es2020`, `ES2022`, `true`) | nothing |

`skipLibCheck` is never set: it was needed only for F5. Every edit is made by hand in the file, keeping its comments, never rewritten through a JSON round trip. Rejected: removing `baseUrl`, which TypeScript recommends. Cypress cannot resolve `@app/*` without it (F4), and the fix belongs to Cypress's configuration (slice 6). Before TypeScript 7 it has to go; that goes into §1.3. **Q5, answered:** accepted, except that `noUncheckedSideEffectImports` is not set.

**Gap 4 — the Eager migration.** As written: 201 files, an import extended and one line added, no spec touched (F3). After the update, the number of `changeDetection:` lines equals the number of `@Component(` decorators, 244: 201 `Eager` and 43 `OnPush` (B1). `prefer-on-push` with the rule on: 201 findings, recorded (F8).

**Gap 5 — the template migrations.** Keep the wrapper as the migration wrote it: 19 files, 53 lines, keeping 21's `null` result (F13). `model-output` and `can-match-snapshot-required` ran and made no changes, and `git grep -n canMatch -- src` prints nothing. Alternatives:
- (b) Drop the wrapper's edits and take `undefined`, with an audit of every `?.` passed on or compared to `null`.
- (c) Drop them and set `legacyOptionalChaining: true` app-wide. F13 names the option; angular.dev does not document it.

**Q6, answered:** keep the wrapper. Removing the 53 wrapped lines, each after an audit of where its `null` goes, joins §1.3 in the design amendment.

**Gap 6 — OD5.** 98 errors in 50 files (F7). By OD5's rule that is a large count. `strictTemplates` stays `false`, written before the update, so `strict-templates-default` has nothing to do. Strict templates go to a follow-up that also takes F7's dead bindings. The narrow migration's `extendedDiagnostics` block is removed in the update commit, because it raises NG4003 with `strictTemplates` false (F4, Q4). The block only silences diagnostics that `strictTemplates: false` never runs. Removing it leaves the count at 98 in 50 (F7). **Q7, answered:** `false` kept; the follow-up is opened in §1.3, with both counts.

**Gap 7 — HTTP.** Keep `withXhr()` as the migration wrote it. The transport is 21's, so `HttpErrorResponse` (status, error body, network failure as status 0) is unchanged, and both upload paths use their own XHR (F12). OD17 (d): `ApiService.handleError` still rethrows `error.error` (`src/app/shared/api/api.service.ts:132–140`), so API failures still reach Honeybadger as one `NonErrorThrown` fault. The slice changes nothing there, so the limit is proposed to stand for this soak, with staff reports and K6 to catch an API regression. Taking fetch is a later, separate change. **Q8, answered:** `withXhr()` kept; the `NonErrorThrown` limit stands for this soak.

**Gap 8 — the router.** Take 22's `'always'`, with no code change. Both strategies give the same params and data on every route here (F11). Rejected: setting `'emptyOnly'` explicitly. It would hold a rule that changes nothing today and diverges from Angular's default for every future route. **Q9, answered:** `'always'`, no code change.

**Gap 9 — compile changes.** With F5 aside, the trial build reports no `data-*` binding, duplicate binding or several-selector error (F19). Nothing to fix.

**Gap 10 — K7.**
- It runs once, at the final HEAD: reload, open-tab and reverse cases, plus `error-report` 8 of 8.
- **`--from` is the commit production runs when slice 3 deploys** (the engineer's condition 1). Under Q1 (a) that is slice 2b's release, not `f80db282`. The verification gate re-checks it against the latest release and production's deployed commit, and K7 runs with that commit.
- The worker's debug text and client mapping are unchanged (F14), so the ban holds.
- Slice 2 ran K7 twice because of the builder move, and nothing like that is in this slice.

**Q10, answered:** once at the final HEAD, the ban holding.

**Gap 11 — support status.** 22 is `latest`, and 21 is in LTS (F17).

### Decisions beyond the gaps

- **D-a — The settings TS 5.9 accepts go before the update.** These are `strict: false`, Cypress `rootDir: ".."` and `strictTemplates: false`. Each restates 21's or 5.9's own default (F4), so on Angular 21 the production build must be byte-identical (U1's check). Then `strict-templates-default` writes nothing, and the update commit's hand edits shrink to two (Q4). `noUncheckedSideEffectImports` is not among them (Q5).
- **D-b — The update is one commit,** as in slice 2. The CLI's commits are folded with `git reset --soft`. No intermediate commit builds, because TS5101 needs the hand edit. A package-only commit would also default every component to OnPush, a state that never ships, so a bisect should not land on it.
- **D-c — K2's order** is reinstall, then `npm ls --all` (F2).
- **D-d — The chunk-optimizer switch lives in `build:prod`** (Q2): `"build:prod": "NG_BUILD_OPTIMIZE_CHUNKS=false ng build --configuration production --base-href /"`. `package.json` is strict JSON, so the reason goes into `insgt-ops/CLAUDE.md` Traps, as Trap 8 does for `overrides`. The Trap says that only the exact strings `false` and `0` disable the optimizer, and that any other value leaves it on (F6, `environment-options.js:163–176`).
  - **Every production build goes through `npm run build:prod`.** *(Corrected after the verification gate: two did not. See *Plan change after the verification gate*.)* `git grep -n "ng build\|build:prod" -- scripts package.json DEPLOY.md` at `4525d342`:

    ```text
    DEPLOY.md:17:npm run deploy:prod                 # build:prod + upload + invalidate
    DEPLOY.md:37:| Build command | `npm run build:prod` |
    DEPLOY.md:200:**Build with `npm run build:prod`.** A dev build emits `.map` files, which on a
    package.json:9:    "build": "ng build",
    package.json:17:    "build:prod": "ng build --configuration production --base-href /",
    package.json:18:    "deploy:prod": "npm run build:prod && ./scripts/deploy.sh",
    scripts/deploy.sh:54:  echo "Warning: working tree is dirty. Deploying build at $SHA anyway."
    scripts/rehearse-update.mjs:9:// update: build A is `npm run build:prod` of this tree, or of <commit> with --from; build B is
    scripts/rehearse-update.mjs:35://                      `npm run build:prod` run there, with that commit's own lock. Nothing of
    scripts/rehearse-update.mjs:197:  run('npm', ['run', 'build:prod'], source);
    scripts/rehearse-update.mjs:213:    run('npm', ['run', 'build:prod'], repo);
    ```

    `deploy:prod` and both of K7's builds call `build:prod`. `package.json:9` is the development build, and `deploy.sh:54` matches only the words "Deploying build". No other production `ng build` exists in those paths. The grep is re-run at the final HEAD.
  - K7's build B runs `npm run build:prod`, so it sees the same names. *(Corrected after the verification gate: build B is a bare `ng build`, and A7 changes.)* Build A, `--from` production's commit (Gap 10), uses that commit's own script. On Angular 21 the optimizer is opt-in, so build A's names are unaffected.
- **D-e — Watch items for K6 and D15 item 2:**
  - change detection, where the Eager components update after an async event: the processing queue's filters, a dialog form's validation, the scheduler's order panel;
  - the scheduler calendar's month and week views with events, with a tooltip on hover;
  - the tag-photo `ng-select` and its typeahead, whose panel now sits in a CDK overlay;
  - one upload through ng2-file-upload and one through Uppy;
  - a QR code dialog;
  - a template that prints `null` through the wrapper: the destination link `#/orders?accountId=…` (F3);
  - the map;
  - a 403's toast.
- **D-f — Strict JSON tsconfig edits** keep the files' comments (Gap 3).

### Approach, one unit of work per commit

Written for Q1 (a), as answered: slice 3 is re-cut from slice 2b's HEAD once 2b passes its verification gate, without waiting for 2b's merge. If 2b moves after that, slice 3 rebases onto it (D15 item 1).

| # | Unit | Approach |
| :-- | :-- | :-- |
| U1 | TS 5.9-valid defaults | `tsconfig.json` `strict: false`; `cypress/tsconfig.json` `rootDir: ".."`; `src/tsconfig.app.json` `angularCompilerOptions.strictTemplates: false`. Checks: lint 0, unit 654, `CI=true npm run build:prod` exit 0, and the production `dist/` listed and hashed equal to the base build's (a no-op on 21) |
| U2 | Angular 22 | The command below; the guards; the fold; the two hand edits (`ignoreDeprecations: "6.0"`; the narrow migration's block removed), named in the commit body (Q4); the lock and `package.json` hashes compared; the reinstall; `npm ls --all`; lint, unit, build; B1's count |
| U4 | Chunk names (Q2 (i-a)) | `build:prod` as D-d. K3's `find` lists only `CONTROL`/`UNHASHED` files; `DEPLOY.md:152`'s line prints three chunk names, all matching `[A-Z0-9]{8}` (changed after the verification gate: the line now reads `dist`, commit 6); D-d's `git grep` re-run |
| U5 | angular-eslint 22's lists | The `.ts` list gains `prefer-on-push-component-change-detection: 'error'`, which is upstream's word for word. A local `'off'` line with a comment citing §1.3 and D9 sits beside `prefer-inject`'s. Both source comments move to `angular-eslint` 22.8.0, `dist/configs/ts-recommended.js` / `template-recommended.js`. Checks: A5's comparisons; lint 0; before the `'off'` line, the count with the rule on (201) |
| U6 | Docs | `insgt-ops/CLAUDE.md`: the Architecture line (22.3.2), Trap 8's vitest range (F15), a Trap for D-d, and the "Angular 21 → 22" note |
| — | `Procfile.dev` (Q3, answered yes) | `/workspace/Procfile.dev:19` becomes `ops: cd apps/insgt-ops && PORT=4300 exec ./node_modules/.bin/ng serve --host 0.0.0.0 --port 4300`. Gitignored, in no commit, edited and reported as slice 2 did. Then `bin/dev api ops sidekiq` serves ops on 4300. Because the file is untracked, the line and its reason (F10) are recorded in `docs/local-development.md`, the tracked description of `Procfile.dev`, in a platform commit (the engineer's condition 6) |

After U2, U4 and U5: `git status --short package-lock.json`, lint, unit and build. U3 was dropped (Q13); the numbers are kept so that the units match the plan's history. Cypress, K3, K7, `error-report` and K8 run at the final HEAD.

### Spec plan — boundary cases by name

No state-layer code changes, so no Vitest spec is added. The design names no boundary for this slice; these two come from the survey.

- **B1** — every component sets a strategy after the update. The number of `changeDetection:` lines in `src/**/*.ts` equals the number of `@Component(` decorators: 244, split 201 `Eager` and 43 `OnPush`. A component left without a strategy would silently become OnPush.
- **B2** — the scheduler calendar renders an event and shows its tooltip on Angular 22 (F5). Slice 2b writes it as a Cypress assertion: hover one event in the month view and see `.cal-tooltip` (Q1 (a)). In slice 3 it is proven by that spec passing at HEAD.
- **B3** — Cypress, added by the plan change after review round 1: on `/#/accounts/merge`, for a team whose account has no `owner` key, the blank "which email / phone should be kept?" rows are not highlighted until clicked and are highlighted after. One case has the bogus team without an owner and one the destination team, so all four rows are asserted before and after a click.

### Coverage table

The prompt has 6 Scope items and 10 Acceptance lines, and the spec plan names 3 boundary cases (B3 added by the plan change after review round 1): 19 items, 19 rows.

| Row | Requirement | Proof type | Proof |
| :-- | :-- | :-- | :-- |
| S1 | The one `ng update` at the frozen versions; schematic edits kept except Q4's two | check | after the fold: the lock's and `package.json`'s sha256 equal the re-cut trial's. The values on `4525d342` were `ec37ad4a…cf3` and `84b9a30e…fb46`; the re-cut takes them again on 2b's HEAD. `git diff --stat` of the fold lists only the CLI's files plus Q4's two edits (rule: the build and K2) |
| S2 | K5: every v22 step, applied or not applicable | document | the K5 table below, re-verified at HEAD with its greps (rule: K5 is the plan's reconciliation) |
| S3 | TS 6 defaults as Gap 3 pins them | check | `tsc -p src/tsconfig.app.json` and `tsc -p cypress/tsconfig.json` exit 0; `node -p` of each option; `noUncheckedSideEffectImports` absent; no `skipLibCheck` (grep) (rule: the build) |
| S4 | D9 v12: the 22.8.0 lists; `prefer-on-push` off with its comment | check | A5 (rule: the build's lint check) |
| S5 | OD5 applied as answered | check | `src/tsconfig.app.json` has `strictTemplates: false` and no `extendedDiagnostics`; the 98 / 50 count recorded (rule: the build) |
| S6 | Write-back: `CLAUDE.md` lines, the platform cell; the skill draft | document | U6 and the platform commit. The skill draft is shown at the handoff and not written (the prompt: "not written without approval") |
| A1 | `npm ls` of the prompt's 17 names prints the frozen versions; one TypeScript 6.0.3; parser, ESLint, Vitest, zone.js unchanged | check | the prompt's command, pasted |
| A2 | K2, three proofs | check | the non-forced reinstall leaves the lock byte-identical; `npm ls --all` exit 0; `npm ci` exit 0 on an rsync copy |
| A3 | K1: lint, unit, build, Cypress | check | lint exit 0, 0 findings, 949 / 242; the three planted violations fail on a copy; counts with `prefer-on-push`, `prefer-inject` and `prefer-control-flow` on, recorded; unit ≥ 654; build exit 0, warnings against 10; Cypress ≥ 68 / 500 under K1 v10 |
| A4 | K3 at the final HEAD, as Q2 amends it | check | `ls dist`; no `dist/browser`; the inline-script grep prints one script, whose exact text is taken from the real `dist/index.html` at HEAD and pinned in the write-back, not copied from F6's quote; the handler grep prints nothing; GNU `find -regextype posix-basic` lists only the 4 `CONTROL` and 4 `UNHASHED` files; initial size against 2.77 MB (expected 2.82 MB) |
| A5 | D9 comparisons | check | `--print-config` before and after for `go-back.component.ts`, its inline template's virtual path and `app.component.html` (`rules` equal but `prefer-on-push`, present and off; `plugins` equal as a set; `linterOptions` equal). Severities are equal and printed options are equal. A difference in a rule's printed options is accepted when the record shows, with file:line in both versions, that it is (a) a default the older version applied without printing, same value, or (b) an option the older version did not have, whose default keeps the older behaviour. Anything else returns to the gate. Each copied list diffed against `packs/x-angular-eslint-22.8.0/package/dist/configs/*.js`; the planted dot-file run gives 949 / 242 |
| A6 | K4 for `@types/node`; K5's table | check | the override removed on a copy of HEAD → ERESOLVE pasted; the K5 table |
| A7 | K7 `--from` production's commit at slice 3's deploy, three cases; `error-report` 8 of 8 | check | the rehearsal output at the final HEAD. `--from` is re-checked at the verification gate; under Q1 (a) it is slice 2b's release, not `f80db282` (Gap 10). K7 runs with `NG_BUILD_OPTIMIZE_CHUNKS=false` in its environment, and passes only if every chunk name in build B matches `[A-Z0-9]{8}` (changed after the verification gate) |
| A8 | K8 dated list | check | `k8-diff.mjs` and `k8-report.mjs` on the real lock against the base lock: every entry before the cutoff |
| A9 | `.html` and component `.ts` diffs explained | check | `git diff --stat <base>..HEAD -- '*.html'` lists the 19 files of F3 and nothing else (after review round 1: every added line carries the wrapper or one of the four `data-cy` attributes of commit 9; 57 wrapper lines); over component `.ts` files it lists the 201 Eager files; the only other `src/**/*.ts` change is `app.module.ts` (`withXhr()`) |
| A10 | K6 smoke on the dev build | engineer | D-e's list, with URLs, at the handoff, and post-deploy check 6 (HTTP stays XHR) on the dev build (the prompt: the engineer's) |
| B1 | Every component sets a strategy | check | `git grep -c "changeDetection:"` summed = `@Component(` count = 244; 201 `Eager` (rule: Eager is a schematic's output, counted) |
| B2 | Calendar tooltip on Angular 22 | spec | Cypress, written in slice 2b (Q1 (a)); green at slice 3's HEAD |
| B3 | The merge page's kept-email and kept-phone rows for a team with no owner | spec | Cypress, `cypress/e2e/accounts/account-merge.cy.ts`, both cases; red at `9eb45d75`, green at commit 9 |

### K5 — the v22 guide steps, reconciled

Sources:
1. §3.4's "→ 22" rows and its TypeScript paragraph (`dependency-upgrade.md:191–200`).
2. The migrations that ran (F3), from `@angular/core/schematics/migrations.json`, `@schematics/angular/migrations/migration-collection.json` and Material's, at 22.3.2 / 22.3.0 on the trial.
3. The v22 breaking-changes notes, read on 2026-12-09 through a fetch summary, which is unverified line by line.

| Step | Mark | Evidence |
| :-- | :-- | :-- |
| Node ≥ 22.22.3 | not applicable in the repo; the host has 22.23.5 | Q12, D19 |
| TypeScript 6.0 | done by schematic, settings by hand | F1; Gap 3 |
| OnPush by default; `Eager` where unset | done by schematic | F3; B1 |
| OnPush default and `?.` → `undefined`, for libraries compiled before 22 | not applicable: the linker keeps such a library's components Eager and keeps `null` for `?.` | `@angular/compiler-cli` 22.3.2, `bundles/chunk-BKQXESAJ.js`. `:720` sets `hasOnPushByDefault` only for major ≥ 22, and `:825` falls back to `Eager` without it. `legacyOptionalChaining: major < 22` is at `:815` for components and `:570` for directives |
| `strictTemplates` default true | done by hand (U1), per OD5 | F7; Gap 6 |
| `?.` returns `undefined` | done by schematic (wrapper kept, Q6) | F13; Gap 5 |
| New nullability diagnostics | done by schematic, block removed per Q4 | F3, F4 |
| `FetchBackend` default; `withXhr()` | done by schematic | F12; Gap 7 |
| `paramsInheritanceStrategy` default `always` | not applicable | F11; Gap 8 |
| `ComponentFactoryResolver` removed | not applicable in `src`; the calendar's use is removed by slice 2b (Q1 (a)) | F5; re-checked at the re-cut by the same `node_modules` scan |
| `data-*` bindings, duplicate bindings, several matching selectors | not applicable | the build (F19) |
| Forms `min`/`max` | not applicable | F18 |
| `canMatch` third argument, incremental hydration, duplicate outputs | done by schematic (no changes) | F3 |
| CDK, Material, google-maps v22 | done by schematic (no changes) | F3 |
| CLI `istanbul`, `trustProxyHeaders`, workspace config | done by schematic (no changes) | F3 |
| Optional `migrate-karma-to-vitest`, `use-application-builder`, `use-library-builder` | not applicable | Vitest runs directly; already on `@angular/build` (D17); no library |
| Chunk optimizer on by default | done by hand, per Q2 (i-a) | F6; D-d |
| Critical-CSS swap by inline script | accepted per Q2 (ii-a), its text pinned from `dist/index.html` at HEAD | F6; A4 |
| Dev server `PORT` priority | done by hand, outside the repo, and recorded in `docs/local-development.md` | F10; Q3 |

### Commit sequence

insgt-ops, branch `chore/dependency-upgrade-slice-3`, re-cut from slice 2b's HEAD once 2b passes its verification gate (Q1 (a)). The branch exists today at `4525d342` with no commits, and the re-cut moves it.

1. `build: pin the typescript and template defaults angular 22 changes` (U1; S3, S5).
2. `build: upgrade angular to 22` (U2; S1, S2, S5, B1). A Tier 3 body names its two hand edits and why the commit cannot build without them (Q4, answered).
3. `build: keep chunk names inside the hashed-file pattern` (U4; A4).
4. `build: take angular-eslint 22's recommended lists` (U5; S4, A5).
5. `docs: record angular 22 in the repo instructions` (U6; S6).
6. `docs: read the previous build's chunk names from dist` (U4's check; added after the verification gate).
7. `build: remove the dev server's production configuration` (added after the verification gate).
8. `docs: state that only build:prod turns the chunk optimizer off` (Trap 9; added after the verification gate).
9. `fix: keep the merge page's blank rows unhighlighted on angular 22` (B3; added after review round 1).

U3's commit, `build: restore typescript 5's global types for the lint program`, was dropped by Q13.

Platform repo, on `docs/dependency-upgrade-slice-3`:
- this plan, as approved with the conditions folded in (the prompt is already `23307d1`);
- before slice 2b starts, the design amendment for Q1 (a), v13, committed with 2b's prompt: D7 moved to slice 2b, §3.2's calendar row corrected (F5), a slice-table row for 2b, and slice 3 re-cut from 2b's HEAD after 2b's verification gate. That last item departs from D15 item 1, which branches the next slice from the merge; the engineer decided it at this gate;
- the codebase notes' fault list at the slice's start, if anything new;
- `docs: record insgt-ops on angular 22`, the `CLAUDE.md` cell;
- `docs: record the ops dev server's port line`, in `docs/local-development.md` (Q3, condition 6);
- slice 3's design amendment with the codebase notes. The notes' *Found, not fixed (slice 3)* list gains the six spec type errors of F20 (Q13). It covers K3 as Q2 answers it (the chunk names, the inline script's pinned text, 4 `UNHASHED` files). It adds to §1.3: strict templates (98 errors in 50 files, with or without the block), `baseUrl` before TypeScript 7, fetch, the chunk optimizer, and removing the 53 `$safeNavigationMigration` wrappers by audit (Q6);
- the review record.

### The `ng update` command, as it will be run

- **Where.** `/workspace/apps/insgt-ops`, on the re-cut slice branch after commit 1. The tree is clean and `node_modules` comes from `npm ci`. Output goes to `evidence/20-ng-update.log`.
- **Before it, at the re-cut:** `npm view <pkg> time` over Gap 1's table (Q11), then trial 1 again on an rsync copy of 2b's HEAD. That takes S1's two hashes again and repeats K2, K4, K8 and the `ComponentFactoryResolver` scan. The plan returns to the gate only if the lock differs from trial 1's beyond the calendar's lines, or if a security release has landed.
- **The command**, trial 1's:

  ```sh
  NODE_PATH="$PWD/node_modules/@angular/cli/node_modules" npm_config_before=2026-12-02T10:00:00Z npx ng update @angular/core@22.3.2 @angular/cli@22.3.0 @angular/material@22.3.2 @angular/google-maps@22.3.2 @ngrx/store@22.0.1 @ng-select/ng-select@24.2.3 @fortawesome/angular-fontawesome@5.1.0 ng2-file-upload@12.0.0 angularx-qrcode@22.0.1 @angular-eslint/schematics@22.8.0 --create-commits
  ```

- **Then, before anything else:**
  - `git log --format=%s` shows five CLI commits on top of commit 1: the package update, `change-detection-eager`, `http-xhr-backend`, `safe-optional-chaining`, `strict-safe-navigation-narrow`. `strict-templates-default` has nothing to write after U1. Any other shape is a STOP.
  - Guards, each a STOP on a miss: the branch is the slice branch; `git status --porcelain` is empty; `git rev-parse HEAD~5` is commit 1.
  - `git reset --soft <commit 1>`.
  - The two hand edits: `"ignoreDeprecations": "6.0"` in `tsconfig.json`, and the `extendedDiagnostics` block deleted from `src/tsconfig.app.json`.
  - One commit, `build: upgrade angular to 22`.
  - `sha256sum package-lock.json package.json` against S1's values. **A difference is a STOP.** The tree is left as it is, and the report carries `lockdiff` against the trial's lock.
- **D3 v8's proof** on commit 2's tree:
  - a non-forced `npm install --before=2026-12-02T10:00:00Z` leaves the lock byte-identical;
  - `npm ls --all` exits 0;
  - `npm ci` on an rsync copy exits 0 with the lock unchanged.
- **Every other install** in the slice is a plain `npm install --before=2026-12-02T10:00:00Z`. None is expected.

### Post-deploy verification

D15 items 2 and 4, expectations reasoned now:

1. **Which build a tab runs.** `document.querySelector('[ng-version]').getAttribute('ng-version')` → `"22.3.2"` (was `"21.2.26"`).
2. **The update reached the tab.** The update log's last entry is `reloading`, `fromHash ≠ toHash`.
3. **`ngsw.json` is `no-cache`.**
4. **The stylesheet swap ran.** `document.querySelector('link[rel=stylesheet][href^="styles-"]').media` → `"all"`, and the element has no `data-beasties-media` attribute. Under Q2 (ii-b), `inlineCritical: false`: no `media` attribute at all.
5. **Chunk names.** Every `chunk-*.js` in `performance.getEntriesByType('resource')` matches `/chunk-[A-Z0-9]{8}\.js$/`. That holds with the optimizer off.
6. **HTTP stays XHR.** In DevTools' Network panel, the API requests show type `xhr`, not `fetch`. A 403 still raises the toast.
7. **Watch items (D-e), exercised on purpose.** This includes the scheduler calendar's tooltip.
8. **Honeybadger:** no fault outside the baseline list. A `TypeError` from the calendar would be F5 reaching production.
9. **No modulepreload links.** `document.querySelectorAll('link[rel=modulepreload]').length` → `0`. @angular/build 22 defaults `preloadInitial` to `!serviceWorker`, and the production build has a service worker (installed 22.3.0: `src/builders/application/options.js:230` and `:243–245`, `schema.json:521–523`, `src/builders/application/index-html-generator.js:31`). Added after the verification gate.

### Risks

- **F5 is inferred, not run in a browser.** The compiled `I(void 0)` and core's `Object.hasOwn` leave little doubt. B2 is the proof, wherever it is built.
- **`NG_BUILD_OPTIMIZE_CHUNKS` is an environment knob, not a schema option** (F6). Angular could remove it. If a later version does, the three hashed-name patterns have to change together; §1.3 records it.
- **`baseUrl` must go before TypeScript 7**, and Cypress's resolution has to change first (F4).
- **Bundle:** +0.05 MB raw (2.82 MB), against `maximumError` 5 MB.
- **Slice 2's soak is open** (P1). A fix to slice 2 means rebasing this branch and re-running K1–K3 and K7 (D15 item 1).
- **Slice 3 starts before 2b merges** (Q1 (a)). A review fix, a rebase or a rollback of 2b moves slice 3's base. Slice 3 then rebases onto it, re-runs K1–K3 and K7, and any handoff given before the rebase is void (D15 item 1). 2b's soak gates slice 3's deploy.
- **F19 ran with `skipLibCheck` set**, to get past F5's TS2305. The re-cut trial runs without it, after 2b has moved the calendar. A declaration error from another library under TypeScript 6 would show there, before any real-tree change.
- **Run 1's two page-load timeouts** (P3) were environmental, but if they recur at HEAD they are not the race. K1 v10 does not cover them.

### Questions as asked at the plan gate

- **Q1 — The calendar (F5). Blocker.** Choose one:
  - (a) Proposed. Move D7 (calendar 0.32.2, date-fns 4.4.0, the two peers) into its own slice 2b on Angular 21, before slice 3. Slice 3 then waits for 2b's merge, re-cuts from it, and re-runs trial 1 and K2/K4/K8. It returns to this gate only if anything beyond the calendar's lock lines differs. D17's reason for its own slice applies: a scheduler regression should not be confounded with change detection and TypeScript 6. date-fns 2 → 4 touches 8 files. Slice 4 keeps zone.js and ng2-charts.
  - (b) Fold D7 into slice 3 as unit 0, before the update. This plan then returns to the gate with unit 0's plan.

  Either way the design's §3.2 row and D7's slice are amended.
- **Q2 — K3 (F6).** A4 cannot hold as written. Two choices:
  - **(i) Chunk names.** (i-a) Proposed: `NG_BUILD_OPTIMIZE_CHUNKS=false` in `build:prod` (D-d). Nothing downstream changes, and taking the optimizer joins §1.3. (i-b) Take the optimizer and widen `[A-Z0-9]{8}` to `[A-Za-z0-9_-]{8}` in three places: `DEPLOY.md:75` and `:152`, and `honeybadger-report.ts:26` with a spec. That lifts Out of scope 5 and 7 for those lines, and makes K3's unhashed check weaker.
  - **(ii) The inline script.** (ii-a) Proposed: accept Beasties' one script, pinned by its exact text as finding 22 pinned the attribute. It sets `media` from an attribute, runs before Honeybadger is installed, and there is no CSP. K3's inline-script check then expects that text, and the handler check expects none. (ii-b) `optimization.styles.inlineCritical: false` in the production configuration: no inline code at all, but the stylesheet blocks rendering again.

  Also: accept 4 `UNHASHED` files instead of 5, since `prerendered-routes.json` is gone. The answers amend K3 in the design.
- **Q3 — `Procfile.dev:19` (F10).** Add `PORT=4300` as in the approach table's `Procfile.dev` row, gitignored, edited by the session and reported? Without it, `bin/dev` serves ops on 5400 and Cypress cannot run.
- **Q4 — Two hand edits inside the update commit (Trap 1).** These are `ignoreDeprecations: "6.0"`, which TS 5.9 rejects (TS5103), and deleting the narrow migration's block, which raises NG4003 with `strictTemplates` false. Without them no commit after the update builds. Accept them, named in the commit body (proposed)? The alternative is to keep the CLI's output as a commit that does not build, with a fix commit after it.
- **Q5 — Gap 3's set.** `strict` and `noUncheckedSideEffectImports` false, Cypress `rootDir: ".."`, `types: ["*"]`, `baseUrl` kept with `ignoreDeprecations: "6.0"`, `libReplacement` not set, no `skipLibCheck`. Accept?
- **Q6 — Safe navigation (Gap 5).** Keep the wrapper (proposed), (b) drop it and audit, or (c) `legacyOptionalChaining: true`?
- **Q7 — OD5 (Gap 6).** 98 errors in 50 files. Keep `false` and open a follow-up (proposed)?
- **Q8 — HTTP and OD17 (d) (Gap 7).** Keep `withXhr()`, and keep the `NonErrorThrown` limit for this soak (proposed)?
- **Q9 — The router (Gap 8).** Take `'always'` with no code change (proposed), or set `'emptyOnly'`?
- **Q10 — K7 (Gap 10).** Once at the final HEAD, with the ban on the script holding (proposed)?
- **Q11 — The frozen list (Gap 1).** Freeze Gap 1's table with cutoff `2026-12-02T10:00:00Z` (proposed)? Under Q1 (a), the same list is used after the re-cut, unless the engineer moves the cutoff.
- **Q12 — The host.** `node -v` on the Mac (D19, prerequisite 4).

### Answers at the plan gate (2026-12-09)

The engineer approved the plan with these answers. The questions as asked are above.

- **Q1 — the calendar (F5): (a).** D7 moves to a new slice 2b on Angular 21, with its own prompt. Slice 3 is re-cut from 2b's HEAD once 2b passes its verification gate, without waiting for its merge, and rebases if 2b moves. D17's reason for a slice of its own applies: a scheduler regression should not be confounded with change detection and TypeScript 6. Slice 4 keeps zone.js and ng2-charts.
- **Q2 — K3 (F6): (i-a) and (ii-a).** `NG_BUILD_OPTIMIZE_CHUNKS=false` in `build:prod` (D-d). Beasties' inline script is accepted, its text pinned from the real `dist/index.html` at HEAD (A4). 4 `UNHASHED` files are accepted.
- **Q3 — `Procfile.dev:19`: yes,** as the approach table's row shows.
- **Q4 — the two hand edits in the update commit: accepted,** named in the commit body.
- **Q5 — Gap 3's set: accepted, without `noUncheckedSideEffectImports`.** It gives no errors under the new default, so the default is taken, by Gap 8's reasoning (F19).
- **Q6 — safe navigation:** keep the wrapper.
- **Q7 — OD5:** keep `strictTemplates: false`; open the follow-up.
- **Q8 — HTTP and OD17 (d):** keep `withXhr()` and the `NonErrorThrown` limit for this soak.
- **Q9 — the router:** take `'always'`, with no code change.
- **Q10 — K7:** once at the final HEAD.
- **Q11 — the frozen list:** Gap 1's table at `2026-12-02T10:00:00Z`. At the re-cut, `npm view` runs over the list again; the cutoff stays unless a security release has landed, and if one has, the session stops and asks.
- **Q12 — the host's `node -v`:** the answer held a placeholder. Answered after the gate: `v22.23.5`.

The engineer's conditions, and where each is folded in:

1. K7's `--from` is production's commit when slice 3 deploys: 2b's release under Q1 (a), re-checked at the verification gate. Gap 10; A7.
2. The D-d Trap's wording on `false` and `0`, and the `git grep` showing every production build goes through `npm run build:prod`. F6; D-d.
3. The TS5101 and TS5107 lines, and whether `baseUrl` is the only option `ignoreDeprecations` silences. It is. F4; Gap 3.
4. Lint at U2's tree without `types: ["*"]`: 0 findings, so U3 does not fold into U2, and what it changes is recorded. F20; Q13.
5. F7's 98 with and without the `extendedDiagnostics` block: 98 in 50 both ways. F7; Gap 6.
6. The K5 row for libraries compiled before 22; §1.3's wrapper removal; the `Procfile.dev` line in a tracked doc. K5; Commit sequence; Approach.

### Answered after the gate (2026-12-09)

- **Q12 — the host.** `node -v` in the host's insgt-ops folder prints `v22.23.5`, which meets D19's floor (P4).
- **Q13 — U3 (`types: ["*"]`).** Dropped with its commit. The default `[]` stands, by Q5's reasoning. As asked, U3 changes no lint finding and no type error, and only adds 14 transitive `@types` packages, which nothing imports, to ESLint's program (F20). The six spec type errors go to the codebase notes' *Found, not fixed* list at write-back.

No question is open.

### Plan change after the verification gate (2026-12-12 to 2026-12-14)

The engineer approved the verification gate with conditions on 2026-12-12 and settled the three stops that followed on 2026-12-12 and 2026-12-14. These rows and units changed. At that point the table kept its 18 rows, and no row's proof type changed.

- **U4's check, post-deploy check 9 and commit 6.** @angular/build 22 defaults `preloadInitial` to `!serviceWorker` (22.3.0 `src/builders/application/options.js:230`; 21.2.31 defaulted it to true). The production build has a service worker, so `dist/index.html` carries no modulepreload links, and `DEPLOY.md:152`'s grep of it printed nothing. The cause is the builder, not U4. The engineer kept 22's default, (a), and lifted out-of-scope item 7 for `DEPLOY.md:152` alone. Commit 6 makes the line `ls dist | grep -E '^chunk-[A-Z0-9]{8}\.js$' | head -3`, and U4's check becomes "prints chunk names, all matching `[A-Z0-9]{8}`". Post-deploy check 9 confirms the default in production.
- **A3's and A5's file counts, 945 → 949.** Slice 2b added four spec files under `src` after this plan counted them on `4525d342`: the `boiler-plate-parser.service`, `scheduler-map.pipe`, `misc.pipe` and `order.pipe` specs. Lint at the base `0d290208` covers 949 `.ts` and 242 `.html` files.
- **A5's acceptance wording.** angular-eslint 22.8.0 prints options in five rules where 21.4.0 printed none. Four are defaults that 21.4.0 applied without printing them, because 22 moved `defaultOptions` into `meta`. The fifth, `prefer-standalone`'s `allowExplicitStandalone: true`, is an option 21.4.0 did not have, and its default keeps 21.4.0's behaviour (22.8.0 `prefer-standalone.js:42–51`, 21.4.0 `:28–34`). The row now carries the engineer's rule for when such a difference passes.
- **A7's pass condition, and D-d's two claims.** D-d said that every production build goes through `build:prod` and that K7's build B runs it. Neither holds. `scripts/rehearse-update.mjs:227` builds each copy with a bare `ng build --configuration production --base-href /`, as `run(ng, ['build', …])`, which the grep for `ng build` did not match. Under Angular 22 that build runs the chunk optimizer. `angular.json`'s serve target also had a production configuration, which nothing invoked. The script stays as it is (the prompt's out of scope). `run()` passes `process.env` (`:148`), so K7 runs with the variable set, and passes only if build B's chunk names all match. The script's fix is in the design's §1.3, due before slice 4's K7.
- **Commit 7.** The engineer decided to remove the serve target's production configuration in this slice. It served `environment.prod.ts`, with the live API and Stripe key, and built with the optimizer on. The proof: two `CI=true npm run build:prod` builds, one before and one after the edit, gave the same sha256 list of `dist` (`ngsw.json` excluded).
- **Commit 8.** Trap 9 in `insgt-ops/CLAUDE.md` now says that `build:prod` is the only place the variable is set.
- **A10.** On the dev build, the engineer also runs post-deploy check 6: API requests are `xhr`, and a 403 still raises the toast.

### Plan change after review round 1 (2026-12-14)

Review round 1 (insgt-ops, reading `9eb45d75`) raised C1 [codex], verified. On `account-merge.page.html` the four comparisons `activeEmail === activeBogus.owner?.email`, its destination twin and the two for `activePhone` were not wrapped, so for a team with no owner the blank row was highlighted before any click and lost the highlight when clicked. The migration makes an operand of `===` or `!==` null-sensitive only against a literal `null` or `undefined` (`@angular/core` 22.3.2 `schematics/bundles/safe-optional-chaining.cjs`, `visitBinary`). The kept value starts `undefined` (`account-merge.page.ts:56–57`), and the API sends no `owner` key for an account without an `account_owner` row (insgt-api `app/helpers/accounts_helper.rb:108`). Production's build compiles `activeEmail===(owner==null?null:owner.email)` and `9eb45d75`'s compiled `activeEmail===owner?.email`. Only the highlight was wrong: `confirmMerge` rejects an empty selection (`:105–111`).

The engineer decided to fix it in this slice, and lifted the prompt's trap 10 and Q4 for these wrappers and their `data-cy` attributes alone.

- **The audit came first.** It covers every `?.` result outside a wrapper in the 242 `.html` templates, the 2 inline templates and the 1 host binding, by the operator that consumes it. Its self-test flags the engineer's 12 lines: strict comparison, relational and arithmetic operators, unary `+`, `typeof`, a template literal and an assignment. At `9eb45d75` it finds 35 sites that can tell `null` from `undefined`: 32 strict comparisons and 3 `>` comparisons, and none of the other classes. 31 behave the same on 21 and 22, each listed with its other side and the reason. The 4 that differ are C1's.
- **What changes.** The spec plan gains B3 and the coverage table its row (19 rows). A9 admits the four wrappers and four `data-cy` attributes in `account-merge.page.html`, one of F3's 19 files, which now has 57 wrapper lines in all. `cypress/e2e/accounts/account-merge.cy.ts` is a new spec file. The commit sequence gains commit 9.
- **Placement.** Each wrapper goes around the operand that holds the `?.`. Rejected: `?? null` on the operand. It gives the same value, but §1.3's later audit removes wrappers by their marker, and these four belong in that audit.
- **Evidence.** The fix changes the build, so the checks that read `src` or `dist` are re-run and pinned at commit 9. The checks that read only the lock or the lint configuration stand at `99aa9ef4`.
- **A correction.** The migration double-wrapped 5 lines, not 4 as the run recorded: `scheduler-calendar.component.html:148`, `:268` and `:290`, and `scheduler-order.component.html:205` and `:327`. A nested wrapper compiles the same as a single one.

### Unverified

- F5's runtime failure was not run in a browser (Risks; B2).
- Angular 22's changelog was read through a fetch summary, not line by line (K5 source 3).
- `legacyOptionalChaining`'s standing as a supported option (F13).
- Cypress on the trial, in part: four specs ran against the trial's `dist` served statically, with no API (`trial-23` to `25`). The full run and the sign-in specs run at HEAD.
- K7 and `error-report` on Angular 22 did not run in the trial.
- Whether the planted violations fail lint on 22.8.0 (A3; at verification).
- The warning count with strict templates on and no `extendedDiagnostics` block (F7).
- Everything in F1–F20 was measured on `4525d342`. The re-cut onto 2b's HEAD repeats trial 1 and the checks named under *The `ng update` command*.

### Next phase

This plan is committed on the platform branch. Slice 2b's prompt is drafted for the engineer (`docs/plans/dependency-upgrade-slice-2b-prompt.md`), with the design amendment for Q1 (a) before it starts. Slice 3 waits for 2b's verification gate. Then the insgt-ops branch is re-cut from 2b's HEAD, and the re-cut checks under *The `ng update` command* run. The run record takes the coverage rows, and the loop starts at U1. The next stop is slice 3's verification gate.
