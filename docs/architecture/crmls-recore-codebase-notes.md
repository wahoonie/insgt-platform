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

## Rows in other notes files this slice made stale

`docs/architecture/rails-upgrade-codebase-notes.md`: the `lib/crmls.rb` rows (line count, the early
return, the `rescue`/`ensure` blocks) were amended in the same commit as this file. The copy of that
file on `docs/rails-upgrade-slice-5`, unmerged when this was written, will need the same amendment
when it merges.
