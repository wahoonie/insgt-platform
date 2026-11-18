# Review record — CRMLS REcore slice 2, insgt-app

**Date:** 2026-11-18
**Branch:** `feat/hoa-frequency`, three commits off `main`, final `78fda41` (reviewed through `9de1504`)
**Skill:** `predeploy-review-angular`, with the Codex step run on an rsync copy of the tree
**Rounds:** two. The round-2 finding was decided by Dan and fixed afterwards.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `0a6fa54` | `9de1504` |
| Model, effort | `gpt-6-astra`, `high` | `gpt-6-astra`, `high` |
| Session header | matches the command | matches the command |
| Sandbox | `danger-full-access` on a copy without `.git` or `node_modules` | same |
| Time (UTC) | 18:25:40 → 18:28:13 | 18:41:18 → 18:42:44 |
| Commands, tokens | 15, 144,787 | 12, 66,475 |
| Copy and real tree after | unchanged | unchanged |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | Editing an existing fee invented a Monthly period | **Fixed**, same rule as insgt-ops. Vitest and Cypress |
| 2 | claude+codex | should-fix | Each form rebuild added a fee subscription that lived until the dialog closed, and the comment said otherwise | **Fixed.** The dialog holds the subscription, ends it before the next, and the callback uses the controls captured for its own form |
| 3 | codex | should-fix | The dialog let through a fee the API rejects | **Fixed.** `Validators.max(HOA_PRICE_MAXIMUM)`, message "The HOA fee must be $32,767 or less."; Cypress asserts the error dialog and no PUT |
| 4 | codex | should-fix | `seed.hoaPrice \|\| null` clears a stored zero fee on save | **Not taken.** Pre-existing; the import treats zero as no fee, and a stored zero prints "+$0 HOA" |
| 5 | codex | should-fix | Cypress does not round-trip through the API | **Partly fixed:** cleared fee visibly clears the select; a failed save keeps the chosen period. **Not taken:** real-API writes. The dev database is a production restore; persistence is in insgt-api's request specs |
| 6 | claude | should-fix | No error-state Cypress case | **Fixed**, the failed-save case above |

## Round 2

| # | Source | Severity | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | Backspacing a fee to empty and typing a new one comes back Monthly, so an annual fee re-entered that way is saved monthly unless the person changes the select | **Decided by Dan: fixed after the review.** The rule the engineer approved: a cleared fee clears its period and a new fee starts Monthly. The select shows Monthly beside the fee before saving. Changing it means remembering the period across an empty field, in both forms |

## Evidence

- Vitest `hoa-frequency.model.spec.ts`: 14 passed. `ng build` clean. `ng lint` unchanged at 77
  pre-existing problems, none in the touched files.
- Cypress `listing-hoa-frequency.cy.ts`: 9 of 9. Deliberate breaks: the edit rule (1 red) and the
  maximum (1 red, after a build gate; the first attempt ran against a rebuilding dev server).

## After the review (2026-11-18)

Final commit `78fda41`. Not reviewed by Codex; built red-green with deliberate breaks.

- **The period is remembered across an empty fee field** (round 2 finding 1, Dan's decision).
  Same rule and helpers as insgt-ops, plus `asHoaFrequency` to read the shared select's `"null"`.
  Break: always Monthly on retype (Vitest 1 red, Cypress 2 red).
- **Layout** (Dan's request): the three prices on one row, the HOA fee and frequency on a row of
  their own, beds and baths below. Dan set the final columns himself while the session was running;
  they were committed as he left them, and a Cypress case asserts the rows.
- Vitest 17 passed in the new spec; `ng build` clean; lint unchanged at 77 pre-existing problems;
  Cypress 12 of 12.

## Pre-deploy checklist

- [ ] After insgt-api 2a; before insgt-api 2b
- [ ] PWA: users on an open tab see the old labels until they accept the refresh. Their saves send
      no `hoaFrequency` key and are stored monthly
