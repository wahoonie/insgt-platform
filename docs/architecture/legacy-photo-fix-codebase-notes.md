# Legacy photo fix — codebase notes

The `file:line` map for [legacy-photo-fix.md](../plans/legacy-photo-fix.md). Every entry names the slice that established it.

## insgt-photographers (slice 3, 2026-12-19)

| File:line | What it is | Slice |
|---|---|---|
| `src/app/core/utils/encode-base64-utf8.ts:1` | `encodeBase64Utf8`, the design's *Rules* helper, verbatim. Imported by path, like `core/utils/is-defined.ts` | 3 |
| `src/app/shared/services/image_handler.service.ts:5` | Imports the helper | 3 |
| `src/app/shared/services/image_handler.service.ts:48` | `ImageHandler.url` returns `${imageHandlerEndpoint}/${encodeBase64Utf8(request)}`; it was `btoa(request)` at `:45` | 3 |
| `src/app/shared/pipes/photo.pipe.ts:12` | `ImageHandlerUrlPipe` (`appImageUrl`), the only caller of `ImageHandler.url`. Unchanged | survey |
| `src/app/scheduler/order/scheduler-order.dialog.html:275-276` | The photo grid that renders legacy photos: an `xs` tile background and an `mls` lightbox link | survey |
| `src/environments/environment.ts:36`, `environment.prod.ts:42` | `imageHandlerEndpoint` is V2 (`dxhvgtf1a26jy.cloudfront.net`) since `87395d0` | survey |

Pre-existing behaviour, not changed by slice 3:

- **The PDF placeholder never applies.** `image_handler.service.ts:28-31` spreads `options` over `{ bucket, key }`, so the placeholder is always overwritten.
- **The caller's `edits` is mutated.** `injectSizeEdits` writes `size: 'base'` into the object it is given.
- **The Cypress suite cannot log in.** `cypress/support/e2e.ts` never imports `./commands`, so every `cy.login` fails.

## Verification harness (slice 3)

There is no unit runner in photographers (D3). The harness lives outside every repo, at `/tmp/slice-legacy-photo-fix-slice-3/harness/`, backed up to `~/.claude/slice-backups/legacy-photo-fix-slice-3/`.

- `build.mjs` bundles a given `image_handler.service.ts` with the repo's esbuild and tsconfig paths. `@angular/core` is aliased to a no-op `Injectable`.
- `check.mjs <candidate> <base>` runs design cases 1–3 (B1–B3) and the 270-URL ASCII matrix (B4).

A slice for another repo can reuse `check.mjs` against its own `ImageHandler`. Its sizes map and request shape must match photographers', so compare them first.
