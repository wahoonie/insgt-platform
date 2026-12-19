# Codebase notes — insgt-photographers dependency upgrade

The `file:line` map for `dependency-upgrade-photographers.md`. Flat and factual: each entry gives the file and line, what is there, and which slice put it there or relied on it. Lines are read at insgt-photographers `b5f1e31` (P1's HEAD), 2026-12-19.

## App

| Where | What | Slice |
| :-- | :-- | :-- |
| `src/app/app.config.ts:4` | `ApplicationConfig` imported from `@angular/core`; Angular 21's `application-config-core` migration had nothing to move | P1 |
| `src/app/app.config.ts:38` | `provideZoneChangeDetection({ eventCoalescing: true })`, which Angular 21 requires of a zone app | P1 |
| `src/app/app.config.ts:46–48` | `CalendarModule.forRoot` with the date-fns `adapterFactory` | P1 (calendar 0.32.2) |
| `src/app/app.config.ts:53–55` | `provideServiceWorker`, `registerWhenStable:30000` | PS |
| `src/app/app.config.ts:68` | `OVERLAY_DEFAULT_CONFIG` with `usePopover: false`: overlays stay out of the browser's top layer, where CDK 21 puts them by default (`node_modules/@angular/cdk/fesm2022/_overlay-module-chunk.mjs:2080–2088`). Material's dialog passes no `usePopover`, so the default applies to it | P1 commit 8 (design v14) |
| `src/app/scheduler/order/scheduler-order.dialog.ts:129–144` | `Fancybox.bind(..., '[data-fancybox]', ...)` with no `parentEl`, so the viewer goes on `<body>`, outside every overlay; the only code in `src/` that attaches to `<body>`. `Hash: false` keeps `#gallery-N` out of the URL and the Hash plugin's `history.back()` from closing the dialog on navigation. A `keydown` listener stops Escape there, because Fancybox's capture-phase listener on `document` only prevents its default and CDK's listener on `<body>` would close the dialog too | P1 (design v14); commit 9 (v15) |
| `src/app/app.component.ts:84`, `:89` | `@HostListener('window:resize')` and `('window:orientationchange')`. P1 commit 7 dropped `['$event']`: Angular 21's host-binding type check failed the build with TS2554, and neither handler reads the event. §6 item 17 checks it | P1 |
| `src/app/app.component.ts:138–152` | `observeAppUpdates`: a 65 s `checkForUpdate` interval (`:140`) and `RefreshDialog` on `VERSION_READY` only | PS |
| `src/app/app.component.html:68` | The sidenav's "Version" line, read from `environment.prod.ts:3` | PS (F9) |
| `src/styles.css:4` | `angular-calendar.css` import. From 0.32.2 it animates the month view's open-day panel, with `overflow: hidden` (§6 item 15) | P1 |
| `src/styles.css:7`, `:26` | `@import 'tailwindcss'` and the typography plugin. Tailwind 4 scans every non-ignored project file for class candidates | P1 |
| `src/styles.css:602–608` | `:root { --fa-width: auto }`, which keeps Font Awesome 6's icon widths under core 7, as insgt-ops `92edcc2a` | P1 commit 5 |
| `src/app/scheduler/calendar/scheduler-calendar.component.html:119` | `let-trackByEventId`: 0.32.2 no longer passes it, so it binds `undefined`. The loop tracks `event.id` | P1 |
| `src/app/scheduler/calendar/scheduler-calendar.component.html:184`, `:208` | `mwlCalendarTooltip` in month and week views (§6 items 3–4); 0.31.0's tooltip injected `ComponentFactoryResolver` | P1 |
| `src/app/schedules/index/schedule-index.page.html:82` | `let-trackByWeekDayHeaderDate`, likewise unused; the loop tracks `day.date` | P1 |
| `tsconfig.json` | No `lib` entry: Angular CLI 21's `update-typescript-lib` migration removed `["es2020", "dom"]` | P1 commit 7 |
| `angular.json:114` | `cli.schematicCollections` without `@cypress/schematic`; the four Cypress targets are gone | P1 commit 2 |
| `.gitignore:48–49` | `cypress.env.json` stays ignored, because the untracked file with test credentials may still be on disk | P1 commit 2 |

## Facts the slices established

- **Removing files changes the production stylesheet.** Tailwind generated DaisyUI's `.menu`, `.alert`, `.avatar` and `.indicator`, and the `.visible` and `.isolate` utilities, from words in the Cypress specs and docs; no template uses them. P1 commit 2 dropped those 48 rules.
- **Material 20.1.0 → 20.2.14** adds 48px touch-target tokens (buttons, icon buttons, FABs, checkboxes, radios, slide toggles) and two paginator tokens. **The Angular 21 build** drops Fancybox's `:-webkit-full-screen` rules, while the `:fullscreen` ones stay. Both changes show in P1 commit 7's stylesheet. Material 21.2.14 (commit 8) leaves the global stylesheet byte-identical.
- **Angular 21's control-flow migration also prunes `CommonModule`** from standalone components whose templates no longer need it, even when there is nothing to convert. In P1 it edited `fab-button.component.ts` and `order-created-by.component.ts`, and the edits were reverted (plan, *Changes after approval*).
- **A reify keeps the other platform's native binaries only for packages whose version does not change.** PS moved six, and the Mac's `npm install` fetches them again (design §3).
- **The real lock omits `@tailwindcss/oxide-wasm32-wasi`'s bundled children; a lock-only trial lists them.** So a trial lock differs from the real one in those six entries. From Angular 21 on, it also differs in the `peer` flag of the top-level `@emnapi/*` entries.

## The temporary CLI (design G12)

`ng update <package>`, with `--migrate-only` too, checks the registry before it does anything. With `@angular/cli` 21.2.33:

| Where (in `node_modules/@angular/cli/`) | What |
| :-- | :-- |
| `src/commands/update/cli.js:158–163` | Unless `disableVersionCheck`, `checkCLIVersion` compares the installed CLI with the registry. When it is older, it logs "Installing a temporary Angular CLI versioned latest" and re-runs the command under `runTempBinary` |
| `src/commands/update/utilities/cli-version.js:134–172` | `runTempBinary`: it installs the package into a temporary directory, runs its bin with `NG_DISABLE_VERSION_CHECK=true`, and calls `cleanup()` in `finally` |
| `src/package-managers/package-manager.js:470–505` | The temporary directory goes under the project's `node_modules` (`angular-cli-tmp-packages-*`), and cleanup deletes it |
| `src/utilities/environment-options.js:47` | `disableVersionCheck` is `NG_DISABLE_VERSION_CHECK` parsed as true |

In P1 commit 7, the `@angular/core` migrations ran this way under `@angular/cli` 22.3.2. The temporary directory was `node_modules/angular-cli-tmp-packages-vnNgCk`, and npm's log is `~/.npm/_logs/2026-12-19T11_00_02_798Z-debug-0.log`. The migrations themselves came from the installed `@angular/core` 21.2.27.
