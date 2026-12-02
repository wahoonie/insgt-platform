# Review record — CRMLS REcore slice 2, insgt-ops

**Date:** 2026-11-18
**Branch:** `feat/hoa-frequency`, one commit off `main`, final `f175a20a` (reviewed through `52310978`)
**Skill:** `predeploy-review-angular`, with the Codex step run on an rsync copy of the tree
**Rounds:** two. One round-2 finding fixed in place; the other was decided by Dan and fixed afterwards.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `d91900dd` | `3b07b426` |
| Model, effort | `gpt-6-astra`, `high` | `gpt-6-astra`, `high` |
| Session header | matches the command | matches the command |
| Sandbox | `danger-full-access` on a copy without `.git` or `node_modules` | same |
| Time (UTC) | 18:22:18 → 18:24:46 | 18:39:44 → 18:41:18 |
| Commands, tokens | 16, 75,308 | 13, 55,961 |
| Copy and real tree after | unchanged (the tree's `package-lock.json` drift predates the slice) | unchanged |

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | Editing an existing fee whose period was "No period" set it to Monthly | **Fixed.** `hoaFrequencyForFee(previousFee, fee, frequency)`: Monthly only for a new fee; an edited fee keeps its period. Vitest and Cypress |
| 2 | codex | should-fix | The form let through a fee the API rejects | **Fixed.** `Validators.max(HOA_PRICE_MAXIMUM)` with an inline error; Cypress asserts no PUT |
| 3 | codex | should-fix | Cypress stubs every save | **Partly fixed:** sync-on case (both controls disabled, both keys omitted, turning sync off keeps Annually); cleared fee asserts the body; header comment corrected. **Not taken:** real-API round trips. `angular-core` §7 requires stubs; persistence is in insgt-api's request specs |
| 4 | codex | nit | `hoaPrice` typed without `null` | **Not taken.** Pre-existing |
| 5 | claude | nit | The fee subscription has no cleanup | **Already-intentional.** Matches the legacy component's existing `syncWithMls` subscription; nothing outside the component holds it |

## Round 2

| # | Source | Severity | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | The period-only clear case did not assert the fee stays in the body | **Fixed** in `52310978`: asserts `hoaPrice` 3900 in the body and on screen |
| 2 | codex (insgt-app run) | should-fix | Backspacing a fee to empty and typing a new one comes back Monthly | **Decided by Dan: fixed after the review.** Applies here too. It is the approved rule (a cleared fee clears its period; a new fee starts Monthly), shown in the select before saving |

## Evidence

- Vitest: 623 passed. `ng build` clean. ESLint clean on the touched files.
- Cypress `listings/listing-hoa-frequency.cy.ts`: 8 of 8. Deliberate breaks: the edit rule (Vitest
  2 red, Cypress 1 red) and the maximum (Cypress 1 red).

## After the review (2026-11-18)

Final commit `f175a20a`. Not reviewed by Codex; built red-green with deliberate breaks.

- **The period is remembered across an empty fee field** (round 2 finding 2, Dan's decision).
  `hoaPeriodBeforeClearing` keeps the period a fee had when it was cleared; typing a fee again
  restores it, "No period" included. Break: always Monthly on retype (Vitest 1 red, Cypress 2 red).
- **Layout** (Dan's request): Price per sqft moved up to the price row; the HOA fee and frequency
  share the second row with Sale status and Property type. A Cypress case asserts both rows.
- Vitest 625 passed; `ng build` clean; ESLint clean on the touched files; Cypress 11 of 11.

## Pre-deploy checklist

- [ ] After insgt-api 2a; before insgt-api 2b
- [ ] `DEPLOY.md` procedure, including the CloudFront invalidation
