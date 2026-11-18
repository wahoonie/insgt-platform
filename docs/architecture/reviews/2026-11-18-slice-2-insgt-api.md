# Review record — CRMLS REcore slice 2, insgt-api

**Date:** 2026-11-18
**Branches:** `feat/hoa-frequency` (2a, 4 commits) and `fix/crmls-mapping-defects` (2b, 7 more, final `f8689a0e`),
stacked on slice 1's `feat/crmls-recore-web-api` `c7675958`. Reviewed as `c7675958...HEAD`; slice 1
was reviewed on 2026-11-16 and is not re-reviewed here.
**Skill:** `predeploy-review-rails`, with the Codex step run on an rsync copy of the tree
**Rounds:** two. No finding remains open in this repo. The one review question (commercial leases)
was decided by Dan afterwards; see the last section.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `59e14505` | `2436e690`'s code at `11f63598` (the later rebuild changed two migration comments only) |
| Model, effort | `gpt-6-astra`, `max` | `gpt-6-astra`, `max` |
| Session header | matches the command | matches the command |
| Sandbox | `danger-full-access` on a copy without `.git`, `--skip-git-repo-check` | same |
| Time (UTC) | 18:15:41 → 18:21:38 | 18:35:36 → 18:39:31 |
| Commands, tokens | 42, 150,682 | 61, 130,233 |
| Copy and real tree after | unchanged | unchanged |

Effort was `max` because the diff adds a migration with a backfill, changes the meaning of a field
three other repos read, and decides when `listing_sold` fires.

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | claude+codex | should-fix | A fee above 32,767 raised `ActiveModel::RangeError` (500). Annual entry reaches it: the largest monthly fee in the data, $2,749, is $32,988 a year | **Fixed** in `689ecb9d`. `Listing#hoa_price_fits_column` on the cast value, so "3,900" still casts as it always has; request specs at 36,000 (422) and 32,767 (200). Both clients also refuse it |
| 2 | codex | should-fix | `update_listing_values` strips mapped values in place in mapping order, so a padded `AssociationFeeFrequency` dropped the fee and kept the period | **Fixed** in `9138dadf`. `hoa_fee` strips the frequency; loader-level spec with `" Quarterly "`. No stored payload is padded today |
| 3 | codex | should-fix | Rows written by old code between the backfill and the release would have a fee and no period | **Runbook step.** The release runs under maintenance mode, so web writes cannot land in the window; a Scheduler run that started before the push can only write a nil fee. The runbook still reconciles and checks the count before 2b |
| 4 | claude | nit | The new HOA code separated two pre-existing comments from the code they document in `listing.rb` | **Fixed** in `5e88ec8d` |
| 5 | claude | open question | Only `'Residential Lease'` is read as a lease; a `'Commercial Lease'` that closes would become Sold and fire `listing_sold` | **Decided by Dan:** any `PropertyType` ending in "Lease". `f8689a0e`, after the review |

## Round 2

| # | Source | Severity | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | — | No actionable findings. Fixes 1 and 2 correct and complete; disposition 3 sound | — |
| 2 | claude | should-fix | Both migration DEPLOY NOTEs and two commit messages said the migrations could run before the release with old code still serving. insgt-api has no release phase, and with the column missing Rails raises "Undeclared attribute type for enum" on every `Listing` load (`activerecord-8.1.4.1/lib/active_record/enum.rb:243`) | **Fixed** in `a76bee22`, `f5fe84f9`, `5e88ec8d`: comments and messages now give the maintenance-mode sequence. Found while writing the runbook; comment-only change, verified by diffing the tree against the reviewed tip |

## Checked and clean

N+1: the new field is a column on rows already loaded. No `ai_*` column touched. No Sidekiq, ENV
or Anthropic call change. The listing-description change is one facts line; the system prompt and
its Fair Housing rules are untouched. The PDF change is one price part; AB 723 disclosure paths
are untouched. Authorization unchanged: the enum validates inside the action, after
`user_authorized?`, and request specs cover 401 and another account's agent.

## Evidence

- Full suite at the reviewed tip: 2,296 examples, 0 failures (session run, and Codex's round 2 run
  on its copy). A later full run at `2436e690` was interrupted when the checkout was switched to
  `master` mid-run; the tree difference from the reviewed tip is two migration comments.
- Every fix went red first and has a deliberate break: strip removed, validation removed.
- 2b replay against the production sync: every expectation matched
  (`docs/architecture/crmls-recore-shift-memo-2026-11-18.md`).

## After the review (2026-11-18)

`f8689a0e` widens the lease rule to any `PropertyType` ending in "Lease" (finding 5). It was built
red-green, with the exact-match rule as its deliberate break (4 examples red), and is not reviewed by
Codex. The full suite was run on a copy of the tree because the checkout was on `master` in use:
2,299 examples, 0 failures. During one targeted run, `crmls_recore_spec.rb:280` failed once
and then passed 4 of 4; the test database is shared with the main checkout.

## Pre-deploy checklist

- [ ] Slice 1 deployed and its runbook's 24-hour checks done
- [ ] 2a: maintenance on, push, `db:migrate`, maintenance off
- [ ] Reconcile and check: no fee without a frequency
- [ ] insgt-virtual-tour, insgt-ops, insgt-app live
- [ ] Count leases slice 1 marked Sold; correct by hand
- [ ] 2b push
