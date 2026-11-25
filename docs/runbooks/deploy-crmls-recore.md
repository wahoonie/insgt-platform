# Runbook: CRMLS REcore — move the listing sync from RETS to the REcore Web API

**Last updated:** 2026-11-25
**Repos:** insgt-api (one push); platform repo for the write-back
**Estimated duration:** ~10 min for the config vars and the push; one check after the first hourly
import that starts after the release; one check 24 h later
**Deadline:** CRMLS switches RETS off on **2027-01-25**. After that date there is no rollback.
**Status:** Implemented and verified in development 2026-11-16; two review rounds of
`predeploy-review-rails` done the same day, two findings left open with reasons
(`docs/architecture/reviews/2026-11-16-slice-1-insgt-api.md`). Awaiting Dan's push and merge.

## Summary

Ships `docs/architecture/crmls-recore.md`. Branch `feat/crmls-recore-web-api`, 13 commits off
`master` `24309546`, ending at `c7675958`. The hourly `import_listings` task and the on-demand sync in insgt-ops read CRMLS
listings from REcore instead of RETS. Mapping, storage and every caller are unchanged.

**No migration, no DDL, no gem change, no client release. Two new config vars.**

What a person will see change is in `docs/architecture/crmls-recore-shift-memo-2026-11-16.md`:
shorter number text on lot size and garage spaces, RESO wording on some features, and listings that
closed long ago finally reading Sold.

## Before the push

1. **Set the two config vars.** Without them the release still boots, but every hourly run emails
   ops "Crmls Login Failure" and imports nothing.

   ```bash
   heroku config:set CRMLS_RECORE_SERVER_TOKEN=<server token> CRMLS_RECORE_DATASET=crmls -a insgtapi
   ```

   The dataset code is the literal `crmls`. A UUID from the REcore dashboard is not the dataset code
   and is answered with 404 "Dataset not found".

2. **Confirm the REcore application has no IP allowlist.** Heroku dynos have no fixed address, and a
   token restricted to listed addresses is refused. This was not checked from the dev container.

3. **Leave the four RETS vars in place** (`CRMLS_LOGIN_URL`, `CRMLS_USERNAME`, `CRMLS_PASSWORD`,
   `CRMLS_RETS_VERSION`). They are the rollback.

4. **Record the before numbers** in a production console:

   ```ruby
   MlsListing.where(organization_id: 70).where.not(import_error: nil).count
   MlsImport.where(organization_id: 70).last.attributes.slice('total_listings', 'total_updated', 'duration', 'created_at')
   Listing.find_active_imports_for(70).where(listing_status_type: 3).count
   MlsListing.where(organization_id: 70).where("data::text LIKE '%APIModificationTimestamp%'").count
   ```

   The last count is the stored records that came from REcore, and should be 0.

## The push

Merge `feat/crmls-recore-web-api` into `master` and push to Heroku in the usual way. Note the
release time: a Scheduler dyno already running at the release keeps the old code until it exits.

## After the first hourly import that started after the release

A run's start is `created_at - duration`.

| Check | Expected |
| :-- | :-- |
| `MlsImport.where(organization_id: 70).last` | `total_listings` 654–659; `total_updated` about the number of listings REcore finds (dev: 73 of 655), because the signature version changed; `duration` under 60 s (dev: 8 s of requests, against 255 s under RETS) |
| `MlsListing.where(organization_id: 70).where("data::text LIKE '%APIModificationTimestamp%'").count` | At least that run's `total_updated`, up from 0. This is the proof the run read REcore: only a REcore record carries `APIModificationTimestamp` and `CRMLS_` keys (dev, 2026-11-25: 3,968 of 3,969 stored records had neither; the one with both came from a REcore sync). Still 0 means the run went through RETS |
| Papertrail, from the run's start to its end | No `Rets::Client` lines; under RETS every run writes `Rets::Client: Use cached metadata` or a cached-metadata-out-of-date or -unavailable line. REcore writes nothing on success, and Heroku's router logs only inbound requests, so there is no REcore line to look for. The scheduler dyno exits under a minute after it starts |
| Honeybadger check-in for `import_listings` | Arrives |
| ops@ inbox | No "Crmls Login Failure" and no "Crmls Request Failure" |
| `MlsListing.where(organization_id: 70).where.not(import_error: nil).count` | No higher than before, give or take listings that left the market that hour |
| `GET /listings/mls_quota` | Lists the run |
| Order events | No burst of `listing_sold` or `listing_pending`. Listings REcore brings back as Closed are corrected silently |
| `Listing.find_active_imports_for(70).where(listing_status_type: 3).count` | May rise by the old closings REcore still returns (dev: 2) |

Then, for one listing that is Active in the MLS: its page shows the same price, size, beds and
baths as before, and days on market is what the MLS shows for it today.

## After the second hourly import

`total_updated` drops to the listings that really changed, plus, on the first run of each Pacific
day, every listing still on the market (their days-on-market count moves once a day, as it did
under RETS).

## 24 hours later

- No "Crmls Request Failure" email. One is not an incident: the run stops at the first failed
  request and the next hour retries. A run of them is.
- Sync is still on for the listings it was on for:
  `Listing.find_active_imports_for(70).count` is within the normal daily drift of the before number.

## Rollback

Until 2027-01-25: revert the release. Stored payloads keep the strings-and-arrays shape, so the
previous release reads them; its next hourly run computes a version 2 signature, sees every row as
changed and rewrites them from RETS. Nothing needs to be cleaned up by hand.

Two things a rollback does not undo: listings REcore corrected to Sold stay Sold (RETS returns
nothing for them, so nothing overwrites the status), and their sold prices stay.

After 2027-01-25 RETS is off. Remove the four RETS config vars then.

## Open items

- `260025584SD` is Active in RETS and absent from REcore. One listing; ask REcore support.
- Expired and Withdrawn listings were not seen in either feed during verification.
