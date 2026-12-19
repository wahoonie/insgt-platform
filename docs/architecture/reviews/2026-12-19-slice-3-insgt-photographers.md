# Review record — legacy-photo-fix slice 3, insgt-photographers

**Design:** [legacy-photo-fix.md](../../plans/legacy-photo-fix.md) v2. **Plan:** [legacy-photo-fix-slice-3.md](../../plans/legacy-photo-fix-slice-3.md).
**Branch:** `fix/legacy-photo-utf8`. Base `f26a447`, reviewed `becf115` (`fix: encode image handler requests as UTF-8`).
**Review:** `predeploy-review-angular`, one round. Codex `codex-cli 0.178.0` ran in a detached worktree at `becf115` (`-s danger-full-access`). The read-only verification passed: the worktree was clean at `becf115`, and the repo's HEAD and status were unchanged.

## Diff

- **Added** `src/app/core/utils/encode-base64-utf8.ts`: the design's *Rules* helper, verbatim.
- **Changed** `src/app/shared/services/image_handler.service.ts`: imports the helper (`:5`), and `url()` encodes with it (`:48`) instead of `btoa`, with a two-line why-comment.

## Findings

**Blockers:** none.

**Should-fix:**

| # | Source | File:line | Finding | Disposition |
|---|---|---|---|---|
| R1 | claude+codex | `image_handler.service.ts:48` | Behaviour changed with no Cypress change (`predeploy-review-angular` §5) | **Out of scope.** The suite cannot log in: `cypress/support/e2e.ts` does not import `./commands`, so `settings.cy.ts` is red in its `beforeEach` on base and branch alike (evidence `08`). D3 accepts build plus a scripted check, which proves request preservation (B2, B3 round-trip) and that V2 serves the images (A1a). Follow-up in insgt-photographers: import the commands, then add an intercepted spec for an accented key. |

**Nits:** none in the diff.

## Checked and clean

- No NgRx, OnPush, subscription, timer, lazy-route provider or `ngsw-config.json` change.
- **API contract.** Unchanged: the app still consumes `s3Bucket`, `s3Key` and `s3Version` (`photo.pipe.ts:20-25`).
- **AB 723.** Untouched. No photographer template passes `watermark`. The overlay path is still exercised by B4's `watermark: true` half, byte-identical to the base.
- **Caching.** The service worker caches only same-origin assets. ASCII URLs are byte-identical (B4, 270/270), so CloudFront cache hits are unaffected.
- **Codex's open uncertainty**, whether the handler decodes UTF-8, is settled by A1a. On 2026-12-19 V2 returned `image/jpeg` for photos 263176 and 315070 at `xs` and `mls`, and 404 for the old `btoa` URL.

## Pre-existing, recorded only

These are in [legacy-photo-fix-codebase-notes.md](../legacy-photo-fix-codebase-notes.md):

- the PDF placeholder at `image_handler.service.ts:28-31` never applies;
- `injectSizeEdits` mutates the caller's `edits`;
- the Cypress commands are never registered.
