# CRMLS REcore — slice 2 shift memo

Generated 2026-11-18 against `insgt_api_development`, synced from production that morning. The
engineer confirmed the counts are production's as of the sync. It answers one question: when the
CRMLS import starts storing the HOA fee with its frequency and reading leases as leases (slice 2,
part 2b), which values a person reads change, and by how much.

## How it was measured

One transaction, rolled back at the end, over every listing the hourly import selects
(`Listing.find_active_imports_for(70)`, 651 listings), with order events, mail and Sidekiq stubbed:

1. **Before.** `hoa_price`, `hoa_frequency`, `listing_status_type` and `show_hoa` per listing, every
   `listing_rooms` row and every feature row, with part 2a's migrations already applied (every
   existing fee monthly).
2. **After.** `Crmls.load_listings` with the 2b code. The load reads the stored payloads only, so no
   REcore request was made.
3. Compared per listing. The database was checked unchanged afterwards.

The replay ran at insgt-api `59e14505`, before the review's two fixes. Neither moves a value here:
no stored payload has a padded frequency (the frequency values are exactly `Monthly`, `Quarterly`,
`Annually` and blank), and the new 422 applies to form saves, not to the import.

Expected values were written into the plan before the code existed and recounted after the
production sync; every one matched.

## What moves

| Value | Listings | Direction |
| :-- | --: | :-- |
| `hoa_price` and `hoa_frequency` | 409 | nil → the fee as stated: 387 monthly, 18 annually, 4 quarterly |
| everything else | 0 | — |

| Check | Expected | Actual |
| :-- | --: | --: |
| Listings selected | 651 | 651 |
| Gain a fee | 409 | 409 |
| — found by REcore today / reading a stale payload | 49 / 360 | 49 / 360 |
| — `show_hoa` on, so shown on the property website | 157 | 157 |
| Fee above zero left nil (blank frequency) | 4 | 4 |
| Typed fees kept (row has no payload) | 6, all monthly | 6, all monthly |
| Listings that lose a fee | 0 | 0 |
| Largest fee written | 2,449 | 2,449 |
| Annual and quarterly fees written undivided | 22 of 22 | 22 of 22 |
| Fees with cents: `297.20`, `427.50`, `631.22` | 297, 428, 631 | 297, 428, 631 |
| `listing_status_type` moves | 0 | 0 |
| `listing_rooms` and feature rows changed | 0 | 0 |
| Order events | 0 | 0 |

Monthly fees run from $6 to $2,449, median $300.

### Who sees them

**Every one of the 157 new fees that will show on a property website belongs to a listing REcore no
longer finds.** Those listings read the payload they last had under RETS, are still "For Sale" or
"Pending" in our data, and are in the hourly selection only because sync was never turned off
(design §7). The 49 listings REcore still finds all have `show_hoa` off; their fee reaches insgt-ops,
the agent's dashboard and the listing description, not the public page.

### The 22 fees that are not monthly

These are the listings whose fee would have been wrong by a factor of 3 or 12 under a "/mo." label.

| Listing | Fee | Period | `show_hoa` | REcore finds it |
| --: | --: | :-- | :-- | :-- |
| 2530 | 441 | annually | on | no |
| 2771 | 754 | annually | on | no |
| 2821 | 28 | annually | on | no |
| 2843 | 600 | annually | on | no |
| 3070 | 600 | annually | on | no |
| 3257 | 1,400 | annually | on | no |
| 4710 | 400 | annually | on | no |
| 6647 | 120 | annually | on | no |
| 7217 | 50 | annually | on | no |
| 7780 | 540 | annually | on | no |
| 8794 | 345 | annually | off | no |
| 20839 | 560 | annually | off | no |
| 24568 | 225 | annually | off | no |
| 26090 | 600 | annually | off | no |
| 26186 | 460 | annually | off | no |
| 26264 | 455 | annually | off | no |
| 26777 | 1,075 | annually | off | yes |
| 26858 | 210 | annually | off | yes |
| 4343 | 162 | quarterly | on | no |
| 8140 | 88 | quarterly | off | no |
| 23611 | 355 | quarterly | off | no |
| 26919 | 165 | quarterly | off | yes |

## Leases (the second cohort)

| | Listings |
| :-- | --: |
| Stored payloads whose `PropertyType` is `'Residential Lease'` | 0 |
| Of those, at Sold (3) and to be corrected by hand to Rented (runbook) | 0 |
| Selected listings whose status moves under the lease rule | 0 |

None today, because no lease has been synced: slice 1 is not deployed, and RETS never returned
leases. After slice 1 deploys, an on-demand sync of a let lease writes Sold and fires
`listing_sold` until 2b ships. The runbook counts those rows just before the 2b release.

Of the 121 listings we hold as For Rent, REcore finds 84: 81 already let (`Closed`), 3 `Active`.
None is in the hourly selection. Synced after 2b, the 81 read Rented and the 3 read For Rent.

## Part 2a

Part 2a moves no visible value. After its backfill every stored fee is monthly (2,250 rows), and
every reader prints "/mo." for a monthly fee exactly as before.

## What this memo does not show

- Values after the date of the sync. The runbook's pre-release count is the guard.
- Fees typed into the edit forms after the release; those are whatever the person enters.
