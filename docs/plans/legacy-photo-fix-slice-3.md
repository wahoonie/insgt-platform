# Legacy photo fix — slice 3: insgt-photographers

**Design:** [legacy-photo-fix.md](legacy-photo-fix.md), version 1. Contract sections: *Rules*, *Unit tests* cases 1–3, *Delivery slices* row 3, and *Verification for each slice*.
**Repo:** `insgt-photographers`, branch `fix/legacy-photo-utf8`, base `f26a447` (`main` after the merge of `chore/image-handler-v2`). Write-back in `insgt-platform`, branch `docs/legacy-photo-fix-slice-3`, base `2d119c3`.
**Gates:** final handoff only (engineer, 2026-12-19).
**Classification:** visible values. Photographers start seeing thumbnails that render empty today. No foundation is touched, so the gate table calls for no plan review.

## Survey

All read on the base state.

| Fact | Evidence |
|---|---|
| The only `btoa` in the app | `git grep -n -E 'btoa\|atob' -- src` → `src/app/shared/services/image_handler.service.ts:45` alone |
| No raw photo pipe, so D2 does not apply here | `git grep -n -i 'raw' -- src` → only the comment at `src/app/users/store/headshot.service.ts:33-34` |
| No slice of the design has landed in any repo | `git grep -n -E 'encodeBase64Utf8\|TextEncoder' -- src` is empty in insgt-ops, insgt-app, insgt-disclosure-gallery and insgt-photographers |
| No codebase notes exist for this design | `ls docs/architecture \| grep legacy` is empty |
| Prior art for a pure helper | `src/app/core/utils/is-defined.ts`: one named export, imported by path (`@app/core/utils/is-defined`, `scheduler-order.dialog.ts:60`) |
| No unit runner | the `angular.json` architect targets are build, serve, extract-i18n, lint, cypress-run, cypress-open, ct and e2e |
| The Cypress suite cannot log in | `cypress/support/e2e.ts` does not import `./commands`, so `cy.login` is undefined (`settings.cy.ts` red in its `beforeEach`, 2026-12-19, before this slice) |
| Photographer screens that render photos | `scheduler-order.dialog.html:275-276`: the photo grid (`xs` tile background, `mls` lightbox link). Headshots: calendar `:240`, queue dialog `:22`, order dialog `:67`, settings index `:15` and edit `:17` |
| The keys of both test photos (dev restore, 2026-12-19) | 263176: `1c1d…721f/vía_altamira_3309_01810429d3a87642a3029ce90977f5eb_263176_original.jpg`; 315070: `e559…b011/rue_d’orleans_unit_332_3050_d34921a0bbf5821e173e69685c870346_315070_original.jpg`; both bucket `insgt`, `s3_version` nil |
| Assigned photographers (role 2) | `mqDbZykK` (2021-02-05): user 2. `zkBPOXq8` (2022-01-20): user 1740 |
| Both environments point at V2 | `environment.ts:36` and `environment.prod.ts:42` read `https://dxhvgtf1a26jy.cloudfront.net` since `87395d0` |

## Decisions

- **D3: build plus a scripted check** (engineer, 2026-12-19). No runner is added. The design's unit cases 1–3 become a Node harness outside the tree. It bundles the real `ImageHandler` with esbuild, stubbing only `@angular/core`'s `Injectable`, and runs on both the base and the branch.
- **Helper location:** `src/app/core/utils/encode-base64-utf8.ts`, named export `encodeBase64Utf8`, imported by path. This copies `is-defined.ts`. The file name is the function name in kebab-case (`angular-core` §6). Rejected: adding it to the `@app/shared` barrel, because the service is the only caller, and `ImageHandler` imports from `@app/shared` itself.
- **Body:** the design's *Rules* code, verbatim. One why-comment in the service says the handler decodes UTF-8 and `btoa` takes only Latin-1.
- **One commit** in insgt-photographers, as *Delivery slices* specifies.

## Coverage

Every value below is expected on the branch's end state, unless the row says otherwise.

| Row | Requirement | Proof | Type and rule |
|---|---|---|---|
| S1 | Helper exists and matches *Rules* | harness `B1`–`B3` pass, plus `npm run build:prod` exit 0 | check, D3 |
| S2 | `image_handler.service.ts:45` calls the helper; no other `btoa` caller | `git grep -n btoa -- src` → only the helper | check, D3 |
| B1 | ASCII: `encodeBase64Utf8(s) === btoa(s)` | harness | check, D3 |
| B2 | Photo 263176 at `thumb` → the design's case-2 value; `TextDecoder` returns the key | harness | check, D3 |
| B3 | Photo 315070's `’` key does not throw and round-trips | harness | check, D3 |
| B4 | Every ASCII URL is unchanged: base `ImageHandler.url` equals the branch's for 3 keys (UUID photo, `assets/missing.png`, a `.pdf`) × 15 sizes (none, all 13, unknown) × 2 watermark × 3 versions = 270 | harness | check, D3 and design *Verification* step 3 |
| A1a | The URLs the service builds for 263176 and 315070 (`xs`, `mls`) return `image/jpeg` from V2, and also from V1 | fetch of the harness URLs | check, design *Verification* step 2 |
| A1b | Photographers see the photos in production | post-deploy steps below | engineer, design *Verification* step 4 |
| C1 | Production build | `npm run build:prod` exit 0 | check, before-handoff |
| C2 | Lint | `npm run lint` exit 0 | check, before-handoff |
| C3 | Cypress for the touched screens | `cypress run --spec cypress/e2e/settings.cy.ts`. Expected **red** on base and branch alike (`cy.login is not a function`), recorded, not fixed | check, before-handoff; the fix is out of scope |

Rows: 2 scope items, 1 acceptance line split into A1a and A1b, 4 boundary cases, 3 checks.

**Red, on the base state:** run against the base `ImageHandler`, the harness must fail B1 (helper missing), B2 (value mismatch) and B3 (`InvalidCharacterError`). B4 compares base with base, so it passes trivially there. Its guard is the deliberate break.

**Deliberate breaks:** (1) the helper returns `btoa(text)`, so B2 and B3 go red; (2) the service drops `versionId` from the request object, so B4 goes red. Restore both.

## Commits

1. insgt-platform: `docs: plan legacy photo fix slice 3` (this file).
2. insgt-photographers: `fix: encode image handler requests as UTF-8`.
3. insgt-platform: write-back. Design v2 (D3 resolved, slice 3 status), the new `legacy-photo-fix-codebase-notes.md`, and the review record.

## Post-deploy verification

These expectations were reasoned from *Rules* before any code was written.

1. Photo 263176 at `thumb` builds the design's case-2 path exactly.
2. Photo 263176 at `xs` builds the **same** path as at `thumb`: both sizes are width 300, so the request JSON is identical.
3. Photo 315070 builds a URL without throwing, and V2 answers `image/jpeg`.
4. A UUID (ASCII) photo's URL is byte-identical to the one the pre-fix bundle built, so CloudFront serves it from cache.
5. The old `btoa` URL for 263176 still fails on V2, with 404 `NoSuchKey`. V2 answers a missing key with 404, not 500 (API validation, 2026-12-19).

In production, as photographer user 2 (or through impersonation), open the scheduler on 2021-02-05 and open order `mqDbZykK`. Every tile in the photo grid loads. The Network panel shows `dxhvgtf1a26jy.cloudfront.net` requests at 200 `image/jpeg` and no 404s. Repeat as user 1740 on 2022-01-20, order `zkBPOXq8`. Before the fix this dialog's photo pipe threw `InvalidCharacterError`.

## Risks

- **A dialog that crashed may now render.** Today the `’` key throws inside the template pipe. After the fix it renders, and nothing else depends on that throw.
- **Browser support.** `TextEncoder` was not looked up in this session (*Unverified*). The app already targets ES2022, which postdates `TextEncoder`.
- **No cache effects.** The service worker does not cache cross-origin images (`ngsw-config.json` has only same-origin asset groups), and every fixed URL is a path that has never been requested.

## Unverified

- `TextEncoder` support across the app's browser targets.
- How the dialog behaves end to end on the two affected orders. The Cypress suite cannot log in, so that is left to A1b.
