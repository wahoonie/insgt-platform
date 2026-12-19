# Runbook: Dependabot patch — websocket-driver 0.9.2 and crass 1.0.10

**Last updated:** 2026-12-19
**Repos:** insgt-galleries, insgt-virtual-tour (Render, auto-deploy from `main`); insgt-api (Heroku `insgtapi`)
**Estimated duration:** ~30 min for three deploys, one after another
**Status:** Ready

## Summary

Patches four advisories with lockfile changes only. No Gemfile, code, migration, ENV or client change.
Each repo has a branch `fix/dependabot-alerts-2026-12` with one commit on it.

| Repo | Commit (base) | Change |
| :-- | :-- | :-- |
| insgt-galleries | `4c4a991` (`main` `3abad63`) | websocket-driver 0.9.1 → 0.9.2; crass 1.0.8 → 1.0.10 |
| insgt-virtual-tour | `4fde1b3` (`main` `7a319dd`) | websocket-driver 0.9.1 → 0.9.2; crass 1.0.8 → 1.0.10 |
| insgt-api | `f260b5f8` (`master` `08df95b2`) | crass 1.0.8 → 1.0.10 (websocket-driver was already 0.9.2) |

The advisories:

- **websocket-driver**, both rated High: CVE-2026-144293 / GHSA-q3c8-h5pg-2836 (draft-75/76 buffering) and
  CVE-2026-144294 / GHSA-xr87-hm5c-qpwp (memory exhaustion when a client ignores the Close frame). These are
  galleries Dependabot alerts #74 and #75.
- **crass**, no rating yet: GHSA-cpc4-vxpc-8mf7 and GHSA-r354-rvfx-wqvc, two CSS sanitizer bypasses. Dependabot had
  not flagged them on 2026-12-19.

**Exposure is low everywhere.** Galleries and the tour do not load Action Cable (`config/application.rb:14` is
commented out), so websocket-driver never runs there. insgt-api unmounted `/cable` in rails upgrade slice 5a. No repo
calls `sanitize`, `strip_tags` or Loofah directly. This deploy patches the gems and closes the alerts; it is not
responding to an incident, so it can go out at a normal time.

**What changes in production:** nothing visible.

## Verified before handoff (2026-12-19, dev container)

- `bundle-audit check --update` against the advisory database of 2026-12-18 reports "No vulnerabilities found" on all
  three branches. virtual-tour's `.bundler-audit.yml` ignore list is empty, so its clean result hides nothing.
- Suites: galleries `16 runs, 0 failures`; tour `37 runs, 0 failures`; insgt-api `2546 examples, 0 failures`.
- virtual-tour's lockfile still lists `ruby` under PLATFORMS.
- Each diff changes only the gem lines. In insgt-api the crass CHECKSUMS line changes too.

## Where the commands run

Run them on the Mac, from each repo's directory. `heroku` is installed only on the host. Use the Render and
Honeybadger web UIs for the dashboard checks. Put each command on its own line.

## Order and timing

Deploy one repo at a time and verify each before starting the next: galleries, then the tour, then insgt-api. Deploy
during weekday working hours. Push insgt-api outside the 08:00 and 12:00 PT delivery windows, because Preboot is off
and the push restarts the dynos.

## Prerequisites

- [ ] In the Render dashboard, Auto-Deploy is On for `insgt-galleries` and `insgt-virtual-tour`. Read it now so the
      rollback check has a value to compare against.
- [ ] If a `git pull --ff-only` below brings in new commits, run that repo's suite on the merge before you push.

## 1. insgt-galleries

```bash
git switch main
git pull --ff-only
git merge --no-ff fix/dependabot-alerts-2026-12
git push origin main
```

**Verify:**

- Render → `insgt-galleries` → Events: the deploy for the merge commit is Live, and its build log names
  `websocket-driver 0.9.2` and `crass 1.0.10`.
- `curl -sS -o /dev/null -w "%{http_code}\n" https://gallery.insightphotos.net/up` → `200`
- A real gallery link opens and renders.

## 2. insgt-virtual-tour

```bash
git switch main
git pull --ff-only
git merge --no-ff fix/dependabot-alerts-2026-12
git push origin main
```

**Verify:**

- Render → `insgt-virtual-tour` → Events: the deploy for the merge commit is Live, and its build log names both gems.
- `curl -sS https://insightlistings.com/heartbeat` → `{"lub":"dub"}`
- A real listing page opens and renders.
- Honeybadger (tour project): no new error since the push.

## 3. insgt-api

```bash
git switch master
git pull --ff-only
git merge --no-ff fix/dependabot-alerts-2026-12
git push origin master
heroku releases -n 1 -a insgtapi
git push heroku master
heroku releases -n 1 -a insgtapi
```

The first `heroku releases` line is the rollback target. The second is the new release. Record both in the Deploy log.

**Verify:**

- `heroku ps -a insgtapi`: all dynos are up.
- `curl -sS -o /dev/null -w "%{http_code}\n" https://api.insightphotos.net/up` → `200`
- `heroku run --no-tty -a insgtapi rails runner 'puts Gem.loaded_specs["crass"].version'` prints `1.0.10` after
  the Active Storage WARN line.
- Honeybadger (insgt-api): no new error since the release.

## 4. Dependabot

GitHub rescans each default branch after a push. Within about an hour:

- insgt-galleries: #74 and #75 are closed as Fixed, and Open shows 0.
- insgt-virtual-tour and insgt-api: no websocket-driver or crass alert is open. If Dependabot has added the crass
  advisories by then, they open and close in the same scan.

If galleries still says "Dependency files checked 3 weeks ago" after an hour, its dependency graph is not picking up
pushes. That problem is separate from this deploy.

## Rollback

Roll back on any of these: a failed boot; `/up` or `/heartbeat` not answering; a new Honeybadger error whose
backtrace names websocket-driver or crass.

- **Render (galleries, tour):** Events → the previous successful deploy → "Rollback to this deploy". Render serves
  the prior image without rebuilding. Then check that Auto-Deploy is still On. A manual rollback may switch it off
  (unverified).
- **Heroku (insgt-api):** `heroku rollback v<the first release recorded in step 3> --app insgtapi`

Then run `git revert -m 1 <merge commit>` on `main` (`master` for insgt-api) and push it, so the next push does not
redeploy the patched lockfile. There is no data or migration to undo.

## Deploy log

_Record release numbers, Render deploy times and anything unexpected here._
