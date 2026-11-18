# CRMLS REcore — codebase notes

The `file:line` map for `insgt-platform/docs/architecture/crmls-recore.md`. Read at Phase 0 of any
slice that touches the CRMLS listing sync; verify the entries the slice depends on before surveying
fresh. Flat and factual: file, line, what it is, which commit put it there. Paths are
`apps/insgt-api`.

Established 2026-11-16 for slice 1, against insgt-api `feat/crmls-recore-web-api` at `c7675958`
(13 commits off `master` `24309546`). Line numbers are **post-slice**. A moved line is a reason to
update this file, not to distrust it.

## The client

| File | Line | What it is | Commit |
| :-- | :-- | :-- | :-- |
| `lib/recore_client.rb` | 50–59 | `BASE_URL`, `PROPERTY_RESOURCE`, `LISTING_ID_FORMAT`, the three per-phase timeouts, `TOTAL_TIMEOUT_SECONDS = 25`, `MAX_PAGE_SIZE = 200` | `46f131be`, `bbadddc2`, `58c9f5e0` |
| `lib/recore_client.rb` | 61 | `TRANSPORT_ERRORS`, including `Net::HTTPBadResponse`, `Net::HTTPHeaderSyntaxError` and `Zlib::Error`, which inherit from none of the others | `46f131be`, `e034700e` |
| `lib/recore_client.rb` | 69 | `RequestError(status_code:, response_body:)` — every outcome that is not a valid, complete result | `46f131be` |
| `lib/recore_client.rb` | 79 | `.valid_listing_id?` — callers check before sending and decide what a refused id means | `46f131be` |
| `lib/recore_client.rb` | 95 | `#properties(listing_ids)` — the only public call. `[]` means REcore answered and has none of them. `ArgumentError` for an invalid id or more than 200 ids | `46f131be`, `bbadddc2` |
| `lib/recore_client.rb` | 114 | the whole request inside `Timeout.timeout(TOTAL_TIMEOUT_SECONDS)` | `58c9f5e0` |
| `lib/recore_client.rb` | 130 | `connection_for` — `max_retries = 0` and the three timeouts | `46f131be` |
| `lib/recore_client.rb` | 140–159 | `records_from`, `complete_result?`, `loadable_record?` — the rule for what a 200 must be (design §4.1) | `bbadddc2` |

## The importer

| File | Line | What it is | Commit |
| :-- | :-- | :-- | :-- |
| `lib/crmls.rb` | 13–68 | ARCHITECTURE NOTES: transport, normalization, prefixed fields, days on market, invariants, the `mls_signature` defect | `0f7348ac` onward |
| `lib/crmls.rb` | 72, 75 | `first_payload_listing_ids`, `returned_listing_ids` — filled during extract, read at load | `0f7348ac`, `2d5aca1f` |
| `lib/crmls.rb` | 77–98 | `MLS_ID = 70`, `BATCH_SIZE = 20`, `PREFIXED_FIELDS`, `LIVE_DAYS_ON_MARKET_STATUSES`, `MARKET_TIME_ZONE`, `INVALID_MLS_NUMBER` | `0f7348ac`, `2aaebc73`, `c7675958` |
| `lib/crmls.rb` | 108 | `.import` — extract, then load with the suppressed ids | `0f7348ac` |
| `lib/crmls.rb` | 115 | `.normalize_record` — RETS shape, prefixed-field copy, days on market (design §4.5–4.7) | `0f7348ac`, `8515f289` |
| `lib/crmls.rb` | 126 | `.market_date` — today in Pacific time; specs tagged `:recore` pin it | `2aaebc73` |
| `lib/crmls.rb` | 133 | `.live_days_on_market` — REcore's count plus days since `APIModificationTimestamp`; nil means "keep what REcore sent" | `8515f289` |
| `lib/crmls.rb` | 165 | `.extract_and_load_listing` — returns true only when REcore answered | `0f7348ac` |
| `lib/crmls.rb` | 183 | `.extract_listings` — returns early with `[]`, without raising, when setup failed; no `mls_imports` row | `0f7348ac` |
| `lib/crmls.rb` | 208 | `.load_listing(listing, suppress_events:)` — does not load a row marked `INVALID_MLS_NUMBER`; keeps a specific error instead of overwriting it with 'No record found' | `0f7348ac`, `c7675958` |
| `lib/crmls.rb` | 277, 308 | `.update_listing_values` — where `listing_pending` / `listing_sold` are decided, and where suppression clears them | legacy, `0f7348ac` |
| `lib/crmls.rb` | 406, 416 | `#extract` — batches newest first; `break unless import_batch` stops the run at the first failed request | `0f7348ac` |
| `lib/crmls.rb` | 422 | `#import_batch` — refused numbers at 424, `RequestError` rescue at 429, returned and first-payload detection at 454 and 457 | `0f7348ac`, `2d5aca1f` |
| `lib/crmls.rb` | 473 | `#event_suppressed_listing_ids` — the union the load must not announce | `2d5aca1f` |
| `lib/crmls.rb` | 479 | signature version 3 | `0f7348ac` |
| `lib/crmls.rb` | 494, 503 | `connect` ("Crmls Login Failure") and `report_request_failure` ("Crmls Request Failure") | `0f7348ac` |
| `app/models/listing.rb` | 142–157 | `sync_right_now` — Sandicor and CRMLS share one branch (147); sync is turned off only when `completed` (153) and the row reads 'No record found' | `0894c63f` |
| `lib/tasks/scheduler.rake` | 17, 22–23 | `Crmls.import`, then the Honeybadger check-in | unchanged |
| `app/models/crmls_feed.rb`, `app/models/crmls_transform.rb` | — | mapping and value transforms; untouched by the slice | legacy |
| `app/models/crmls_metadata.rb` | — | deleted; it was the `rets` gem's metadata cache adapter | `a74710af` |

## Specs

| File | Examples | What it pins |
| :-- | --: | :-- |
| `spec/architecture/crmls_recore_spec.rb` | 30 | The contract: constants, status integers, normalized shape, days on market, status events, "No record found is never written after …" |
| `spec/lib/recore_client_spec.rb` | 29 | Query shape, bearer header, every failure mode, connection settings, the deadline |
| `spec/lib/crmls_import_batch_spec.rb` | 12 | Extract: stored payload, signature, absence, refusal, first-payload and returned ids, failed request, stop after failure |
| `spec/lib/crmls_load_listing_spec.rb` | 16 | Load: mapped values, baths, address display, prefixed fields, lease, events and their suppression |
| `spec/lib/crmls_credentials_spec.rb` | 6 | Missing token or dataset: email, Honeybadger, no `mls_imports` row, no raise. Replaces `crmls_login_timeout_spec.rb` |
| `spec/requests/listings_mls_sync_spec.rb` | 5 | On-demand path through `PUT /listings/:id` |
| `spec/models/crmls_transform_spec.rb` | 18 | Status, address display, senior community, size and HOA transforms as literals |
| `spec/support/recore.rb` | — | `RecoreHelpers` and the `:recore` tag: blocks the network, fakes both env vars, pins `Crmls.market_date` to 2026-11-16 |
| `spec/fixtures/files/recore/property_{active,under_contract,closed,lease}.json` | — | Sanitized REcore records, JSON types as received |

## Traps

- **`spec/support/stripe.rb:14` allows unmatched HTTP for the whole suite.** A CRMLS spec without the
  `:recore` tag and with a missed stub would send a real request with the developer's token.
- **WebMock replaces the layer that retries.** "Exactly one request" does not prove `max_retries = 0`;
  the client spec asserts the setting on the connection object.
- **`listings.mls_signature` is never persisted** (0 of 655 rows in dev). Do not use it to tell
  whether a listing has been loaded before.
- **`mls_listings.data` outlives `import_error`.** A row reading 'No record found' usually still
  holds the last payload RETS returned, and the loader reloads it every hour.
- **`Listing.find_active_imports_for(70)` is mostly dead listings**: 581 of 655 in dev are found by
  neither transport.

## Slice 2 — HOA frequency and the mapping defects (2026-11-18)

Line numbers are at insgt-api `f8689a0e` (`fix/crmls-mapping-defects`, 11 commits on top of slice 1's
`c7675958`; the first four are `feat/hoa-frequency`, tip `7888d69d`), insgt-virtual-tour `8cfbe75`,
insgt-ops `f175a20a` and insgt-app `78fda41`, all on `feat/hoa-frequency` off `main`.

### insgt-api

| File | Line | What it is | Part |
| :-- | :-- | :-- | :-- |
| `db/migrate/20261118120000_add_hoa_frequency_to_listings.rb` | — | `listings.hoa_frequency`, smallint, nullable, no default. The release cannot run without it | 2a |
| `db/migrate/20261118120001_backfill_listings_hoa_frequency.rb` | — | every row with an `hoa_price` set to monthly (2,250 in dev); raises if any is left | 2a |
| `db/schema.rb` | 461 | `t.integer "hoa_frequency", limit: 2` | 2a |
| `app/models/listing.rb` | 52 | `enum :hoa_frequency`, `prefix: true`, `validate: { allow_nil: true }` (unknown value → 422, not `ArgumentError`) | 2a |
| `app/models/listing.rb` | 56, 108 | `HOA_FREQUENCY_SUFFIXES` and `.hoa_frequency_suffix` — the PDF wording | 2a |
| `app/models/listing.rb` | 63–64, 1106 | `HOA_PRICE_RANGE` and `#hoa_price_fits_column`, on the cast value | 2b |
| `app/models/listing.rb` | 66, 1114 | `before_save :clear_hoa_frequency_without_price` | 2a |
| `app/models/listing.rb` | 332, 491 | `find_virtual` selects the column; `inject_mls_info` serves `hoaFrequency` by name | 2a |
| `app/helpers/listings_helper.rb` | 5, 46 | `hoa_frequency` in `set_listing_virtual!` and `set_listing!` | 2a |
| `app/controllers/listings_controller.rb` | 201, 223 | `:hoa_frequency` permitted on create and update | 2b |
| `app/controllers/listings_controller.rb` | 246 | `#assign_hoa_frequency` — a fee without the key stores monthly; in 2a it ignored the key entirely | 2a, 2b |
| `app/models/listing_pdf.rb` | 580 | price line suffix by frequency | 2a |
| `app/services/listing_description_service.rb` | 278, 331–333 | `HOA_PERIODS`, `#build_hoa_line` | 2a |
| `app/models/crmls_transform.rb` | 10–11, 100, 125 | `LEASE_PROPERTY_TYPE_SUFFIX`, `LEASE_STATUSES`, applied in `transform_listing_status_type` through `lease?` (any `PropertyType` ending in "Lease") | 2b |
| `app/models/crmls_transform.rb` | 16, 21 | `HOA_FREQUENCIES`, `HOA_PRICE_MAXIMUM` | 2b |
| `app/models/crmls_transform.rb` | 60, 65, 73 | `transform_hoa`, `transform_hoa_frequency`, both from `hoa_fee` | 2b |
| `app/models/crmls_feed.rb` | 76, 81 | `hoa_price` and `hoa_frequency` mappings; `organizations:` and `bedrooms:` removed | 2b |
| `lib/crmls.rb` | 46–58 | ARCHITECTURE NOTES: HOA, lease, what the feed does not have | 2b |
| `lib/crmls.rb` | 216–217 | `find_map` reads `raw_listing['PropertyType']` | 2b |
| `lib/crmls.rb` | — | removed: `update_listing_organizations`, `update_listing_rooms`, `update_listing_bedroom`, `find_room_type` | 2b |

| Spec | What it pins |
| :-- | :-- |
| `spec/models/listing_spec.rb` (`hoa_frequency`) | enum integers, NULL allowed, cleared with the fee, unknown value invalid |
| `spec/requests/listings_hoa_frequency_spec.rb` (20) | all three payloads, monthly-without-key, explicit null, 422 for unknown and for 36,000, 32,767 accepted, 401 and other-account refusal |
| `spec/models/listing_pdf_hoa_spec.rb` (5), `spec/services/listing_description_service_hoa_spec.rb` (5) | wording per frequency and with none |
| `spec/models/crmls_transform_spec.rb` | lease statuses, `L_Class` gone, HOA pair: undivided, rounding, bounds, unknown frequencies |
| `spec/lib/crmls_load_listing_spec.rb` | lease For Rent and Rented, lease Pending with and without suppression, `find_map`, HOA stored, padded frequency, second fee ignored, typed fee replaced, rooms untouched |
| `spec/architecture/crmls_recore_spec.rb` 59, 103 | contract: "the HOA fee", "a lease" |

### Clients

| Repo | File | Line | What it is |
| :-- | :-- | :-- | :-- |
| insgt-virtual-tour | `app/helpers/application_helper.rb` | 7, 13 | `HOA_PERIOD_LABELS`, `#hoa_period_label` |
| insgt-virtual-tour | `app/views/components/_pricing.html.erb`, `_property_table.html.erb` | 19, 38 | the label beside the fee |
| insgt-virtual-tour | `test/helpers/application_helper_test.rb` | — | helper and both partials rendered |
| insgt-ops | `src/app/shared/models/listing.model.ts` | 30, 138, 148 | `hoaFrequency`, `hoaFrequencies`, `HOA_PRICE_MAXIMUM` |
| insgt-ops | `src/app/shared/models/listing.model.ts` | 166, 187 | `hoaFrequencyForFee(previousFee, fee, frequency, periodBeforeClearing)`, `hoaPeriodBeforeClearing` |
| insgt-ops | `src/app/listings/mls-form/listing-mls-form.component.ts` | 91, 93, 118 | max validator, frequency control, the remembered period for the life of the form |
| insgt-ops | `src/app/listings/mls-form/listing-mls-form.component.html` | 107, 116, 123 | Price per sqft on the price row; HOA fee and frequency on the second row |
| insgt-ops | `cypress/e2e/listings/listing-hoa-frequency.cy.ts` | — | 11 cases, all stubbed, including the row layout |
| insgt-app | `src/app/listings/store/hoa-frequency.model.ts` | 26, 36 | `HoaFrequencies`, `HOA_PRICE_MAXIMUM` |
| insgt-app | `src/app/listings/store/hoa-frequency.model.ts` | 50, 55, 65, 86, 101 | `asHoaFrequency`, `hoaFeeLabel`, `hoaFrequencyForFee`, `hoaPeriodBeforeClearing`, `hoaFrequencyForPayload` |
| insgt-app | `src/app/listings/store/listing.model.ts` | 28, 49, 139 | Rented (8), `hoaFrequency`, the select field definition; the fee's max validator just above |
| insgt-app | `src/app/orders/mls/edit/mls-edit.dialog.ts` | 87, 191, 329, 335 | held subscription, payload normalization, `observeHoaFee`, the remembered period for the life of one form |
| insgt-app | `src/app/orders/mls/edit/mls-edit.dialog.html` | 177, 183, 191 | HOA fee and frequency on their own row; beds start a new grid below (Dan's layout) |
| insgt-app | `src/app/listings/basic-info/basic-info.component.ts` | 32 | `hoaLabel` |
| insgt-app | `cypress/e2e/listing-hoa-frequency.cy.ts` | — | 12 cases; real sign-in, order rewritten in flight, saves stubbed, including the row layout |

### Traps added by slice 2

- **The 2a release cannot run before its migration.** Rails raises "Undeclared attribute type for
  enum" on every `Listing` load while `hoa_frequency` is missing. No release phase: maintenance on,
  push, migrate, maintenance off.
- **`update_listing_values` strips mapped values in place, in mapping order.** A transform that
  reads another key of the payload sees it unstripped if that key is mapped later. `hoa_fee` strips
  the frequency for that reason.
- **insgt-app's shared `form-field` select holds its blank option as the string `"null"`.** Anything
  bound to a nullable select must normalize it before saving (`hoaFrequencyForPayload`).
- **`mat-select` shows an empty trigger for a null value**, not the text of a null-valued option.
- **`mls_listings.data` is a JSON string, not a JSON object.** `json_typeof(data)` is `string`, so
  SQL `data->>'Key'` is NULL on every row and a count built on it reads 0. Parse in Ruby until the
  string is gone (`data = JSON.parse(data) while data.is_a?(String)`).
- **A Cypress run hits whatever the dev server serves now.** A layout assertion failed once because
  the template was being edited mid-run; a failing run is worth a look at the file's mtime before
  the code.
- **A cherry-pick sequence in insgt-api can stop on "local changes would be overwritten" with a
  clean tree.** VirtioFS reports changed attributes just after a pick. Run `git update-index -q
  --refresh` and pick one commit at a time.

## Rows in other notes files this slice made stale

`docs/architecture/rails-upgrade-codebase-notes.md`: the `lib/crmls.rb` rows (line count, the early
return, the `rescue`/`ensure` blocks) were amended in the same commit as this file. The copy of that
file on `docs/rails-upgrade-slice-5`, unmerged when this was written, will need the same amendment
when it merges.
