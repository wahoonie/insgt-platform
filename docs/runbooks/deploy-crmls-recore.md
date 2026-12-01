# Runbook: CRMLS REcore — move the listing sync from RETS to the REcore Web API

**Last updated:** 2026-12-01
**Repos:** insgt-api (push 1 of the CRMLS sequence, shared with slice 2a); platform repo for the
write-back
**Estimated duration:** ~5 min for the config vars and the before numbers; the push itself is
`deploy-crmls-mapping-defects.md` step 1; one check after the first hourly import that starts after
the release, one after the second, one 24 h later
**Deadline:** CRMLS switches RETS off on **2027-01-25**. After that date there is no rollback.
**Status:** Deployed 2026-12-01: push 1 is Heroku v686, released 11:52 UTC (deploy log in
`deploy-crmls-mapping-defects.md`). The first hourly import's checks passed; the second import's
check has no record yet, and the 24-hour checks are due 2026-12-02 from 11:53 UTC. Implemented and
verified in development 2026-11-16; two review rounds of `predeploy-review-rails` done the same day,
two findings left open with reasons (`docs/architecture/reviews/2026-11-16-slice-1-insgt-api.md`).
Order rewritten 2026-11-30: slice 1 ships in one release with slice 2a, and slice 2 no longer waits
24 hours for it.

## Where this sits in the order

Slice 1 ships in the same release as slice 2a, and slice 2b follows the same day, because 2b fixes a
defect slice 1 introduces: an on-demand sync of a let lease writes Sold and fires `listing_sold`.
`deploy-crmls-mapping-defects.md` holds the whole order and the push commands. This runbook holds
slice 1's preparation, its checks and its rollback.

1. **Before push 1** (this runbook).
2. **Push 1: slice 1 + 2a**, under maintenance mode (`deploy-crmls-mapping-defects.md` step 1).
3. **After the first hourly import** (this runbook). Every check passes before the clients ship.
4. **The three clients, then push 2: 2b** (`deploy-crmls-mapping-defects.md` steps 2 and 3).
5. **24 hours after push 1** (this runbook). Push 2 is live by then.

Step 3 is the last point where rolling slice 1 back is a single release revert. Its later checks run
with 2b live, so a failure there is rolled back along the whole chain (Rollback, below).

## Summary

Ships `docs/architecture/crmls-recore.md`. Slice 1 is 13 commits off `master` `24309546`, ending at
`c7675958`; push 1 carries them with slice 2a's 4 commits on top, tip `7888d69d`. The hourly
`import_listings` task and the on-demand sync in insgt-ops read CRMLS listings from REcore instead
of RETS. Mapping, storage and every caller are unchanged.

**Slice 1 has no migration, no DDL, no gem change and no client release. Two new config vars.**
Push 1's maintenance mode and migrations belong to slice 2a.

What a person will see change is in `docs/architecture/crmls-recore-shift-memo-2026-11-16.md`:
shorter number text on lot size and garage spaces, RESO wording on some features, and listings that
closed long ago finally reading Sold.

## Before push 1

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
   Listing.find_active_imports_for(70).count
   ```

   The fourth count is the stored records that came from REcore, and should be 0. The last is the
   baseline for the first import's `total_listings` and for the 24-hour check.

   Recorded 2026-12-01:
   ```
    => 1063
    => {"total_listings" => 643, "total_updated" => 0, "duration" => 324, "created_at" => 2026-12-01 11:35:44.782431000 UTC +00:00}
    => 0
    => 0
    => 643
    ```

## Push 1

Run `deploy-crmls-mapping-defects.md` step 1. Slice 1 needs nothing beyond a normal push; the
maintenance mode and migrations there are for 2a. Note the release time: a Scheduler dyno already
running at the release keeps the old code until it exits.

## After the first hourly import that started after push 1

A run's start is `created_at - duration`. **This is the gate for the clients.** If any check fails,
roll back (below) and stop; nothing else ships.

| Check | Expected |
| :-- | :-- |
| `MlsImport.where(organization_id: 70).last` | `total_listings` equal to the before count of `Listing.find_active_imports_for(70)`, give or take listings added or taken off import that hour: it counts the stored listings the run syncs, not what REcore returns; `total_updated` about the number of listings REcore finds (dev: 73 of 655), because the signature version changed; `duration` under 60 s (dev: 8 s of requests, against 255 s under RETS) |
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

All pass: go on to `deploy-crmls-mapping-defects.md` step 2.

Recorded 2026-12-01:
```
  Papertrail - no errors
  ops@inbox - no errors
  No new order events
  Honeybadger - no errors
```

```
  ➜  insgt-api git:(master) heroku run console -a insgtapi
Running console on ⬢ insgtapi... up, run.5308
W, [2026-12-01T12:03:12.822918 #2]  WARN -- : Generating image variants require the image_processing gem. Please add `gem "image_processing", "~> 1.2"` to your Gemfile or set `config.active_storage.variant_processor = :disabled`.
Loading production environment (Rails 8.1.4.1)
insight-app(prod):001> MlsImport.where(organization_id: 70).last
=>
#<MlsImport:0x00007250b24aeaf0
 id: 213147,
 organization_id: 70,
 total_listings: 643,
 total_updated: 57,
 duration: 7,
 created_at: "2026-12-01 11:59:55.606543000 +0000",
 updated_at: "2026-12-01 11:59:55.606543000 +0000">
insight-app(prod):002> MlsListing.where(organization_id: 70).where("data::text LIKE '%APIModificationTimestamp%'").count
=> 57
insight-app(prod):003> MlsListing.where(organization_id: 70).where.not(import_error: nil).count
=> 1062
insight-app(prod):004> Listing.find_active_imports_for(70).where(listing_status_type: 3).count
=> 0
insight-app(prod):005>
```

## After the second hourly import

`total_updated` drops to the listings that really changed, plus, on the first run of each Pacific
day, every listing still on the market (their days-on-market count moves once a day, as it did
under RETS).

## 24 hours after push 1

Push 2 is live by now, so a failure here is rolled back along the whole chain.

- No "Crmls Request Failure" email. One is not an incident: the run stops at the first failed
  request and the next hour retries. A run of them is.
- Sync is still on for the listings it was on for:
  `Listing.find_active_imports_for(70).count` is within the normal daily drift of the before number.

## Rollback

Until 2027-01-25. How far the sequence has got decides the steps:

- **After push 1, before the clients:** revert the release. Slice 1 and 2a go together. The
  `hoa_frequency` column and its backfill stay, unread by the previous release, so no migration is
  reversed. If push 1 ships again later, `deploy-crmls-mapping-defects.md` step 1's reconcile labels
  any fee saved in between.
- **After the clients, before push 2:** roll the three clients back first, then revert the release.
  The clients read `hoaFrequency` from the API, and without it they print "HOA" with no period beside
  every fee. No quarterly or annual fee exists yet, so rolling them back is safe.
- **After push 2:** follow the rollback in `deploy-crmls-mapping-defects.md`: 2b first, the clients
  only once no quarterly or annual fee is left, then this release.

In every case, stored payloads keep the strings-and-arrays shape, so the previous release reads them;
its next hourly run computes a version 2 signature, sees every row as changed and rewrites them from
RETS. Nothing needs to be cleaned up by hand.

Three things a rollback does not undo: listings REcore corrected to Sold stay Sold (RETS returns
nothing for them, so nothing overwrites the status), their sold prices stay, and a let lease an
on-demand sync marked Sold stays Sold (`deploy-crmls-mapping-defects.md` step 3 counts those).

After 2027-01-25 RETS is off. Remove the four RETS config vars then.

## Open items

- `260025584SD` is Active in RETS and absent from REcore. One listing; ask REcore support.
- Expired and Withdrawn listings were not seen in either feed during verification.
