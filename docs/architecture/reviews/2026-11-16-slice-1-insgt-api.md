# Review record — CRMLS REcore slice 1, insgt-api

**Date:** 2026-11-16
**Branch:** `feat/crmls-recore-web-api`, off `master` `24309546` (= `origin/master`; nothing else ships
with the merge)
**Skill:** `predeploy-review-rails`, with the Codex step run as `codex-review` describes
**Rounds:** two. Two findings remain open, both recorded below with the reason. A third round is
Dan's call.

## Run configuration

| | Plan review | Round 1 | Round 2 |
| :-- | :-- | :-- | :-- |
| Reviewed | the plan, at base `24309546` | `git diff master...HEAD` at `2d5aca1f` | the fixes and the full diff at `8515f289` |
| Model, effort | `gpt-6-astra`, `max` | `gpt-6-astra`, `max` | `gpt-6-astra`, `max` |
| Session header | matches the command | matches the command | matches the command |
| Sandbox | `danger-full-access`, worktree mode (`codex sandbox true` fails in this container) | same | same |
| Time (UTC) | 15:47:55 → 16:00:48 | 19:11:05 → 19:19:11 | 20:15:59 → 20:27:01 |
| Commands, tokens | 39, 165,331 | 53, 119,588 | 44, 154,584 |
| Worktree after | clean, at the base SHA | clean, at `2d5aca1f` | clean, at `8515f289` |
| Real tree after | HEAD and status unchanged | unchanged | unchanged |

No `.env` was present in any worktree. Effort was `max` for the diff reviews because the change
decides when MLS sync is turned off for a listing and when order events fire.

The plan review's ten findings and their dispositions are in the plan
(`docs/plans/crmls-recore-web-api.md`, *Plan review*).

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | blocker | A record holding only a `ListingId` passes validation and is loaded: prices and description blanked, address shown | **Fixed** `bbadddc2`, re-graded should-fix (it needs REcore to send a skeleton record). A record must carry a `StandardStatus`. Not taken: preserving omitted attributes in the loader, which is legacy behaviour outside the slice |
| 2 | claude+codex | blocker | A `ListingId` sent as an array, or a page cut short, is read as absence and writes 'No record found' | **Fixed** `bbadddc2`. String id that was asked for; `@odata.nextLink` is a failed request; `$top` is 200. Verified against REcore that a cut page carries `@odata.nextLink` |
| 3 | codex | should-fix | Event suppression is held in memory between extract and load; a crash, or an on-demand sync of the same listing between the two, lets the event fire | **Open, not fixed.** Real, and narrow: the window is the seconds between the two steps of one run. Closing it needs a column on `mls_listings`, and the slice has no migration. Documented in `lib/crmls.rb` ARCHITECTURE NOTES and design §5 |
| 4 | codex | should-fix | Days on market recounted from `OnMarketDate` overwrites the MLS's adjusted count | **Fixed** `8515f289`, after measurement and Dan's decision (it reversed a rule he had approved that afternoon). Against RETS on 51 on-market listings: the old rule exact on 35 and 22–42 days over on 3; REcore's count plus days since `APIModificationTimestamp` exact on 51 |
| 5 | codex | should-fix | `read_timeout` bounds each read, so a slow body can outlast the 25 s the notes claimed | **Fixed** `58c9f5e0`. One deadline around the request |
| 6 | claude | nit | `rescue … => e` in `records_from` against the no-short-names rule | **Fixed** in `bbadddc2` |

## Round 2

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | should-fix | Two records under one `ListingId` both pass; the last one written wins, so response order could flip a listing's status | **Open, not fixed.** No duplicate exists today: 73 records came back for 73 distinct ids across all 655 lookups. Rejecting duplicates would fail that batch, and stop the run, every hour for as long as one existed; picking one needs a rule nobody has data for. Recorded in design §7 |
| 2 | codex | should-fix | After an MLS number is refused, the loader reloads the payload kept from the listing's previous number, undoing the edit every hour | **Fixed** `c7675958`. `load_listing` skips a row marked 'Invalid MLS number'. The same reload after 'No record found' is `master`'s behaviour and was left |
| 3 | codex | should-fix | `Net::HTTPBadResponse`, `Net::HTTPHeaderSyntaxError` and `Zlib::Error` escape the client's rescue | **Fixed** `e034700e`. Confirmed none inherits from the rescued classes |

## Checked and clean

N+1 (no new queries in loops beyond the legacy per-listing load); no `ai_*` column touched; no
migration, Sidekiq, serializer, strong-params or authorization change; no Anthropic call. The token
is sent only as a header and appears in no log line, error message, Honeybadger context or email
body. The `mls_listing` include keeps its shape; insgt-ops prints `import_error` as free text, so
'Invalid MLS number' needs no client change.

## Evidence

- Full suite after the last commit: 2,231 examples, 0 failures.
- Every fix went red first and has a deliberate break recorded in the session: 5 for the client
  validation and deadline, 3 for days on market, 2 for round 2.
- Replay against a fresh RETS baseline at `8515f289`: 0 events, 0 load failures, days on market
  unchanged on all 51 on-market listings
  (`docs/architecture/crmls-recore-shift-memo-2026-11-16.md`). The two round 2 fixes touch paths the
  replay does not reach; it was not rerun after them.

## Pre-deploy checklist

- [ ] `CRMLS_RECORE_SERVER_TOKEN` and `CRMLS_RECORE_DATASET=crmls` set in Heroku before the release
- [ ] REcore application has no IP allowlist
- [ ] RETS config vars left in place until 2027-01-25
- [ ] Before numbers recorded (runbook, "Before the push")
