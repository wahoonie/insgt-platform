# Runbook: CRMLS REcore slice 2 — HOA frequency, lease statuses, mapping defects

**Last updated:** 2026-12-01
**Repos, in order:** insgt-api push 1 (slice 1 + 2a) → insgt-virtual-tour, insgt-ops, insgt-app →
insgt-api push 2 (2b); platform repo for the write-back
**Estimated duration:** one working day. ~15 min for push 1 under maintenance mode; up to an hour
until the first hourly import after it; the three clients in any order; ~5 min for push 2; one check
after the first hourly import that starts after push 2
**Status:** Deployed 2026-12-01: push 1 is Heroku v686, push 2 is v687 (deploy log below). Slice 1's
24-hour checks are due 2026-12-02 from 11:53 UTC. Implemented and verified in development
2026-11-18; two review rounds per repo (`docs/architecture/reviews/2026-11-18-slice-2-*.md`). Order
rewritten 2026-11-30: slice 1 and 2a share push 1, and the 24-hour wait after slice 1 is gone.

## The order

This runbook holds the order for slice 1 and slice 2 together. 2b fixes a defect slice 1 introduces
(an on-demand sync of a let lease writes Sold and fires `listing_sold`), so slice 2 follows slice 1
the same day instead of after slice 1's 24-hour checks.

| # | What | Where |
| :-- | :-- | :-- |
| 0 | Slice 1's preparation: config vars, allowlist, before numbers | `deploy-crmls-recore.md`, Before push 1 |
| 1 | Push 1: slice 1 + 2a, under maintenance mode | Step 1 below |
| — | Gate: the first hourly import after push 1 passes slice 1's checks | `deploy-crmls-recore.md` |
| 2 | insgt-virtual-tour, insgt-ops, insgt-app, any order | Step 2 below |
| 3 | Lease count, then push 2: 2b | Step 3 below |
| 4 | The first hourly import after push 2 | Below step 3 |
| 5 | Slice 1's 24-hour checks, 24 h after push 1 | `deploy-crmls-recore.md` |

**One rule cannot move: all three clients are live before push 2.** The gate is a choice: it costs at
most an hour and keeps rollback to one release revert while slice 1 is most likely to fail. Once 2b
stores a quarterly or annual fee, the clients cannot roll back until those fees are resolved, and 2b
has to be reverted first.

## Summary

Ships `docs/architecture/crmls-recore.md` v2, rules 4.9 and 4.10 and §9.

`listings.hoa_price` changes meaning from "a monthly amount" to "the fee per `hoa_frequency`". A
reader that does not know the frequency would print a yearly fee as "/mo.", so **nothing can store a
non-monthly fee until every reader is live**:

1. **insgt-api 2a** (push 1, with slice 1): the column, every existing fee marked monthly, the field
   served everywhere, printed on the PDF and in the description facts. Saves still store monthly.
2. **insgt-virtual-tour, insgt-ops, insgt-app** (`feat/hoa-frequency` in each): print the period;
   the two forms gain a frequency select, which the API ignores until step 3.
3. **insgt-api 2b** (push 2): the API accepts the frequency; the import stores the CRMLS fee with its
   period and reads leases as For Rent and Rented; dead office and bedroom code removed.

| Branch | Base | Tip | Commits | Ships in |
| :-- | :-- | :-- | :-- | :-- |
| insgt-api `feat/crmls-recore-web-api` (slice 1) | `master` `24309546` | `c7675958` | 13 | push 1 |
| insgt-api `feat/hoa-frequency` (2a) | `c7675958` | `7888d69d` | 4 | push 1 |
| insgt-api `fix/crmls-mapping-defects` (2b) | `7888d69d` | `82343285` | 7, plus a merge of `master` at `e4cbd16a` | push 2 |
| insgt-virtual-tour `feat/hoa-frequency` | `main` | `b243baf` | 1, plus a merge of `main` and the websocket-driver 0.9.1 lock bump | step 2 |
| insgt-ops `feat/hoa-frequency` | `main` | `f175a20a` | 1 | step 2 |
| insgt-app `feat/hoa-frequency` | `main` | `78fda41` | 3 | step 2 |

The three insgt-api branches fold into `feat/crmls-recore-web-api` as they ship: 2a at step 1, 2b at
step 3.

**Two migrations (2a, push 1). Slice 1 adds two config vars; slice 2 adds none. No Sidekiq change.**

## Before anything

1. **Slice 1's preparation is done:** `deploy-crmls-recore.md`, Before push 1. Config vars set,
   allowlist confirmed, RETS vars left in place, before numbers recorded.
2. **`master` has moved since slice 1 branched** (now `e4cbd16a`). Merge in the usual way.
   `listings_controller.rb` and `listings_helper.rb` changed on both sides, and `82343285` merged
   the same pair without a conflict.
3. **insgt-virtual-tour `main` has moved too:** five commits past the branch (puma 7.2,
   websocket-driver 0.9.1, erb 6.0.7). The branch's `fix: websocket patch` is the same lock change
   as `main`'s `b55bd2a`, line for line, and nothing else overlaps.

## Step 1 — push 1: slice 1 + 2a

Fold 2a into the slice 1 branch:

```bash
cd apps/insgt-api
git checkout feat/crmls-recore-web-api
git merge feat/hoa-frequency          # fast-forward to 7888d69d
git branch -d feat/hoa-frequency
```

Then merge `feat/crmls-recore-web-api` into `master` in the usual way.

The 2a code cannot run without the column: Listing declares an enum on `hoa_frequency`, and Rails
raises "Undeclared attribute type for enum" on every Listing load until it exists. There is no
release phase, so maintenance mode closes the window, as in `deploy-listing-suppression.md`.
**Start just after an hourly import has finished,** so the next one cannot start between the push
and the migration.

```bash
heroku maintenance:on -a insgtapi
git push heroku master            # after merging feat/crmls-recore-web-api
heroku run rake db:migrate -a insgtapi
heroku run rails db:migrate:status -a insgtapi   # 20261118120000 and 20261118120001 up
heroku maintenance:off -a insgtapi
```

Recorded 2026-12-01:
```
  === ⬢ insgtapi Releases - Current: v686

  v      description                                                     user                                  created_at
 ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  v686   Deploy fa12c617                                                 ops@insightphotos.net                 2026/12/01 06:52:49 -0500 (~ 3m ago)
```

Note the release time; slice 1's checks key off the first hourly import that starts after it.

If the backfill raises "listings rows left with an hoa_price and no hoa_frequency", re-run
`db:migrate`; do not lift maintenance with fees unlabelled.

**Then reconcile and check** (closes the review's round 1 finding 3):

```bash
heroku run rails runner 'puts Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).update_all(hoa_frequency: 1); puts Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).count; puts Listing.group(:hoa_frequency).count.inspect' -a insgtapi
```

Expected: `0` rows updated, `0` left, every row with a fee `monthly` (dev: 2,250).

Recorded 2026-12-01:
```
  {nil => 6662, "monthly" => 2250}
```

**Visible change:** slice 1's, listed in `crmls-recore-shift-memo-2026-11-16.md`. None from 2a:
every fee is monthly and every reader prints it as before. Spot-check one property website with an
HOA fee: still `+$N HOA/mo.`

### Gate

Wait for the first hourly import that starts after push 1, and run the checks in
`deploy-crmls-recore.md`, "After the first hourly import that started after push 1". Every one
passes before step 2. If one fails, roll push 1 back by that runbook and stop: up to here, the
rollback is one release revert.

## Step 2 — the three clients, in any order

- **insgt-virtual-tour:** merge to `main`; Render deploys it. Spot-check: the same listing still
  reads `HOA/mo.`; one listing with `hoa_frequency` NULL (none exist until step 3) would read `HOA`.
- **insgt-ops:** merge to `main`, then `DEPLOY.md` (`npm run deploy:prod`, which invalidates
  CloudFront). Spot-check: the listing edit page has Price per sqft on the price row and "HOA fee"
  beside an "HOA frequency" select on the next.
- **insgt-app:** merge to `main`, then the README's manual procedure, including the CloudFront
  invalidation. Spot-check: the MLS dialog has the HOA fee and frequency on a row of their own; a
  listing's summary reads "HOA monthly".

Until step 3, choosing Quarterly or Annually in either form saves as Monthly. That is intended;
do step 3 straight after the last client.

## Step 3 — push 2: 2b

**Before the push**, count leases slice 1 has loaded as Sold since push 1. They are outside the
hourly selection and 2b does not reach them:

```bash
heroku run rails runner 'ids = []; MlsListing.where(organization_id: 70).where.not(data: nil).find_each { |row| data = row.data; data = JSON.parse(data) while data.is_a?(String); ids << row.listing_id if data["PropertyType"].to_s.strip.end_with?("Lease") }; puts Listing.where(id: ids, listing_status_type: 3).pluck(:id).inspect' -a insgtapi
```

Recorded 2026-12-01:
```
  [] 
```

The payload is parsed in Ruby on purpose: `mls_listings.data` holds a JSON string, not a JSON
object (`json_typeof` is `string`), so `data->>'PropertyType'` is NULL on every row. Any type ending
in "Lease" counts, as in `CrmlsTransform#lease?`. Dev on 2026-11-18: `[]`. In production, expect
`[]` unless someone synced a let lease from insgt-ops since push 1.

If any come back, correct them to Rented with no event (decision 6), and paste the ids in the
deploy log below:

```bash
heroku run rails runner 'puts Listing.where(id: [<ids>], listing_status_type: 3).update_all(listing_status_type: 8)' -a insgtapi
```

Then fold 2b into the slice 1 branch:

```bash
cd apps/insgt-api
git checkout feat/crmls-recore-web-api
git merge fix/crmls-mapping-defects   # fast-forward to 82343285
git branch -d fix/crmls-mapping-defects
```

Merge `feat/crmls-recore-web-api` into `master` and push to Heroku in the usual way. No migration and
no maintenance mode.

## After the first hourly import that started after push 2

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

Recorded 2026-12-01:
```
  Confirmed listing 2530 shows $441 annually
  Confirmed one monthly listing equals the association fee: 26977, $555 monthly, payload "555" Monthly
  Order events: none (0 listing_sold or listing_pending logs since 12:46 UTC)
  ops@inbox - no errors reported
  Honeybadger checkin - successful
```

The import checked was a manual `heroku run rake import_listings` at 12:46 UTC, two minutes after
push 2, not a scheduled run. It is the same task, Honeybadger check-in included.

```
  ➜  insgt-api git:(master) heroku run rake import_listings --app insgtapi
Running rake import_listings on ⬢ insgtapi... up, run.7723
W, [2026-12-01T12:46:26.667281 #2]  WARN -- : Generating image variants require the image_processing gem. Please add `gem "image_processing", "~> 1.2"` to your Gemfile or set `config.active_storage.variant_processor = :disabled`.
➜  insgt-api git:(master) heroku run console -a insgtapi
Running console on ⬢ insgtapi... up, run.4253
W, [2026-12-01T12:47:29.166641 #2]  WARN -- : Generating image variants require the image_processing gem. Please add `gem "image_processing", "~> 1.2"` to your Gemfile or set `config.active_storage.variant_processor = :disabled`.
Loading production environment (Rails 8.1.4.1)
insight-app(prod):001> Listing.find_active_imports_for(70).where.not(hoa_price: nil).count
=> 407
insight-app(prod):002> Listing.find_active_imports_for(70).group(:hoa_frequency).count
=> {nil => 234, "monthly" => 386, "annually" => 18, "quarterly" => 3}
insight-app(prod):003> Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).count
=> 0
insight-app(prod):004> Listing.where(hoa_price: 0, hoa_frequency: [2, 3]).count
=> 0
➜  insgt-api git:(master) heroku run console -a insgtapi
Running console on ⬢ insgtapi... up, run.1602
W, [2026-12-01T13:16:59.765390 #2]  WARN -- : Generating image variants require the image_processing gem. Please add `gem "image_processing", "~> 1.2"` to your Gemfile or set `config.active_storage.variant_processor = :disabled`.
Loading production environment (Rails 8.1.4.1)
insight-app(prod):001> listing = Listing.find(26977); data = MlsListing.find_by(listing_id: 26977, organization_id: 70).data; data = JSON.parse(data) while data.is_a?(String); [listing.hoa_price, listing.hoa_frequency, data["AssociationFee"], data["AssociationFeeFrequency"]]
=> [555, "monthly", "555", "Monthly"]
insight-app(prod):002> OrderLog.where(order_event_id: OrderEvent.where(tag: %w[listing_sold listing_pending]).select(:id)).where("created_at >= ?", Time.utc(2026, 12, 1, 12, 46)).count
=> 0
```

Slice 1's 24-hour checks are still due 24 h after push 1 (`deploy-crmls-recore.md`).

## Rollback

**The readers are never rolled back while a quarterly or annual fee exists.**

- **2b (push 2):** revert the release. The API stops accepting the frequency and the import goes
  back to writing nil to `hoa_price` for the listings it selects. Fees outside the selection keep
  their period and stay correctly labelled by the 2a readers. Then:

  ```bash
  heroku run rails runner 'puts Listing.where(hoa_price: nil).where.not(hoa_frequency: nil).update_all(hoa_frequency: nil)' -a insgtapi
  ```

  A lease moved to Rented keeps status 8 and has left the hourly selection; an on-demand sync of it
  under the reverted code maps it to Sold and fires `listing_sold`, as slice 1 does to any let lease.
- **The clients:** only after `Listing.where(hoa_frequency: [2, 3]).count` is 0. List those rows
  and resolve each (clear the fee, or re-enter it as monthly) first.
- **Push 1 (slice 1 + 2a):** after the clients, by the rollback in `deploy-crmls-recore.md`. One
  release revert takes both. The column stays and is ignored. Do not roll back the backfill
  migration once 2b has run: its `down` clears every frequency.

## Open items

- insgt-virtual-tour was not checked against a live API in development; both partials are covered by
  rendered helper tests.

## Deploy log

All times 2026-12-01 UTC. The client times are merges to `main`, not deploys.

| Time | Step | Record |
| :-- | :-- | :-- |
| 11:52 | Push 1: slice 1 + 2a | Heroku v686, `fa12c617`: the merge `c8719b25` of `feat/crmls-recore-web-api` at `7888d69d`, plus one docs commit |
| 12:21 | insgt-virtual-tour | `feat/hoa-frequency` merged, `7a319dd` |
| 12:26 | insgt-ops | `feat/hoa-frequency` merged, `9e98c73e` |
| 12:29 | insgt-app | `feat/hoa-frequency` merged, `a98e99a` |
| before push 2 | Lease count | `[]`; nothing to correct |
| 12:44 | Push 2: 2b | Heroku v687, `c414bfbc`: the merge of `feat/crmls-recore-web-api` at `a241e44f`. That is `82343285` plus one commit this runbook does not list, `a241e44f` (strong_migrations `target_version` to Postgres 18; initializer only, no migration) |
| 12:46 | Import after push 2 | Manual `rake import_listings` (run.7723); every check passed |
| 13:17 | Fee and order-event checks | run.1602; listing 26977 matches its payload; 0 order events |
| 2026-12-02 11:53 | Slice 1's 24-hour checks due | `deploy-crmls-recore.md` |
