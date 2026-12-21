# Codebase notes — insgt-photographers dependency upgrade

The `file:line` map for `dependency-upgrade-photographers.md`. Flat and factual: each entry gives the file and line, what is there, and which slice put it there or relied on it. Lines are read at insgt-photographers `b5f1e31` (P1's HEAD), 2026-12-19; the PH section at `3ef1c76` (PH's HEAD), the same day.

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

## Error reporting (slice PH)

| Where | What | Slice |
| :-- | :-- | :-- |
| `src/app/core/errors/honeybadger-report.ts:1` | Every rule that decides what leaves the browser; its only import is `import type`, so `node --test` loads it as written | PH |
| `src/app/core/errors/honeybadger-report.ts:33`, `:43`, `:51` | `API_SEGMENTS` (19), `ROUTE_SEGMENTS` (11), `KNOWN_SEGMENTS` (28 distinct). A new route, endpoint or sub-action joins a list in the same commit, or reports as `:id` | PH |
| `src/app/core/errors/honeybadger-report.ts:59` | `BUILT_FILE_NAME`, `^(main\|polyfills\|chunk)-[A-Z0-9]{8}\.js$`; `tools/check-built-file-names.ts` holds the build to it | PH |
| `src/app/core/errors/honeybadger-report.ts:71` | `ABSOLUTE_URL`: only `http` and `https`; any other scheme is read as a path | PH, after review |
| `src/app/core/errors/honeybadger-report.ts:79`, `:282–314` | The text rule: words found with `\S+`, and every word holding `/` is a URL or a path (`redactWord`); trailing punctuation and the text before a URL found by a scan from the end (`startOfTrailing`), so it runs in linear time | PH, after review |
| `src/app/core/errors/honeybadger-report.ts:20–21`, `:343` | `MAX_STACK_LINES` 30, `MAX_STACK_LINE_LENGTH` 500, `boundStack`: the stack is cut after redaction, before the client parses it | PH, after review |
| `src/app/core/errors/honeybadger-report.ts:165` | `honeybadgerOptions`: `null` unless `production` and a key; breadcrumbs off, `maxErrors` 25, a silent logger | PH |
| `src/app/core/errors/honeybadger-report.ts:187`, `:200`, `:206` | `noticeFor`, `noticeForHttpError`, `noticeForErrorEvent`: a new object from an allow-list; a value that is not an Error is sent by its type only | PH |
| `src/app/core/errors/honeybadger-report.ts:223–250` | `scrubNotice`, the `beforeNotify` handler: deletes cookies, params, session, context, headers, `cause`, `details`; empties the trail; replaces `cgiData` (`:237`); redacts the page URL and the stack; rebuilds every backtrace frame (`:248`, `redactFrame` at `:316`) | PH, after review |
| `src/app/core/errors/error-reporter.ts:23` | `declare const BUILD_COMMIT`; read only behind `typeof` at `:95`, so a build without the define does not throw at load | PH |
| `src/app/core/errors/error-reporter.ts:39`, `:54–61` | `report()` and `listen()`: the window `error` and `unhandledrejection` listeners, outside the zone | PH |
| `src/app/core/errors/error-reporter.ts:81`, `:101` | The allowed hosts (the page's, and the API's from `environment.api.url`) and the `beforeNotify` registration | PH |
| `src/app/core/errors/honeybadger-error-handler.ts:47`, `:67`, `:82` | ARCHITECTURE NOTES (what may never be sent); `HoneybadgerErrorHandler`; `errorReportingProviders` | PH |
| `src/app/app.config.ts:29`, `:71` | `errorReportingProviders` at root, after `OVERLAY_DEFAULT_CONFIG` | PH |
| `src/environments/environment.prod.ts:16`, `src/environments/environment.ts:16` | `honeybadger.apiKey`: the public browser key in production; empty in development, which builds no client | PH |
| `angular.json:48` | `@honeybadger-io/js` in `allowedCommonJsDependencies`; without it the build warns that the package is not ESM | PH |
| `angular.json:82` | `defaultConfiguration: production`: a plain `ng build` is a production build, which loads the key and reports (revision without the commit). The development build is `--configuration development` | PH (found in review) |
| `package.json:8`, `:10`, `:11`, `:38` | `build:prod` stamps `--define BUILD_COMMIT` from `git rev-parse --short HEAD`; `test` runs `node --experimental-strip-types --test test/*.test.ts`; `check:built-file-names`; `@honeybadger-io/js` pinned at `6.17.4` | PH |
| `tools/check-built-file-names.ts:15`, `:30`, `:56` | The service worker's three scripts as named exceptions; `dist` by default, or `dist/browser` when that holds `index.html` (this app builds flat into `dist/`); the scripts `index.html` loads must match | PH |
| `test/honeybadger-report.test.ts` | 35 tests: B1–B28, S2, S7, the options. Outside `src/`, so neither `ng lint` nor the build reads it | PH |

**In `node_modules/@honeybadger-io/js/dist/browser/honeybadger.js` (6.17.4):**

| Where | What |
| :-- | :-- |
| `:1879–1886` | `makeNotice` generates a stack when the notice has none and parses `notice.backtrace`, before any `beforeNotify` handler. The parser (`stacktrace-parser`, through `makeBacktrace` at `:294`) is quadratic in a line's length |
| `:2005`, `:2015–2025` | The payload: `cgi_data` from `notice.cgiData` and headers; `causes` from `getCauses` (`:371`, `notice.cause`) |
| `:2064` | `__runPreconditions` runs the `beforeNotify` handlers |
| `:3304` | The browser client's own handler sets `notice.url = document.URL` before the app's |
| `:3354–3376` | The user agent, referrer and cookie defaults, with `notice.cgiData` merged over them: an explicit `undefined` keeps a key out |
| `:582`, `:660` | `sanitize`: a key whose value is `null` or `undefined` is left out of the JSON |

## Facts the slices established

- **Removing files changes the production stylesheet.** Tailwind generated DaisyUI's `.menu`, `.alert`, `.avatar` and `.indicator`, and the `.visible` and `.isolate` utilities, from words in the Cypress specs and docs; no template uses them. P1 commit 2 dropped those 48 rules.
- **Material 20.1.0 → 20.2.14** adds 48px touch-target tokens (buttons, icon buttons, FABs, checkboxes, radios, slide toggles) and two paginator tokens. **The Angular 21 build** drops Fancybox's `:-webkit-full-screen` rules, while the `:fullscreen` ones stay. Both changes show in P1 commit 7's stylesheet. Material 21.2.14 (commit 8) leaves the global stylesheet byte-identical.
- **Angular 21's control-flow migration also prunes `CommonModule`** from standalone components whose templates no longer need it, even when there is nothing to convert. In P1 it edited `fab-button.component.ts` and `order-created-by.component.ts`, and the edits were reverted (plan, *Changes after approval*).
- **A reify keeps the other platform's native binaries only for packages whose version does not change.** PS moved six, and the Mac's `npm install` fetches them again (design §3).
- **The real lock omits `@tailwindcss/oxide-wasm32-wasi`'s bundled children; a lock-only trial lists them.** So a trial lock differs from the real one in those six entries. From Angular 21 on, it also differs in the `peer` flag of the top-level `@emnapi/*` entries.

- **Tailwind 4 turns words in code and comments into DaisyUI rules.** In PH, `stack` and `__breadcrumbs` added 27 rules (`.stack*` ×17, `.breadcrumbs*` ×10), kept and listed at the handoff; comment words `tab`, `join` and `joined` added `.tab` and `.join` until reworded. Every PH check diffs the built stylesheet.
- **zone.js 0.15.1 throws the original rejection, not its `Uncaught (in promise)` wrapper.** `DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` defaults to true (`node_modules/zone.js/fesm2015/zone.js:2305`, `!== false`; `:2325–2326`), so a rejected object reaches `ErrorHandler` as itself and is reported as `NonErrorThrown`. The wrapper's message would hold the value as JSON (`readableObjectToString`, `:2296`): setting the flag to `false`, or a zone.js that changes the default, needs the reporter re-checked. `src/polyfills.ts:36` only mentions zone flags in a comment. A `Promise.reject()` typed at the console reaches no listener: its rejection is handled in the root zone (PH's scratch run).

## The temporary CLI (design G12)

`ng update <package>`, with `--migrate-only` too, checks the registry before it does anything. With `@angular/cli` 21.2.33:

| Where (in `node_modules/@angular/cli/`) | What |
| :-- | :-- |
| `src/commands/update/cli.js:158–163` | Unless `disableVersionCheck`, `checkCLIVersion` compares the installed CLI with the registry. When it is older, it logs "Installing a temporary Angular CLI versioned latest" and re-runs the command under `runTempBinary` |
| `src/commands/update/utilities/cli-version.js:134–172` | `runTempBinary`: it installs the package into a temporary directory, runs its bin with `NG_DISABLE_VERSION_CHECK=true`, and calls `cleanup()` in `finally` |
| `src/package-managers/package-manager.js:470–505` | The temporary directory goes under the project's `node_modules` (`angular-cli-tmp-packages-*`), and cleanup deletes it |
| `src/utilities/environment-options.js:47` | `disableVersionCheck` is `NG_DISABLE_VERSION_CHECK` parsed as true |

In P1 commit 7, the `@angular/core` migrations ran this way under `@angular/cli` 22.3.2. The temporary directory was `node_modules/angular-cli-tmp-packages-vnNgCk`, and npm's log is `~/.npm/_logs/2026-12-19T11_00_02_798Z-debug-0.log`. The migrations themselves came from the installed `@angular/core` 21.2.27.
