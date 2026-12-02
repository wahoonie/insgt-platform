# CRMLS listing sync over the REcore Web API

**Version:** 2 (2026-11-18)
**Repo:** insgt-api; slice 2 also changes insgt-virtual-tour, insgt-ops and insgt-app
**Status:** Slice 1 implemented on `feat/crmls-recore-web-api`, slice 2 on `feat/hoa-frequency` (2a)
and `fix/crmls-mapping-defects` (2b) stacked on it, plus one `feat/hoa-frequency` branch in each
client. Nothing deployed.
**Plans:** `docs/plans/crmls-recore-web-api.md` (slice 1), `docs/plans/crmls-mapping-defects.md`
(slice 2) · **Runbooks:** `docs/runbooks/deploy-crmls-recore.md`,
`docs/runbooks/deploy-crmls-mapping-defects.md` ·
**Shift memos:** `docs/architecture/crmls-recore-shift-memo-2026-11-16.md`,
`docs/architecture/crmls-recore-shift-memo-2026-11-18.md` ·
**Review records:** `docs/architecture/reviews/2026-11-16-slice-1-insgt-api.md`,
`docs/architecture/reviews/2026-11-18-slice-2-{insgt-api,insgt-ops,insgt-app}.md` ·
**File map:** `docs/architecture/crmls-recore-codebase-notes.md` ·
**Contract spec:** `apps/insgt-api/spec/architecture/crmls_recore_spec.rb`

## 1. What this is

CRMLS moved its MLS feed to the REcore Marketplace platform and switches RETS off on 2027-01-25.
insgt-api keeps a listing in step with the MLS for agents who turn "sync with MLS" on. It used to
ask CRMLS over RETS; it now asks REcore's RESO Web API.

Only the transport changed. What is asked ("these listing IDs, please"), where the answer is stored
(`mls_listings`), how it is mapped (`CrmlsFeed`, `CrmlsTransform`) and who calls it are as they were.

Of the three ways REcore offers to read the feed, this uses on-demand Web API queries. The vRETS
compatibility layer would have kept the `rets` gem alive for a protocol the vendor is retiring, and
full replication would have meant storing and reconciling the whole MLS to serve about 650 lookups
an hour.

## 2. The flow

```
rake import_listings (hourly)            Listing#sync_right_now (insgt-ops, in a web request)
        │                                          │
   Crmls.import                         Crmls.extract_and_load_listing
        │                                          │
        ├── extract: Crmls#import_batch ───────────┤   RecoreClient#properties → mls_listings
        └── load:    Crmls.load_listing ───────────┘   mls_listings → listings, features, rooms
```

- **Extract.** Listings with sync on and an MLS number are sent to REcore 20 at a time, newest
  first, about 33 requests an hour. Each returned record is normalized (§4), signed and stored in
  `mls_listings.data`. A listing missing from a valid answer gets `import_error: 'No record found'`.
- **Load.** Each stored payload is mapped onto the listing. A move to Pending or Sold fires
  `listing_pending` or `listing_sold` on the order, except in the two cases in §5.
- Sandicor (organization 1) listings are served by CRMLS and take the same path.

## 3. The request

| | |
| :-- | :-- |
| URL | `https://api.marketplace.recore.net/api/v2/OData/{dataset}/Property` |
| Dataset | `crmls` (`CRMLS_RECORE_DATASET`) |
| Auth | `Authorization: Bearer {CRMLS_RECORE_SERVER_TOKEN}`. Never the `access_token` query parameter, which would put the token in request logs |
| Query | `$filter=ListingId eq 'A' or ListingId eq 'B' …`, `$top=200`, `$unselect=Media` |
| Timeouts | Open 5 s, read 15 s, write 5 s, retries off, and a 25 s deadline on the whole request, under Heroku's 30 s router limit. The deadline is the real bound: a read timeout limits each read, not the response |
| Vendor limits | 5,000 requests an hour, 334 a minute |

Listing IDs go into the filter unescaped, so only letters, digits and hyphens are sent. Every one of
the 655 MLS numbers in dev on 2026-11-16 was uppercase letters and digits. A number that fails the
check is not sent and its row reads `'Invalid MLS number'`. Sync stays on, and the loader skips
that row: any payload on it belongs to the number the listing had before.

One resource serves every property type. The RETS code queried `Residential` and fell back to
`ResidentialLease`; that fallback is gone, and REcore also returns leases and manufactured homes
that RETS never did.

## 4. Rules

Each rule is pinned in the contract spec.

**4.1 Only a valid REcore answer may write `'No record found'`.** `Listing#sync_right_now` turns
sync off for a listing on that value, so an outage must not produce it. A non-200, a timeout, a
connection failure, a response `Net::HTTP` cannot parse or decompress, and a 200 that is not a valid, complete result are all a failed request, and a
failed request writes no row. A 200 is valid and complete only when the body is JSON with a `value`
array, there is no `@odata.nextLink` (REcore's mark of a page cut short), and every record carries a
string `ListingId` that was asked for and a `StandardStatus`. The status requirement is there because
the loader writes every mapped column from the payload whether present or not: a record holding only
its id would blank the listing and show its address. `$top` is the page limit, 200, and not the
number of IDs, so a duplicate `ListingId` cannot push another listing off the page.

**4.2 A failed request stops the run.** One Honeybadger notice, one ops email ("Crmls Request
Failure"), no more batches. The next hourly run is the retry; there is no backoff and a 429 is
treated like any other failure.

**4.3 The on-demand caller acts only on a completed attempt.** `Crmls.extract_and_load_listing`
returns true when REcore answered. `sync_right_now` reads `import_error` only then. Before this, a
failed RETS login left it reading a row from some earlier attempt, or no row at all.

**4.4 Missing configuration is swallowed, as a failed RETS login was.** No raise, no `mls_imports`
row, an ops email ("Crmls Login Failure") and a Honeybadger notice. The check-in after
`Crmls.import` therefore still means "the task finished", not "listings arrived"
(`rails-upgrade.md` §8 item 32).

**4.5 Records are normalized to the shape RETS stored.** Numbers become strings, `true` becomes
`"1"`, `false` becomes `"0"`, `null` becomes `""`, arrays keep string elements. The loader and
`CrmlsTransform` were written against that shape: a JSON `false` would otherwise read as "show the
full address", and a `null` unit would have a size multiplied as square meters. The stored payload
also stays readable by the release before the move, which is what makes rollback clean.

**4.6 Two fields are read from their `CRMLS_` names.** `PricePerSquareFoot` and `RoomType` exist in
REcore only as `CRMLS_PricePerSquareFoot` and `CRMLS_RoomType`. Normalization copies them to the
unprefixed keys `CrmlsFeed` maps. An unprefixed value, if REcore ever sends one, wins.

**4.7 Days on market is advanced for a listing still on the market.** REcore's `DaysOnMarket` is
the count as of the last time REcore refreshed the record; RETS computed it when asked. For Active
and Active Under Contract the import stores REcore's count plus the days between
`APIModificationTimestamp` and today, both as Pacific dates. For every other status, and when there
is no count or the refresh time is missing, unreadable or in the future, REcore's value stands.
The advanced value is part of the stored payload and so of the signature: an on-market listing
counts as updated once a day, as it did under RETS. On 2026-11-16 the rule matched RETS on all 51
on-market listings. Rejected: today minus `OnMarketDate`, which ignores time the MLS discounts while
a listing is off the market (exact on 35 of 51, 22 to 42 days over on three).

**4.8 The signature version is 3.** Every listing REcore finds is rewritten once on the first run.

**4.9 The HOA fee is stored as stated, beside its period, and never converted.** (Slice 2.)
`listings.hoa_price` is the association fee as CRMLS states it, rounded to the dollar, and
`listings.hoa_frequency` is its period: `monthly` 1, `quarterly` 2, `annually` 3, or NULL when no
period is known. Every reader prints the period beside the amount (§9). The import maps
`AssociationFeeFrequency` `Monthly`, `Quarterly` and `Annually`, the only values in 3,967 payloads.
Both columns are nil together when the frequency is anything else or blank, when the fee rounds to
less than 1, or when it is above 32,767, the `smallint` limit; `update_columns` would otherwise
raise out of the hourly load. `AssociationFee2` and `CRMLS_AssociationFee3` are not read. Rounding
happens first and the bounds apply to the rounded figure. The frequency is stripped before it is
matched, because the loader strips mapped values in place in mapping order and the fee is mapped
before the frequency. Rejected: converting to a monthly figure, which the first slice 2 plan did
and the engineer replaced on 2026-11-18. Rejected: a cents column, deferred by the engineer.

**4.10 The listing class comes from the payload, and a lease is For Rent or Rented.** (Slice 2.)
`Crmls.find_map` matches the payload's `PropertyType` against `CrmlsFeed::MAPPINGS`, defaulting to
Residential; `mls_listings.rets_class` has not been written since 2021 and is not read. A payload
whose `PropertyType` ends in "Lease" (`'Residential Lease'`, `'Commercial Lease'`) maps `Active` to
For Rent (6) and `Closed` to Rented (8); its other statuses map as for a sale, so a lease going
Pending still fires `listing_pending`. Only `'Residential Lease'` has been seen; the engineer widened
the rule on 2026-11-18 so a closed commercial lease cannot announce a sale either. A commercial
lease is mapped with the residential mapping, which is the same mapping. For Rent stays in the
hourly selection and Rented leaves it.

## 5. Status events

`listing_pending` and `listing_sold` announce a change that happened while we were watching. Two
arrivals are not that, and are written without an event:

1. **A listing's first payload ever.** It arrived in that status. This matters most right after the
   move, when REcore returns listing types RETS never did.
2. **A listing that comes back after `'No record found'`.** RETS dropped a listing some time after
   it closed and left the row saying so over its last Active payload. REcore still returns those
   listings, as Closed, years later.

A lease that closes becomes Rented (§4.10), not Sold, so it fires nothing. That is a mapping, not a
third suppression: `listing_sold` is decided on the Sold status alone.

Both suppressions are detected during extract and carried in memory to the load. If a run dies between the two
steps, or an on-demand sync of the same listing lands between them, the earlier state is no longer
visible and the event fires. Holding the state in the row would need a column; the review raised
this and it was left as a known limit (review record, finding 3). The cost of the second
rule is accepted: a listing REcore loses and later returns already Pending or Closed changes status
silently.

## 6. What the probe found (2026-11-16)

- The four statuses seen (Active, Active Under Contract, Pending, Closed) are the strings RETS
  sent. No mapping changed.
- Closed listings are returned, including ones closed six years ago.
- JSON types are Integer, Float, Boolean and null; under RETS everything was a string.
- `ListOfficePhone` is absent. Nothing stores it.
- Feature values use RESO dictionary wording ("Direct Access" for "Direct Garage Access").
- Rate-limit headers are `application-ratelimit-*` and `burst-ratelimit-*` with ISO 8601 resets.
  Nothing reads them: 33 requests an hour is under 1% of the allowance.
- An error body looks like `{"error":{"code":404,"message":"Dataset not found"}}`.

Added by the slice 2 probe (2026-11-18):

- The dataset serves no rooms resource. `$metadata` lists `Lookup`, `Member`, `Office`,
  `OpenHouse`, `Property`, `PropertyADU`, `PropertyGreenVerification`, `PropertyPowerProduction`
  and `PropertyUnitTypes`; `Rooms` and `PropertyRooms` are 404 and refused in `$expand`. Room data
  on `Property` is names (`RoomType`, `CRMLS_RoomType`) and a count (`RoomsTotal`).
- Of 121 listings we hold as For Rent, REcore finds 84, every one `PropertyType`
  `'Residential Lease'`: 81 `Closed`, 3 `Active`. A let lease is `Closed`, its rent in `ClosePrice`.
- The `Lookup` resource returns nothing for `FeeFrequency`, so the full list of frequency values
  CRMLS may send is not available from the API.

## 7. Known and left alone

- **581 of 655 selected listings are found by neither transport.** They are listings whose sync was
  never turned off after they left the market. Each costs a slot in an hourly request and stays
  "Active" in our data. Turning sync off for them is a product decision, not part of this move.
- **`listings.mls_signature` is assigned and never saved**, so every listing with a payload is
  reloaded on every run. The load takes about 20 s in dev.
- **Most fees the import writes come from stale payloads.** On 2026-11-18, 360 of the 409
  listings that gain a fee were reading a payload REcore no longer finds (slice 2 shift memo).
- **`mls_listings.rets_class` stays**, unread. Dropping it belongs with the Sandicor removal.
- **Two records under one `ListingId` would both be written, the last one winning.** None exists
  today (73 records for 73 IDs). The review raised it; see the review record, round 2 finding 1.
- **The `rets` gem stays in the Gemfile.** `lib/sandicor.rb` still requires it.
- **`mls_metadata_caches`** is no longer written for CRMLS. The table stays.

## 8. Unverified

- Expired and Withdrawn listings: none was available to test.
- Whether the REcore application has an IP allowlist (runbook, "Before the push").
- `260025584SD`: Active in RETS, absent from REcore by `ListingId` and `ListingKeyNumeric`.
- What `order.trigger(:listing_sold)` sends was not traced past `order_event.rb`.
- Slice 2: the `StandardStatus` of a lease that expired unlet; none was found.

## 9. Who reads the HOA fee (slice 2)

`hoa_price` changed meaning from "a monthly amount" to "the fee per `hoa_frequency`", so every
reader prints the period. Wording on the property website and the listing PDF: `HOA/mo.`,
`HOA/qtr.`, `HOA/yr.`, and `HOA` with no period when `hoa_frequency` is NULL, the same in both
locales.

| Reader | Where |
| :-- | :-- |
| Property website | insgt-virtual-tour `components/_pricing.html.erb`, `_property_table.html.erb`, via `ApplicationHelper#hoa_period_label` |
| Listing PDF | insgt-api `ListingPdf#calculate_price_range`, via `Listing.hoa_frequency_suffix` |
| Description facts | insgt-api `ListingDescriptionService#build_hoa_line`: `/mo`, `/quarter`, `/year`, or none |
| Ops edit form | insgt-ops `listing-mls-form`: fee plus a frequency select with "No period" |
| Agent dashboard | insgt-app `basic-info` ("HOA monthly", "HOA annually", or "HOA") and the MLS edit dialog |

Rules the API holds for writes:

- A save that sends a fee without the `hoaFrequency` key stores monthly. The only forms that omit
  it label the field "HOA monthly": an insgt-app tab left open across the release, or any older
  client.
- An explicit `null` stores the fee with no period. An unknown value is a 422.
- A fee outside the `smallint` range is a 422 (`Listing#hoa_price_fits_column`), not a 500; both
  forms refuse it before saving.
- A fee cleared to nothing clears the period (`Listing#clear_hoa_frequency_without_price`).

Both forms keep the period with the fee it belongs to:

- A fee that never existed in the form starts as Monthly.
- An edited fee keeps its period, "No period" included.
- A fee cleared to nothing empties the select, but the form remembers the period it had; typing a
  fee again restores it, so deleting "3900" to type "4000" keeps an annual fee annual. A period
  picked while the field is empty wins. Saved empty, both are cleared.

In both forms the HOA fee and its frequency sit side by side on one row.

## Change log

| Version | Date | Change |
| :-- | :-- | :-- |
| 1 | 2026-11-16 | Written at the write-back of slice 1, from the approved plan, the probe, the verification and the review. Rules 4.6, 4.7 and §5 were decided after the plan was approved, and the review tightened 4.1 and replaced the first form of 4.7; the plan's closing table lists each departure. |
| 2 | 2026-11-18 | Slice 2. Added rules 4.9 (HOA fee and `hoa_frequency`) and 4.10 (listing class from `PropertyType`, lease statuses), the lease note in §5, the slice 2 probe in §6 and §9 (HOA readers and write rules). §7 loses "HOA fee always maps to nil" and gains two items. The review added the padded-frequency strip and the 422 for an oversize fee to 4.9 and §9, and the edit-keeps-period rule to §9. The engineer then widened 4.10 to any `PropertyType` ending in "Lease" and had the forms remember the period across an empty fee field; the plan's closing table lists each departure. |
