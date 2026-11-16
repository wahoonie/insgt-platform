# CRMLS REcore — shift memo

Generated 2026-11-16 against `insgt_api_development` (restore of 2026-11-09), insgt-api
`feat/crmls-recore-web-api` at `8515f289`. It answers one question: when the CRMLS import moves from
RETS to REcore, which listing values that a person reads change, and by how much.

## How it was measured

One transaction, rolled back at the end, over every listing the hourly import selects
(`Listing.find_active_imports_for(70)`, 655 listings):

1. **Before.** A fresh RETS extract with `master`'s importer, then `master`'s loader. This is today's
   MLS state under the old transport, so a week of real MLS changes since the restore is not
   counted as a shift.
2. **After.** A REcore extract and load with the branch's code.
3. Every column `CrmlsFeed` maps, the feature rows and `accounts.mls_number` were compared per
   listing.

Order events, mail, Sidekiq and geocoding were stubbed. The database was checked unchanged
afterwards.

## Population

| | Listings |
| :-- | --: |
| Selected by the hourly import | 655 |
| Found by RETS | 72 |
| Found by REcore | 73 |
| Found by both | 71 |
| Found by RETS only | 1 (`260025584SD`, Active in RETS; unexplained) |
| Found by REcore only | 2 (`SW20203643`, `NDP2000204`; both closed in November 2020) |
| Not found by either | 581 |
| Listings with at least one column that moves | 59 |
| Listings with at least one feature value that moves | 72 |

The 581 are not a shift. They read 'No record found' under RETS today and keep whatever values they
last had.

## What moves

| Value | Listings | Direction | Why |
| :-- | --: | :-- | :-- |
| `lot_size` (text) | 59 | Same number, shorter text: `"6391.00"` → `"6391"` (53), `".40"` → `".4"` (6) | RETS sent decimals as fixed two-place text; REcore sends JSON numbers. Accepted |
| "Parking Garage Spaces" feature | 71 | Same number, shorter text: `"2.00"` → `"2"`; one `"2.50"` → `"2.5"` | Same cause. Accepted |
| Feature wording | 43 values on 34 listings | Different words, same meaning | REcore uses RESO dictionary names. Accepted. Table below |
| `days_on_market` | 1 | 1 → 20 | `NDP2000204`. No on-market listing moves, see below |
| `listing_status_type` | 2 | Pending → Sold, Active → Sold | The two 2020 closings RETS no longer returns |
| `sold_price` | 2 | Empty → 405,000 and 1,300,000 | Same two listings |
| `price_per_sq_foot` | 2 | 264.54 → 265.92, 497.93 → 488.54 | Same two listings |
| `description` | 1 | Text changed | `NDP2000204` |

Nothing else moves. Price, size, beds, baths, year built, days on market, address display and status are identical
on the 71 listings both transports find.

**Order events fired by the REcore load: 0.** The two corrected 2020 closings do not fire
`listing_sold`, because a listing that comes back after 'No record found' is not announced.

### Days on market

REcore's `DaysOnMarket` is the count as of the last time REcore refreshed the record; RETS computed
it when asked. Taken as sent, 52 of the 73 found listings would have moved, nearly all downward, by
up to 97 days. The import adds the days between `APIModificationTimestamp` and today (Pacific) for
Active and Active Under Contract. With that, the count equals RETS's on all 51 such listings.

A first version of the rule, today minus `OnMarketDate`, was exact on 35 of the 51 and ran 22, 31
and 42 days over on three, because it ignores time the MLS discounts while a listing is off the
market. The review replaced it.

The one remaining move is `NDP2000204`, one of the two 2020 closings: its stale stored value of 1
becomes REcore's 20.

### Feature wording

| Feature | Values | Typical change |
| :-- | --: | :-- |
| Parking Features | 19 | "Direct Garage Access" → "Direct Access"; "Street" → "On Street"; "Uncovered" → "Open" |
| Fireplace | 9 | "Primary Bedroom" → "Master Bedroom" |
| Amenities | 7 | "Common RV Parking" → "RV Parking"; "Gym/Ex Room" → "Fitness Center"; "Hiking Trails" → "Trail(s)" |
| Interior features | 3 | "Pull Down Stairs to Attic" dropped; "Vacuum Central" → "Central Vacuum"; "Home Automation System" → "Smart Home" |
| Accessibility | 2 | "32 Inch Or More Wide Doors" → "Accessible Doors" |
| Rooms | 2 | "Master Bathroom" → "Primary Bathroom" |
| Exterior | 1 | "Barbecue Private" → "Barbecue" |

## What this memo does not show

- **Production.** Dev holds 655 selected listings; production's hourly run reports 654–659. The
  proportions should hold, the listing IDs will not all match, and production may hold more than two
  old closings that REcore brings back.
- **Listing types RETS never returned.** REcore serves leases and manufactured homes from the same
  resource. None of the 655 received a first payload in this run, so the first-payload path was
  exercised only in specs.
- **Expired and Withdrawn.** No listing in either feed had those statuses.

## Reproducing it

The run needs both the RETS and the REcore credentials in dev `.env`, and `master`'s
`lib/crmls.rb` loaded under another class name beside the branch's. The script was not committed:
after 2027-01-25 RETS is off and the comparison cannot be made again.
