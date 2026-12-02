# CRMLS REcore — slice 2: HOA frequency, and the mapping defects slice 1 left alone

**Repo:** insgt-api → insgt-virtual-tour, insgt-ops, insgt-app, in that order. Write-back docs land
in insgt-platform (`/workspace/docs`).
**Contract:** this plan, plus `docs/architecture/crmls-recore.md` v1 §4.5, §5 and §7 (on the
insgt-platform branch `docs/crmls-recore`, not yet on `main`). Write-back amends that document to v2.
**Skill:** `slice-implementation`. Also load: `insgt-api`, `git-commit-messages`,
`predeploy-review-rails`; for the clients `angular-core`, `insgt-ops-angular-developer`,
`insgt-app-angular-developer`, `clean-typescript`, `predeploy-review-angular`.
**Branches:** insgt-api `feat/hoa-frequency` from `feat/crmls-recore-web-api` (`c7675958`), then
`fix/crmls-mapping-defects` from that. One `feat/hoa-frequency` branch from `main` in each client.
**Model spend:** none. No call is added or changed. One existing prompt line changes its wording
(see *Contract impact*).

## Context

Slice 1 moved the CRMLS listing sync from RETS to REcore and listed four mapping defects as out of
scope. All four predate it and exist on `master` today:

1. Monthly HOA returns nil (`crmls_transform.rb:42`). In fact every HOA fee returns nil.
2. `rets_class` is never written (`crmls.rb:111` at `master`; `crmls.rb:199` on the branch).
3. `update_listing_organizations` builds a hash and discards it (`crmls.rb:328-337`, called at `:231`).
4. The bedroom mapping is empty (`crmls_feed.rb:257-258`).

The first plan converted every fee to a monthly amount. The engineer replaced that on 2026-11-18:
**store the fee and its frequency, do no arithmetic, and show the frequency everywhere the fee is
shown.** That adds a column, a serialized field, and changes in three client repos, so the slice is
now two parts:

- **2a — HOA frequency.** `listings.hoa_frequency`, every reader taught to show it, both edit forms
  taught to set it. Nothing writes a non-monthly value yet.
- **2b — the mapping defects.** The CRMLS import starts writing the fee and frequency; a lease maps
  to For Rent and Rented; the dead office and bedroom code is removed.

2b must not release before every 2a reader is live. See *Deploy ordering*.

## Gates

**Slice character:** foundation. 2a adds a serialized enum that two Angular repos mirror and a
third Rails app reads; 2b moves values buyers read. All gates apply, and plan review applies.
**Pause at:** after survey (Phase 0 here), after plan (this gate), after verification, at the end.
Each client repo gets its own short survey at the start of its commits; it stops only on a finding.

## Decisions from the engineer (2026-11-18)

1. Sandicor, the `rets` gem and `mls_metadata_caches` are left for a later slice.
2. Build on the slice 1 branch. This is the explicit exception to the missing-prerequisite stop.
3. `AssociationFee2` and `CRMLS_AssociationFee3` are ignored.
4. A lease going Pending still fires `listing_pending`.
5. The office hash is deleted, not stored.
6. Leases slice 1 has already marked Sold in production are corrected by hand, as a runbook step.
7. insgt-app gains `{ id: 8, name: 'Rented' }`.
8. HOA: add `hoa_frequency`; store the value and the frequency; no arithmetic; insgt-virtual-tour,
   insgt-ops, insgt-app and the listing PDF show the frequency.
9. A fee with no frequency is shown as "HOA" with no period.
10. `HOA/mo.`, `HOA/qtr.`, `HOA/yr.` are accepted. Spanish stays as it is: the same English
    abbreviations on both locales.
11. Three releases, in order: insgt-api 2a, the three clients, insgt-api 2b.
12. `hoa_price` stays in whole dollars. No cents column in this slice.
13. Approved: in 2a the API ignores the frequency and stores every saved fee as monthly; from 2b a
    save that sends a fee without the frequency key stores monthly.
14. Plan approved. The dev database was synced from production on 2026-11-18, so the counts below
    are production's as of that sync.

## Scope

**2a, insgt-api**

1. Migration: `listings.hoa_frequency`, `smallint`, nullable, no default. Backfill migration:
   monthly wherever `hoa_price` is present.
2. `Listing`: `enum :hoa_frequency, { monthly: 1, quarterly: 2, annually: 3 }, prefix: true,
   validate: { allow_nil: true }`, and a `before_save` that clears the frequency when the price is
   blank.
3. Serialization: `hoa_frequency` in `set_listing!` and `set_listing_virtual!`
   (`listings_helper.rb:5, 44`), and `hoaFrequency` in the virtual listing hash
   (`listing.rb:296, 453`).
4. Writes: in 2a the API does not yet accept `hoa_frequency`; any save that sets a fee stores it as
   monthly. Accepting the param is the first commit of 2b (see *Deploy ordering*).
5. `ListingPdf` (`listing_pdf.rb:577-578`) and `ListingDescriptionService`
   (`listing_description_service.rb:278`) print the frequency.

**2a, clients**

6. insgt-virtual-tour: both partials (`_pricing.html.erb:16-21`, `_property_table.html.erb:35-40`).
7. insgt-ops: `listing-mls-form` gains a frequency select; the label "HOA monthly" becomes "HOA fee".
8. insgt-app: the MLS edit dialog gains a frequency select; `basic-info` shows the frequency; the
   status list gains Rented (decision 7).

**2b, insgt-api**

9. `:hoa_frequency` in both permit lists (`listings_controller.rb:196, 214`). A save that sends a
   fee without the `hoaFrequency` key stores monthly.
   `CrmlsTransform.transform_hoa` and a new `transform_hoa_frequency`; `CrmlsFeed` maps
   `AssociationFeeFrequency` to `hoa_frequency`.
10. `Crmls.find_map` and `transform_listing_status_type`: the class comes from the payload's
    `PropertyType`; a lease maps to For Rent and Rented.
11. Remove `update_listing_organizations`, its call, and the `organizations:` map entries.
12. Remove `update_listing_rooms`, `update_listing_bedroom`, `find_room_type`, their call, and the
    `bedrooms:` map entries.
13. **Three existing examples change on purpose**, because they pin the defects:
    `spec/models/crmls_transform_spec.rb:65-73` and `spec/lib/crmls_load_listing_spec.rb:64-75`.

## Out of scope — do not touch

1. `lib/sandicor.rb`, `app/models/sandicor_*.rb`, the `rets` gem, `mls_metadata_caches` (decision 1).
2. The `mls_listings.rets_class` column. It stays, unread after 2b.
3. `listings.mls_signature` never being saved; the hourly reload of stale payloads under
   `'No record found'`; the 581 dead listings still selected (design §7).
4. Turning sync on for rentals, or running an hourly import for organization 1 (see *Rentals*).
5. Widening `hoa_price` or making it a decimal.
6. Expired (9) and Hold (10) in insgt-app's status list.
7. `agent_attributes.license.transform: :agent_license_number` (`crmls_feed.rb:250`).
8. The transport, `RecoreClient`, normalization, days on market, status-event suppression.

## Phase 0 — survey

Verified on 2026-11-18 at insgt-api `c7675958` against `insgt_api_development` and, where marked,
against the live `crmls` REcore dataset (read-only). The survey counts were taken before that day's
production sync; the expectation tables under *Verification* were recounted after it.

### Prerequisites

| Prerequisite | State |
|---|---|
| Slice 1 on `master` | Not landed: 13 commits ahead of `24309546`, unmerged, undeployed. Stacking approved (decision 2) |
| Slice 1 docs on insgt-platform `main` | Not landed: on `docs/crmls-recore` only. The write-back branches from it |
| Migrations | `rails db:*` is denied to the session. The engineer runs `migrate`, `rollback`, `migrate`; the session reads the schema diff |

### HOA — the import

| Fact | Where |
|---|---|
| `return if raw_listing['AssociationFeeFrequency'] == 'MO'` runs before a `case` whose first branch is `'MO'` | `crmls_transform.rb:42-46` |
| The `case` matches `'MO'`, `'QTR'`, `'ANU'`; quarterly is divided by 4 | `crmls_transform.rb:44-51` |
| CRMLS sends `"Monthly"` 2,313, `"Annually"` 88, `"Quarterly"` 11, `""` 1,555. No payload holds an abbreviation | 3,967 stored payloads |
| Refetched live: 76 held listings gave `Monthly` 49, `Annually` 2, `Quarterly` 2, null 23 | REcore, 2026-11-18 |
| Raw fee above zero: Monthly max 2,749 (14 fractional, e.g. `427.50`), Annually max 3,900, Quarterly max 355, none above 32,767 | payloads |
| A fee above zero with a blank frequency: 15 payloads. `"Monthly"` with a zero fee: 1 | payloads |
| The loader writes every mapped column on every load with `update_columns` | `crmls.rb:310` |
| No selected listing with a payload has an `hoa_price`: 0 of 639 | dev, `Listing.find_active_imports_for(70)`, 648 listings |
| REcore's `Lookup` resource returns no rows for `FeeFrequency`, so the vendor's full value list is not available from the API | REcore, 2026-11-18 |

### HOA — what is stored today, and who reads it

| Fact | Where |
|---|---|
| `hoa_price` is `smallint`, nullable | `db/schema.rb:415` |
| 2,250 of 8,909 listings have an `hoa_price` (max 3,642; 11 are zero). 2,176 are organization 1 with sync on | dev |
| Every one of them is a monthly amount: Sandicor divided the annual fee by 12, and both edit forms label the field monthly | `sandicor_transform.rb:30-33`; `listing-mls-form.component.html:105`; `basic-info.component.html:43` |
| Serialized by `json.extract!` in two helpers | `listings_helper.rb:5, 44` |
| The property website and the PDF read a hand-built hash from raw SQL, not the helpers | `listing.rb:296` (select), `:453` (`hoaPrice`) |
| Permitted on create and update | `listings_controller.rb:196, 214` |
| PDF prints `" + $N HOA/mo."` when `showHoa` | `listing_pdf.rb:577-578` |
| Description prompt line `"- HOA: $N/mo"` | `listing_description_service.rb:278` |
| Property website prints `HOA/mo.` in two partials, in English on both locales | `_pricing.html.erb:16-21`, `_property_table.html.erb:35-40` |
| insgt-ops: one input, label "HOA monthly", in an NgModule component (`standalone: false`) | `listing-mls-form.component.html:103-108`, `.ts:23, 87` |
| insgt-app: read-only row "HOA monthly"; edit through a `form-field` with a field definition | `basic-info.component.html:43-44`; `mls-edit.dialog.html:176-179`; `listing.model.ts:127-132` |
| No reader in insgt-galleries, insgt-photographers, insgt-disclosure-gallery, `lib/insgt-ui` or `functions/` | `grep -rn -i hoa` over each: empty |
| The nearest enum of the same shape, and the migration to copy | `order_type.rb:87`; `db/migrate/20260904120000_*.rb`, `…0001` for the backfill |
| No spec covers the PDF line or the prompt line | `grep -rln -i hoa spec` → the two CRMLS specs only |

### Listing class and rentals

| Fact | Where |
|---|---|
| `find_map` picks a mapping by `mls_listing.rets_class`, defaulting to Residential; nothing has written the column since 2021-07-02 | `crmls.rb:198-206`; `git show b9b2b91c -- lib/crmls.rb` |
| The two `CrmlsFeed::MAPPINGS` entries share their contents and differ only in `:key` and `:value` | `crmls_feed.rb:263-284` |
| The one class-dependent rule tests `'A'` and `L_Class`; no payload has `L_Class` | `crmls_transform.rb:72` |
| A lease loads as For Sale (1), pinned in a spec; a closed lease would load as Sold (3) and fire `listing_sold` | `spec/lib/crmls_load_listing_spec.rb:64-69`; `crmls.rb:302-303` |
| 121 active listings are For Rent and have an MLS number. REcore finds 84 of them. All 84 are `PropertyType` `"Residential Lease"`: **81 `Closed`, 3 `Active`** | REcore, 2026-11-18 |
| A let lease is `StandardStatus` `"Closed"`, with the rent in `ClosePrice` | same probe |
| None of those 121 is in the hourly selection: the 56 in organization 70 have sync off or unset; 53 in organization 1 have sync on, and no hourly run covers organization 1 | dev; `scheduler.rake:16-17` |
| The hourly selection includes For Rent (6) and not Rented (8) | `listing.rb:123-132` |
| insgt-ops lists all ten statuses; **insgt-app's list stops at 7** and feeds the MLS edit select | `insgt-ops/…/listing.model.ts:138-149`; `insgt-app/…/listing.model.ts:19-27`; `mls-edit.dialog.ts:95` |

### The discarded hash, and bedrooms

| Fact | Where |
|---|---|
| `update_listing_organizations` returns `{ name:, phone: }`; the caller ignores it, and has since the first CRMLS commit | `crmls.rb:328-337`, `:231`; `98503254` |
| `listings` has no office column; `ListOfficePhone` is absent from all 3,967 payloads | `Listing.column_names`; design §6 |
| `bedrooms: []`, so `update_listing_rooms` iterates nothing | `crmls_feed.rb:257-258`; `crmls.rb:243-250` |
| The CRMLS dataset has no rooms resource. `$metadata` lists `Lookup`, `Member`, `Office`, `OpenHouse`, `Property`, `PropertyADU`, `PropertyGreenVerification`, `PropertyPowerProduction`, `PropertyUnitTypes`; `Rooms` and `PropertyRooms` return 404 and are refused in `$expand`. The room fields on `Property` are lists of names and a count | REcore, 2026-11-18 |
| `find_room_type` could not create a room type if reached: it builds a `ListingRoom`, which fails validation | `crmls.rb:384-391`; `listing_room.rb:7-8` |

### Collisions

`grep -rn -E "hoa_frequency|hoaFrequency|HoaFrequency|hoa_frequencies"` over `insgt-api/{app,lib,db,spec,config}`,
`insgt-ops/src`, `insgt-app/src`, `insgt-virtual-tour/app`: empty.
`grep -rn -E "transform_hoa_frequency"`: empty. `grep -rn -E "rets_class|retsClass"` over the client
repos: empty.

## Phase 1 — plan

### Gaps pinned

**The column**

| Gap | Rule chosen | Rejected, and why |
|---|---|---|
| Name and type | `listings.hoa_frequency`, `smallint`, a Rails enum `{ monthly: 1, quarterly: 2, annually: 3 }`, `prefix: true` | A string column holding the MLS's word: every reader would then depend on CRMLS's spelling. A `_type` suffix: the engineer named the column |
| Values | The three CRMLS sends | The whole RESO list (`Semi-Annually`, `One Time`, …): none appears in 3,967 payloads and the vendor lookup is empty. A value is added when it is seen |
| Null | Nullable, no default, no presence validation, nothing in the factory. Null means "no period known" | A default of monthly: every future fee would be called monthly whether or not anyone said so |
| Existing rows | Backfilled to monthly where `hoa_price` is present | Leaving them null: all 2,250 are monthly amounts and are shown as monthly today |
| Frequency without a price | Cleared by a `before_save` on `Listing` | Leaving it: a period with no amount has no reader |
| Price without a frequency | Allowed when a form sends `hoaFrequency: null`. Shown as the amount with "HOA" and no period (decision 9) | A 422: nothing is wrong with not knowing the period |
| A save that sends a fee and no `hoaFrequency` key | Stored as monthly | Leaving the frequency as it was: the only forms that omit the key are the ones that label the field "HOA monthly", including an insgt-app tab left open across the release, so monthly is what the person typed |
| Serialized form | The enum name: `"monthly"`, `"quarterly"`, `"annually"`, or null, in all three paths | The integer: `category_type` set the precedent (`order_types_helper.rb:4`) |
| Unknown value submitted | 422 from the model, through the enum's own `validate:` option (`activerecord-8.1.4.1/lib/active_record/enum.rb:132-153, 282-284`) | Rails' default `ArgumentError`, a 500. A `before_action` like `order_types_controller.rb:55`: it would answer before the action's own authorization check |

**What is shown**

| Frequency | Property website and PDF | Description prompt | Edit forms |
|---|---|---|---|
| `monthly` | `HOA/mo.` (unchanged) | `- HOA: $N/mo` (unchanged) | Monthly |
| `quarterly` | `HOA/qtr.` | `- HOA: $N/quarter` | Quarterly |
| `annually` | `HOA/yr.` | `- HOA: $N/year` | Annually |
| null | `HOA` | `- HOA: $N` | no selection |

**The import (2b)**

| Gap | Rule chosen | Rejected, and why |
|---|---|---|
| Fee and frequency | `Monthly`, `Quarterly`, `Annually` with a fee above zero: `hoa_price` is the fee as sent, `hoa_frequency` its period. No division | The first plan's monthly conversion: replaced by decision 8 |
| Any other frequency, including blank | Both nil | Storing the fee with no period (15 payloads): the MLS gave an amount we cannot describe, and buyers would see a bare number |
| Fee blank, zero or negative | Both nil | 0: the property website tests `@listing[:hoaPrice]`, and 0 is truthy in Ruby |
| Cents | Rounded to the dollar, half up (`427.50` → 428), before the other checks: a fee that rounds to 0 (`0.4`) is nil, and the 32,767 bound applies to the rounded figure. This is the only arithmetic left | A decimal column: a table rewrite, and every reader prints whole dollars |
| Above 32,767 | Both nil | Letting it through: `update_columns` would raise out of `load_listings`, which has no rescue, and end the hourly load for every listing after it |
| MLS value against a typed one | The MLS wins on every load, nil included, for both columns | Preserving a typed value: the loader already overwrites it hourly, with nil |
| Where the class comes from | `raw_listing['PropertyType']`, matched against `CrmlsFeed::MAPPINGS[:value]`, default Residential | Writing `rets_class`: a second copy of a value the same row already holds |
| Lease status | `PropertyType == 'Residential Lease'`: `Active` → For Rent (6), `Closed` → Rented (8). Every other status maps as for a sale | Leaving leases as For Sale and Sold: a let lease would announce a sale |
| Lease events | A lease that closes fires nothing. Pending still fires `listing_pending` (decision 4) | — |
| The `L_Class` rule | Removed; the `'A'` alias for Active stays | It has never matched a CRMLS payload |
| Office name and phone | Removed (decision 5) | — |
| Bedrooms | Removed | The dataset has no room dimensions |
| Signature version | Stays 3 | The loader reloads every listing with a payload on every run (design §7) |

### Rentals: will a detected rental show For Rent?

Yes, when the MLS has it as an active lease. With 2b, a listing whose payload is a
`Residential Lease` shows **For Rent while it is `Active` and Rented once it is `Closed`**.

Two things limit what you will see:

- **Most of the rentals we hold are already let.** Of the 84 REcore finds, 81 are `Closed`. Synced,
  they move from For Rent to Rented, not the other way.
- **Almost none of them is being synced.** No For Rent listing is in the hourly selection. A rental
  is detected only when someone runs an on-demand sync on it, or turns sync on.

Under slice 1 alone, that same on-demand sync turns each of the 81 into Sold and fires
`listing_sold`. 2b is what stops that. Whether to sync rentals at all is a separate decision (out of
scope 4).

### Approach per unit

**Unit 1 — column (2a).** Two migrations in the shape of `20260904120000` and `…0001`: an
`add_column` with no default, then a backfill through a migration-local model
(`BackfilledListing.where.not(hoa_price: nil).where(hoa_frequency: nil).update_all(hoa_frequency: 1)`),
about 2,250 of 8,909 rows in one statement. `down` nulls the column. Never `NOT NULL`.
**Exception recorded:** `predeploy-review-rails` says backfills belong in a Sidekiq job. This one is
in a migration, as `20260904120001` is, because the 2a release must not serve a fee without its
frequency for even one request, and a job would run after the release.

**Unit 2 — model and API (2a).** The enum; `before_save :clear_hoa_frequency_without_price`; the
two helpers; the SQL select and `listing[:hoaFrequency] = Listing.hoa_frequencies.key(…)` in
`inject_mls_info`. In `listing_create_params` and `listing_update_params`, a submitted `hoa_price`
sets `hoa_frequency` to monthly. The param itself is not permitted until 2b.

**Unit 3 — PDF and prompt (2a).** One private method each, mapping the frequency to its suffix.
`Listing::HOA_FREQUENCY_SUFFIXES` holds the display strings so the two cannot drift.

**Unit 4 — insgt-virtual-tour (2a).** A helper `hoa_period_label(frequency)` in
`application_helper.rb`, used by both partials, tested in `test/helpers/application_helper_test.rb`.

**Unit 5 — insgt-ops (2a).** `hoaFrequency?: HoaFrequency` and an `hoaFrequencies` option list in
`shared/models/listing.model.ts`, typed per `clean-typescript`; a `mat-select` beside the fee in the
existing NgModule form, copying the status select at `listing-mls-form.component.html:121-125`. A
new fee defaults the select to Monthly; clearing the fee clears it.

**Unit 6 — insgt-app (2a).** The model field, the option list, a `hoaFrequency` field definition of
`type: 'select'` copying `listingStatusType` (`listing.model.ts:113-118`), the control in
`mls-edit.dialog.ts:288`, the `basic-info` row, and Rented in `ListingStatusTypes`. The shared
`form-field` select's blank option is `[value]="null"`, which the DOM turns into the string
`"null"` (`form-field.component.html:52`); the dialog converts that to `null` before saving.

**Unit 7 — accept the frequency, and the HOA mapping (2b).** Permit `:hoa_frequency`; a submitted
fee with no `hoa_frequency` key still stores monthly. `transform_hoa` returns the rounded fee or nil;
`transform_hoa_frequency(raw_value, raw_listing)` returns the enum name or nil; both go through one
private predicate so they cannot disagree. `CrmlsFeed` gains the `hoa_frequency` attribute.

**Unit 8 — listing class (2b).** `find_map` reads `raw_listing['PropertyType']`;
`transform_listing_status_type` replaces lines 71-74 with the lease rule.

**Units 9 and 10 — removals (2b).** `crmls.rb:231, 328-337` and `crmls_feed.rb:253-256, 271, 281`;
`crmls.rb:230, 243-250, 339-360, 384-391` and `crmls_feed.rb:257-258, 272, 282`.

### Contract impact

| Change | insgt-api | Consumers |
|---|---|---|
| New response field `hoaFrequency` (string or null) | `listings_helper.rb:5, 44`; `listing.rb:453` | insgt-ops `shared/models/listing.model.ts`; insgt-app `listings/store/listing.model.ts`; insgt-virtual-tour reads `@listing[:hoaFrequency]` |
| New permitted param `hoaFrequency` | `listings_controller.rb:196, 214` | both edit forms |
| `hoaPrice` changes meaning: from "monthly amount" to "amount per `hoaFrequency`" | — | every reader above, plus the PDF and the prompt inside insgt-api |
| Status 8 becomes reachable for a CRMLS lease | `crmls_transform.rb` | insgt-app's list gains Rented |

Request specs are listed in the spec plan. Authorization does not change: the value is validated
by the model, inside the action, after the existing checks.

### Deploy ordering

The meaning of `hoaPrice` changes, so a reader that does not know the frequency would print a yearly
fee as "/mo.". The rule: **nothing can store a non-monthly fee until every reader is live.** The
importer is not the only writer; the edit forms are too, so 2a's API does not accept the frequency.

1. **insgt-api 2a.** The engineer runs the two migrations, then the release. Old code against the
   new schema: the column is nullable and nothing old names it. New code against the old schema:
   never, the migration runs first. From here every stored fee is `monthly`, and stays so: a save
   that sets a fee stores monthly. Nothing a person sees has changed.
2. **insgt-virtual-tour, insgt-ops, insgt-app**, in any order. Each reads `hoaFrequency`; every
   value is still monthly. The two forms now show the select, and until step 3 the API ignores it:
   choosing Annually and saving comes back Monthly. The runbook does step 3 straight after step 2.
3. **insgt-api 2b**, only after all three clients are live. The API accepts the frequency and the
   first hourly load writes quarterly and annual fees.

**An insgt-app tab left open across step 2.** insgt-app is a PWA and offers "Later" on an update
(`app.component.ts:162`). After step 3 such a tab shows an annual fee under "HOA monthly" until it
is refreshed. The audience is the agent in their own dashboard, not buyers; the property website is
server-rendered and has no such state. Accepted. If that tab saves a fee, it sends no `hoaFrequency`
key and the fee is stored as monthly, which is what its label said.

### Spec plan

**insgt-api, 2a**

- `spec/models/listing_spec.rb`: the enum integers `{ monthly: 1, quarterly: 2, annually: 3 }`;
  null is allowed with a price; saving with a blank price clears the frequency; an unknown value.
- `spec/requests/` (new `listings_hoa_frequency_spec.rb`), 2a: `GET` a listing and the virtual
  endpoint return `hoaFrequency` as a string or null; `POST` and `PUT` with a fee store monthly;
  `PUT` with `hoaFrequency: "annually"` still stores monthly (the param is not accepted yet).
  Extended in 2b: `POST` and `PUT` with `"annually"` store it; `PUT` with a fee and no key stores
  monthly; `PUT` with `hoaFrequency: null` and a fee stores null; `"weekly"` is 422 with the error
  in the array; an unauthenticated `PUT` is 401 and one on another account's listing is refused
  exactly as it is today, with the listing unchanged.
- `spec/models/listing_pdf_hoa_spec.rb` (new): the price parts for monthly, quarterly, annually,
  null, and `showHoa` false.
- `spec/services/listing_description_service_spec.rb`: the facts line for each of the four.
- Factory: no `hoa_frequency` default (`insgt-api/CLAUDE.md`, "a nullable column whose NULL means
  something").

**insgt-api, 2b** (all under `:recore`)

`.transform_hoa` / `.transform_hoa_frequency`, replacing `crmls_transform_spec.rb:65-73`:

- Monthly `'126'` → 126, `monthly`; Monthly `'427.50'` → 428, `monthly`
- Quarterly `'300'` → 300, `quarterly`; Annually `'3900'` → 3,900, `annually`
- blank frequency with a fee → nil, nil; `'Semi-Annually'` → nil, nil; `'MO'` → nil, nil
- fee `''`, `'0'`, `'0.00'`, `'0.4'`, `'-50'` → nil, nil; `'0.5'` → 1
- `'32767'` → 32,767; `'32767.4'` → 32,767; `'32767.5'` → nil, nil; `'32768'` → nil, nil

`.transform_listing_status_type`: lease Active → 6, Closed → 8, Pending → 2, Active Under Contract
→ 2, Coming Soon → 7; a sale and a payload with no `PropertyType` keep the existing five integers;
`'A'` with `L_Class` `'RESIDENTIAL RENTAL'` → 1, not 6.

`.find_map`, asserting the `:value` returned: lease payload with `rets_class` nil → `'Residential
Lease'`; with `rets_class` `'Residential'` → `'Residential Lease'`; sale → `'Residential'`; no
`PropertyType` → `'Residential'`; `'Commercial Sale'` → `'Residential'`.

`spec/lib/crmls_load_listing_spec.rb`:

- closed fixture (500, Annually) → `hoa_price` 500, `hoa_frequency` `annually`
- a listing holding 250 monthly loads a payload with a blank frequency → both nil
- fee 100 Monthly with `AssociationFee2` 50 → 100
- lease fixture → status 6, `listing_price` 4,400
- lease Active → Closed: status 8, `handle_order_event` not called
- lease Active → Pending: `listing_pending` once; with `suppress_events: true`, not at all
- sale Active → Closed still fires `listing_sold` once (existing example)
- a load creates no `listing_rooms` row and leaves an existing one unchanged

`spec/architecture/crmls_recore_spec.rb`: the enum integers; "the import never divides a fee"
(Annually 3,900 stays 3,900); nil for an unknown frequency and for a zero fee; the 32,767 bound;
lease statuses `[6, 8]`; a lease that closes announces no sale; For Rent is in
`find_active_imports_for(70)` and Rented is not.

**Clients**

- insgt-virtual-tour: `hoa_period_label` for the three values, nil and an unknown string; and a
  rendered test of each partial for an annual fee (`HOA/yr.`) and a fee with no frequency (`HOA`),
  so a partial that stops calling the helper fails.
- insgt-ops, insgt-app: Vitest for the option list and any mapper touched; Cypress for the form
  (choose Annually, save, reload, still Annually; clear the fee, the select clears; clear only the
  select, keep the fee, save, reload: fee kept, no period). insgt-app: a Cypress assertion that
  `basic-info` reads the frequency for an annual fee and for one with none. The Cypress saves need
  the 2b API, so they run against the 2b branch locally. `ng build` in each before commit.

Deliberate breaks to show red: enum integer 2 ↔ 3; drop the `before_save`; drop `hoa_frequency` from
one helper; PDF suffix for annually → `mo.`; `transform_hoa` divides by 12; drop the zero-fee guard;
drop the 32,767 guard; lease Closed → sold; `find_map` back to `rets_class`.

### Commit sequence

insgt-api, `feat/hoa-frequency` (2a):

1. `feat: add hoa_frequency to listings` — migration
2. `chore: backfill hoa_frequency to monthly for existing fees` — migration
3. `feat: expose the HOA frequency on listings` — model, helpers, virtual hash, monthly on save, specs
4. `feat: print the HOA frequency on the listing PDF and in the description facts`

insgt-virtual-tour: 5. `feat: show the HOA frequency on the property website`
insgt-ops: 6. `feat: edit the HOA frequency on the listing MLS form`
insgt-app: 7. `feat: show and edit the HOA frequency` · 8. `fix: list Rented as a listing status`

insgt-api, `fix/crmls-mapping-defects` (2b):

8a. `feat: accept the HOA frequency on listing saves`
9. `fix: store the CRMLS HOA fee with its frequency`
10. `fix: show a CRMLS lease as for rent and rented`
11. `chore: remove the CRMLS office hash that was never stored`
12. `chore: remove the CRMLS bedroom mapping the feed cannot fill`
13. `test: pin the HOA frequency and lease rules in the contract spec`

insgt-platform: 14. `docs: add the CRMLS mapping defects plan` (this file, before implementation) ·
15. `docs: record the HOA frequency and CRMLS mapping slice` — design v2 (rules 4.9 HOA, 4.10
listing class; §7 loses the HOA bullet), `docs/data-model.md`, codebase notes, shift memo, review
records per repo, and one runbook covering the three deploy steps and the hand correction.

### Verification and shift memo

**2a**, after the engineer has run the migrations in dev:

| Check | Expected | Basis |
|---|---|---|
| Schema diff | one line: `t.integer "hoa_frequency", limit: 2` | migration |
| Rows with `hoa_frequency` = 1 | 2,250 of 8,911 | every row with an `hoa_price` |
| Rows with a frequency and no price | 0 | backfill predicate |
| Rows with a price and no frequency | 0 | backfill predicate |
| Property website and PDF for a listing with a fee | identical to before: `HOA/mo.` | all rows are monthly |

**2b**, in one transaction rolled back at the end, events, mail and Sidekiq stubbed: snapshot
`hoa_price`, `hoa_frequency`, `listing_status_type`, `show_hoa`, the feature rows and the
`listing_rooms` rows for `Listing.find_active_imports_for(70)`; run `Crmls.load_listings`; diff. The
memo lists every listing that moved, with the raw fee, the frequency, `show_hoa`, and whether REcore
still finds it.

| Check | Expected | Basis |
|---|---|---|
| Listings selected | 651 | recounted after the production sync, 2026-11-18, before any code |
| Listings that gain a fee | 409: 387 monthly, 18 annually, 4 quarterly | fee above zero with a known frequency |
| Of those, found by the MLS today / reading a stale payload | 49 / 360 | `mls_listings.import_error` |
| Of those, `show_hoa` true | 157 | recount |
| Fee above zero left nil | 4 | blank frequency |
| Listings that keep a typed fee | 6, all `monthly` | 9 selected rows have no payload; 6 of them hold a fee |
| Listings that lose a fee | 0 | none with a payload has one |
| Largest fee written | 2,449 | largest rounded fee in the selected payloads |
| Every annual fee written equals the payload's `AssociationFee`, undivided | 18 of 18 | rule |
| The three fees with cents: `297.20`, `427.50`, `631.22` | 297, 428, 631 | rounding |
| `listing_status_type` moves | 0 | no selected listing holds a lease payload |
| `listing_rooms` and feature rows changed | 0 | nothing maps to them differently |
| Order events | 0 | no status moves |

Post-deploy, 2b, after the first hourly run that started after the release:

- `Listing.find_active_imports_for(70).where.not(hoa_price: nil).count` is near 63% of the selection
  (409 + 6 of 651).
- `Listing.where.not(hoa_price: nil).where(hoa_frequency: nil).count` is what it was before the release.
- One `annually` listing: the property website reads `+$N HOA/yr.` with N the payload's fee.
- One `monthly` listing: unchanged wording, N the payload's fee rounded to the dollar.
- `Listing.where(hoa_price: 0, hoa_frequency: [2, 3]).count` is 0.
- The check-in arrives and there is no ops email.

Rollback. The readers are never rolled back while a non-monthly fee exists.

- **2b:** revert the release. The API stops accepting the frequency and the import goes back to
  writing nil to `hoa_price` hourly for the listings it selects. Fees outside the selection keep
  their quarterly or annual frequency, and stay correctly labelled because the 2a readers are still
  live. The runbook then runs `UPDATE listings SET hoa_frequency = NULL WHERE hoa_price IS NULL`.
  A lease moved to Rented keeps status 8; an on-demand sync of it under the reverted code maps it to
  Sold and fires `listing_sold`, as slice 1 does to any closed lease.
- **2a:** only after `Listing.where(hoa_frequency: [2, 3]).count` is 0. If it is not, each such row
  is resolved first (the fee cleared, or re-entered as monthly); the runbook lists them. Then the
  clients, then the API. The column stays and is ignored.

### Risks

- **Out-of-order release.** 2b before a 2a reader prints yearly fees as monthly. The runbook makes
  step 3 conditional on a check of each client's deployed commit.
- **Most new values come from stale payloads.** 359 of the 406 are listings REcore no longer finds
  (design §7). The fee shown is as old as everything else on them.
- **Rentals on on-demand sync.** 81 held rentals are let; any of them synced after 2b moves to
  Rented, which is correct and visible. The memo cannot count them: they are outside the selection.
- **Leases slice 1 has already marked Sold** (none can exist until slice 1 deploys; no stored
  payload is a lease today) are outside the selection and are corrected by hand
  (decision 6). The runbook gives the query and the `update_columns` statement, no event. They are
  a second cohort in the shift memo: listing id, old and new status, and a check that no order
  event was written. Zero rows is recorded as zero.
- **Slice 1's shift memo is about the transport.** 2b is released after slice 1 has passed its own
  post-deploy checks, so the two memos stay separate.
- **Production counts differ from dev.** The memo is rerun against production before 2b merges.

### Open questions for the engineer

None. Decisions 1 to 14 answer every question raised.

### Unverified

- Whether either Angular form sends only a fixed list of fields on save, which would drop
  `hoaFrequency` silently. Each client's own survey checks this before its first commit.
- What insgt-app's MLS edit dialog saves when the stored status has no option.
- Whether `"Residential Lease"` is the only lease `PropertyType`. All 84 probed rentals carry it.
- The `StandardStatus` of a lease that expired unlet; none was found.
- Production counts for every expectation.
- What `listing_pending` and `listing_sold` send past `order_event.rb` (design §8).

## Plan review

Two runs, both `gpt-6-astra` at `max`, sandbox `danger-full-access` in worktree mode (`codex sandbox
true` failed the probe), detached worktree at `c767595852b268ee0421c7c27e69aa5a6694b6db`, the head
of the slice 1 branch. No `.env` in the worktree.

### Round 1 — the first plan (monthly conversion), 2026-11-18 14:36:57 → 14:48:27 UTC

66 commands, 177,073 tokens. Snapshot sha256 `b4951ed7…863c83`, unchanged. Worktree clean at the
base SHA afterwards; the real tree unchanged.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | major | fixed | `'A'` still matches Active (`crmls_transform.rb:77`); the example expects 1 |
| P2 | minor | fixed | `ListingRoom` fails validation and does not raise on `new`; `Sandicor.load_listing` does not recurse. Both statements corrected |
| P3 | minor | fixed | The slice 1 memo also records two status corrections. Risk reworded |
| P4 | major | fixed | The mappings differ in `:value`, so `find_map` is testable. Five examples; reverting it is a deliberate break |
| P5 | major | fixed, then superseded in part | Contract and load examples added. The rounding and division cases went with the monthly conversion |
| P6 | blocker | fixed in part, re-graded minor | Rollback text corrected. Not taken: rollback machinery; the event it describes is what slice 1 does to any closed lease |
| P7 | major | decided | Decision 6: corrected by hand |
| P8 | blocker | decided | Decision 7: insgt-app gains Rented. The claim that both clients list 8 was false and is corrected |
| P9 | minor | fixed | The Monthly spot check compares the rounded fee |
| P10 | major | decided | Decision 2: stacking is the engineer's explicit exception |

### Round 2 — the `hoa_frequency` plan, 2026-11-18 16:49:13 → 17:00:59 UTC

49 commands, 225,962 tokens. Session header matches the command. Snapshot sha256 `2f1a172a…2a1435`,
unchanged. Worktree clean at the base SHA afterwards; the real tree unchanged. The reviewer did not
reproduce the database or vendor counts. Decisions 9 to 11 and open question 1 were added after the
snapshot. No third run: the fixes below add one commit and change no migration's shape.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | major | fixed | Verified `predeploy-review-rails` §3 and the precedent. The backfill uses a migration-local model, and the exception to "backfills belong in a Sidekiq job" is recorded with its reason |
| P2 | blocker | fixed | Verified at `form-field.component.html:52`. The dialog converts `"null"` to `null`; a Cypress case clears only the select |
| P3 | major | fixed | Validation moved to the enum's `validate:` option (verified in the installed ActiveRecord 8.1.4.1), so it runs inside the action after authorization. `POST`, explicit null, 401 and other-account cases added |
| P4 | major | rejected | The slice changes one suffix in a facts line and one in a PDF price part. It does not touch the system prompt, the `ai_*` resolver or any photo path; specs for those are a standing gap, not this slice's |
| P5 | major | fixed | Rendered tests for both partials; a Cypress assertion on `basic-info` |
| P6 | minor | fixed | Rounding happens first; the zero and 32,767 checks apply to the rounded figure. Cases added |
| P7 | blocker | fixed | Verified: 2a's API would have accepted Annually from a new form while another reader still said monthly. 2a no longer accepts the frequency; accepting it is 2b's first commit |
| P8 | blocker | fixed | Rollback rewritten: readers stay until no quarterly or annual fee exists |
| P9 | blocker | fixed in part, re-graded minor | Verified `app.component.ts:162`. A stale insgt-app tab can show an annual fee as monthly to the agent until refreshed; accepted and documented. Its writes are handled: no key means monthly. Not taken: a client version boundary |
| P10 | major | fixed | The hand-corrected leases are a second memo cohort |

Challenges to logged decisions: none.

## After approval — what the implementation and the review changed (2026-11-18)

The plan above is as approved. Where the work departed from it, the finished design is
`docs/architecture/crmls-recore.md` v2, and where the two disagree that document is right.

| Plan said | What happened | Decided by |
|---|---|---|
| Docs branch from `main` | Restacked onto `docs/crmls-recore`, where the design document lives. That branch already conflicts with `main` in two files (slice 1's plan was also committed to `main` separately, and `rails-upgrade-codebase-notes.md` moved on); unresolved, slice 1's to settle | Implementation |
| Migration DEPLOY NOTE: "no ordering constraint", backfill "before the release" | Wrong. The enum makes every `Listing` load raise until the column exists, and insgt-api has no release phase: maintenance on, push, migrate, maintenance off | Review, round 2 (Claude) |
| 2b commit order: HOA, lease, accept | Lease, accept, HOA. All six ship in one release | Implementation |
| Rule 4.9 as written | Plus: the frequency is stripped before matching, because the loader strips mapped values in place in mapping order | Review, round 1 (Codex) |
| A fee above 32,767 is nil (import only) | Plus: the API answers a form save above it with 422 instead of a 500, and both forms refuse it first | Review, round 1 (Claude and Codex) |
| Forms: "a new fee defaults the select to Monthly" | Made exact: Monthly only when there was no fee before; an edited fee keeps its period, "No period" included. The first implementation set Monthly on any fee change with no period | Review, round 1 (Codex) |
| insgt-app dialog subscription "ends with the discarded control" | It did not; the dialog now ends it before subscribing to the rebuilt form | Review, round 1 (Claude and Codex) |
| Cypress | insgt-ops 8 cases, all stubbed; insgt-app 9 cases, real sign-in with the order rewritten in flight and saves stubbed. Real-API writes were not added: the dev database is a production restore | Review |
| Shift memo against production before 2b merges | The dev database was synced from production on 2026-11-18 and the engineer confirmed its counts are production's; the memo is that run | Engineer |
| Verification: fees found / stale 47 / 359, 406 total | 49 / 360, 409 total, after the sync. All 157 fees that reach a property website are on stale payloads | Verification |
| Spec counts | insgt-api 2,299 examples (slice 1 ended at 2,231); insgt-virtual-tour 32 runs; insgt-ops 625 Vitest and 11 Cypress; insgt-app 17 Vitest in the new spec and 12 Cypress | Implementation |

### Decisions from the engineer after the review (2026-11-18)

15. Any `PropertyType` ending in "Lease" is a lease, not only `'Residential Lease'`. Its own commit
    on 2b, `f8689a0e`, because it is a new decision rather than a review fix.
16. The forms remember the period across an empty fee field: clearing the fee empties the select,
    and typing a fee again restores the period it had ("No period" included). Only a fee that
    never existed in the form starts as Monthly.
17. insgt-ops: Price per sqft moves up to the row of prices, so the HOA fee and its frequency share
    the second row (with Sale status and Property type).
18. insgt-app: the three prices on one row, the HOA fee and frequency together on a row of their own,
    beds and baths on a third. Dan set the final columns himself in `mls-edit.dialog.html`; they
    were committed as he left them.

These came after both review rounds and were not reviewed by Codex. Each was built red-green with
a deliberate break.

