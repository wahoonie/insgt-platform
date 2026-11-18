# Runbook: CRMLS REcore slice 2 — HOA frequency, lease statuses, mapping defects

**Last updated:** 2026-11-18
**Repos, in order:** insgt-api (2a) → insgt-virtual-tour, insgt-ops, insgt-app → insgt-api (2b);
platform repo for the write-back
**Estimated duration:** ~15 min for 2a under maintenance mode; the three clients in any order; ~5 min
for 2b; one check after the first hourly import that starts after 2b
**Status:** Ready. Implemented and verified in development 2026-11-18; two review rounds per repo
(`docs/architecture/reviews/2026-11-18-slice-2-*.md`). Awaiting Dan's pushes and merges.

## Summary

Ships `docs/architecture/crmls-recore.md` v2, rules 4.9 and 4.10 and §9.

`listings.hoa_price` changes meaning from "a monthly amount" to "the fee per `hoa_frequency`". A
reader that does not know the frequency would print a yearly fee as "/mo.", so **nothing can store a
non-monthly fee until every reader is live**:

1. **insgt-api 2a** (`feat/hoa-frequency`): the column, every existing fee marked monthly, the field
   served everywhere, printed on the PDF and in the description facts. Saves still store monthly.
2. **insgt-virtual-tour, insgt-ops, insgt-app** (`feat/hoa-frequency` in each): print the period;
   the two forms gain a frequency select, which the API ignores until step 3.
3. **insgt-api 2b** (`fix/crmls-mapping-defects`): the API accepts the frequency; the import stores
   the CRMLS fee with its period and reads leases as For Rent and Rented; dead office and bedroom
   code removed.

| Branch | Base | Tip | Commits |
| :-- | :-- | :-- | --: |
| insgt-api `feat/hoa-frequency` | slice 1 `feat/crmls-recore-web-api` `c7675958` | `7888d69d` | 4 |
| insgt-api `fix/crmls-mapping-defects` | `feat/hoa-frequency` | `2436e690` | 6 more |
| insgt-virtual-tour `feat/hoa-frequency` | `main` | `8cfbe75` | 1 |
| insgt-ops `feat/hoa-frequency` | `main` | `52310978` | 1 |
| insgt-app `feat/hoa-frequency` | `main` | `9de1504` | 3 |

**Two migrations (2a). No config var. No Sidekiq change.**

## Before anything

1. **Slice 1 is deployed** and its runbook's 24-hour checks are done
   (`docs/runbooks/deploy-crmls-recore.md`). Both insgt-api branches are stacked on it: merging 2a
   merges slice 1 too.
2. **`master` has moved since slice 1 branched** (`2434635d`, the sessions rate-limit merge). Merge
   or rebase in the usual way; nothing in slice 2 touches the sessions code.

## Step 1 — insgt-api 2a

The 2a code cannot run without the column: Listing declares an enum on `hoa_frequency`, and Rails
raises "Undeclared attribute type for enum" on every Listing load until it exists. There is no
release phase, so maintenance mode closes the window, as in `deploy-listing-suppression.md`.

```bash
heroku maintenance:on -a insgtapi
git push heroku master            # after merging feat/hoa-frequency
heroku run rake db:migrate -a insgtapi
heroku run rails db:migrate:status -a insgtapi   # 20261118120000 and 20261118120001 up
heroku maintenance:off -a insgtapi
```

If the backfill raises "listings rows left with an hoa_price and no hoa_frequency", re-run
`db:migrate`; do not lift maintenance with fees unlabelled.

**Then reconcile and check** (closes the review's round 1 finding 3):

```bash
heroku run rails runner 'puts Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).update_all(hoa_frequency: 1); puts Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).count; puts Listing.group(:hoa_frequency).count.inspect' -a insgtapi
```

Expected: `0` rows updated, `0` left, every row with a fee `monthly` (dev: 2,250).

**Visible change: none.** Every fee is monthly and every reader prints it as before. Spot-check one
property website with an HOA fee: still `+$N HOA/mo.`

## Step 2 — the three clients, in any order

- **insgt-virtual-tour:** merge to `main`; Render deploys it. Spot-check: the same listing still
  reads `HOA/mo.`; one listing with `hoa_frequency` NULL (none exist until step 3) would read `HOA`.
- **insgt-ops:** merge to `main`, then `DEPLOY.md` (`npm run deploy:prod`, which invalidates
  CloudFront). Spot-check: the listing edit page shows "HOA fee" and an "HOA frequency" select.
- **insgt-app:** merge to `main`, then the README's manual procedure, including the CloudFront
  invalidation. Spot-check: the MLS dialog shows the select; a listing's summary reads "HOA monthly".

Until step 3, choosing Quarterly or Annually in either form saves as Monthly. That is intended;
do step 3 straight after the last client.

## Step 3 — insgt-api 2b

**Before the push**, count leases slice 1 has loaded as Sold. They are outside the hourly
selection and 2b does not reach them:

```bash
heroku run rails runner 'ids = []; MlsListing.where(organization_id: 70).where.not(data: nil).find_each { |row| data = row.data; data = JSON.parse(data) while data.is_a?(String); ids << row.listing_id if data["PropertyType"] == "Residential Lease" }; puts Listing.where(id: ids, listing_status_type: 3).pluck(:id).inspect' -a insgtapi
```

The payload is parsed in Ruby on purpose: `mls_listings.data` holds a JSON string, not a JSON
object (`json_typeof` is `string`), so `data->>'PropertyType'` is NULL on every row. Dev on
2026-11-18: `[]`.

If any come back, correct them to Rented with no event (decision 6), and paste the ids in the
deploy log below:

```bash
heroku run rails runner 'puts Listing.where(id: [<ids>], listing_status_type: 3).update_all(listing_status_type: 8)' -a insgtapi
```

Then merge `fix/crmls-mapping-defects` and push. No migration.

## After the first hourly import that started after 2b

A run's start is `created_at - duration`.

| Check | Expected |
| :-- | :-- |
| `Listing.find_active_imports_for(70).where.not(hoa_price: nil).count` | about 63% of the selection (dev: 409 + 6 of 651), up from about 1% |
| `Listing.find_active_imports_for(70).group(:hoa_frequency).count` | mostly monthly; dev: 387 monthly, 18 annually, 4 quarterly, plus the 6 typed |
| `Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).count` | the same as before 2b (fees typed with "No period") |
| `Listing.where(hoa_price: 0, hoa_frequency: [2, 3]).count` | 0 |
| Listing 2530 (dev: $441 annually, `show_hoa` on) | property website reads `+$441 HOA/yr.` |
| One monthly listing | `hoa_price` equals its payload's `AssociationFee`, rounded to the dollar |
| Order events | none from the load (no status moves in the replay) |
| Honeybadger check-in, ops@ inbox | arrives; no "Crmls Request Failure" |

## Rollback

**The readers are never rolled back while a quarterly or annual fee exists.**

- **2b:** revert the release. The API stops accepting the frequency and the import goes back to
  writing nil to `hoa_price` for the listings it selects. Fees outside the selection keep their
  period and stay correctly labelled by the 2a readers. Then:

  ```bash
  heroku run rails runner 'puts Listing.where(hoa_price: nil).where.not(hoa_frequency: nil).update_all(hoa_frequency: nil)' -a insgtapi
  ```

  A lease moved to Rented keeps status 8 and has left the hourly selection; an on-demand sync of it
  under the reverted code maps it to Sold and fires `listing_sold`, as slice 1 does to any let lease.
- **The clients:** only after `Listing.where(hoa_frequency: [2, 3]).count` is 0. List those rows
  and resolve each (clear the fee, or re-enter it as monthly) first.
- **2a:** after the clients. The column stays and is ignored. Do not roll back the backfill
  migration once 2b has run: its `down` clears every frequency.

## Open items

- **Commercial leases.** Only `'Residential Lease'` is read as a lease. Open question for Dan.
- **Clearing and retyping a fee in either form starts it again as Monthly.** Open question for Dan.
- insgt-virtual-tour was not checked against a live API in development; both partials are covered by
  rendered helper tests.

## Deploy log

_Empty until the deploy._
