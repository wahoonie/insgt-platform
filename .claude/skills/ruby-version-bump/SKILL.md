---
name: ruby-version-bump
description: Use this skill for any change to the Ruby interpreter version in a Rails repo — a patch bump such as 3.4.10 → 3.4.12, or the Ruby 4.0 move — in insgt-api, insgt-galleries, insgt-virtual-tour, or any other Ruby repo in insgt-platform. Invoke when a prompt names a Ruby version, `.ruby-version`, `.tool-versions`, `Gemfile.lock` RUBY VERSION, `BUNDLED WITH`, or mise. Owns the pin inventory, the Bundler pre-install trap, the per-host availability check, the untrusted-regexp exposure report, and the V1–V6 verification ladder, so a bump prompt only needs the from/to versions, the repos, and the reason.
---

# Ruby version bump

The only change is the Ruby version. One branch per repo, one commit per repo, the four pins and nothing else. Everything below was learned on the 3.4.10 → 3.4.12 bump of 2026-10-29 (insgt-api `1497ad8a`, insgt-galleries `b8c6db7`, insgt-virtual-tour `eee78cf`).

**Non-goals, always:** gem changes (`bundle install` only, never `bundle update`), a `BUNDLED WITH` change (that is a STOP, not a commit), fixing an absent or broken suite, host config, boy-scout edits. Each repo is its own git repository; every git command runs inside the repo it concerns.

---

## Survey (read-only, one table per repo)

1. **Pins.** Every `file:line` that encodes the version: `Gemfile` `ruby` directive, `.ruby-version`, `.tool-versions` or `mise.toml`, `Gemfile.lock` `RUBY VERSION`, then `Dockerfile*`, `.devcontainer/`, `app.json`, `.github/workflows/*`, `bin/setup`, `README*`, `docs/**`. Catch-all, built from the from-version and the patch levels below it, so a pin an earlier bump missed also shows: `grep -rn -E '3\.4\.1[0-2]' . --exclude-dir={node_modules,vendor,log,tmp,.git,public}` for the 3.4.12 → 3.4.13 bump (grep is ugrep here; see `slice-implementation` evidence rules). A repo may carry both `.ruby-version` and `.tool-versions`; edit both, in place, never with `mise use`. **The container's global Ruby is a pin too, and it lives in the platform repo**: `/workspace/.devcontainer/Dockerfile` (`mise use -g ruby@<version>`). A catch-all run inside an app repo never reaches it, so grep it separately (`grep -n -E '3\.4\.1[0-2]' /workspace/.devcontainer/Dockerfile`) and bump it in its own insgt-platform commit once every Rails repo is on the target. All three repos share it, and `setup.sh` runs each repo's `bundle install` on it. The 3.4.13 bump of 2026-11-19 missed it, and the container stayed on 3.4.12 while every repo pinned 3.4.13.
2. **Repo state.** Rails version, `BUNDLED WITH`, deploy branch and host read from the repo (`predeploy-review-rails` §1 says how; the prompt may be wrong), `git log --oneline origin/<deploy branch>..<deploy branch>` (unpushed commits ship with the merge push), Sidekiq present or not, error tracker present or not, what suite exists and its result on the current Ruby (the V3 baseline), and `bundle exec rails runner 'Rails.application.eager_load!; puts :ok'` on the current Ruby (the V2 baseline, so a warning can be told from a regression). `git fetch origin` fails in the container (no GitHub SSH), so `origin/<deploy branch>` is only as fresh as the last fetch on the Mac; say so in the table. For Heroku, what is live is the top line of `heroku releases -a insgtapi -n 5` (`Deploy <sha>`, or `Rollback to vNNN`), which Dan runs on the Mac because the Heroku CLI is not in the container. `git ls-remote heroku` shows only the last push, which a rollback or promotion does not move.
3. **Host availability row.** The target version's availability on *that repo's* host, with the evidence, marked verified or unverified. A confirmation for one host says nothing about another: Heroku having 3.4.12 did not establish that Render did. Render resolves the version from `Gemfile.lock` `RUBY VERSION` first, then `.ruby-version`, `.tool-versions`, the Gemfile directive, and fetches the exact `major.minor.patch` at build time; its build log prints `Ruby version: ruby 3.4.12 (2026-10-23 revision 366f5fdc00) +PRISM [x86_64-linux]`. Because Render auto-deploys on push to `main`, an unavailable version fails the build. Render then cancels the deploy and the previous instance keeps serving with zero downtime (render.com/docs/deploys: "your original service instance continues running without interruption"), but `main` cannot deploy until Render ships the version or the pins are reverted. A repo with a `ruby/setup-ruby` workflow has a second host to check: insgt-virtual-tour's `.github/workflows/security.yml` runs `ruby/setup-ruby@v1` from `.ruby-version` on every push, so confirm that `https://raw.githubusercontent.com/ruby/setup-ruby/master/ruby-builder-versions.json` lists the target (3.4.13 arrived in v1.342.0 on 2026-11-19).
4. **Untrusted-regexp exposure** (report only; relevant when the release carries Onigmo fixes and the app takes unauthenticated params):
   ```
   grep -rn -E 'Regexp[.](new|union|compile)' app lib config
   grep -rn -E '[.]match[?]?[(][[:space:]]*[^/]' app lib
   grep -rn -E '%r[{].*#[{]|/[^/]*#[{].*[}][^/]*/' app lib --include='*.rb'
   ```
   One line per hit: `file:line`, the pattern source, verdict `request/DB-sourced` or `developer-literal`. `String#match`/`match?` with a String argument compiles it; `Regexp.new(Regexp.escape(x))` is a literal; `where("col ~ ?", x)` is PostgreSQL, not Onigmo. **The third grep's `/…#{…}/` alternative also matches URL path segments inside string literals** (`"/orders/#{token}/gallery"`). Read each hit; interpolation inside a quoted string is a String, verdict `developer-literal`. Four of four hits on 2026-10-29 were URL strings.

   When the release also fixes String case conversion (3.4.13 did: a heap overflow when changing the case of strings in single-byte encodings such as ISO-8859-1 and Windows-1252), add:
   ```
   grep -rn -i -E 'force_encoding|[.]encode[(]|ISO-8859|Windows-125|latin1|Encoding::' app lib config
   ```
   Verdict per hit: whether request or DB data in that encoding reaches `upcase`, `downcase`, `capitalize`, `swapcase` or `casecmp`. `JWT.encode` and `Hashids#encode` are not string encodings. No hits is the usual result; say so.

   That grep finds only encodings the app names. Rack's multipart parser tags each `text/plain` part with the client's `charset` (`tag_multipart_encoding`, `lib/rack/multipart/parser.rb` in Rack 3.2.1), and Rails' ParamEncoder leaves non-binary strings alone, so params can arrive as ISO-8859-1 without the app saying so. Also run:
   ```
   grep -rn -E '[.](upcase|downcase|capitalize|swapcase|casecmp)' app lib config
   ```
   Verdict per hit: whether request params reach it. insgt-galleries on 2026-11-19: `app/controllers/orders_controller.rb:25` downcases `params[:password]` on the public `POST /i/:order_token`. Exercised that day with a `rails runner` probe on an rsync copy under 3.4.12, development environment: a multipart part sent as `text/plain; charset=ISO-8859-1` reached `downcase` as ISO-8859-1, and `Windows-1252` likewise. Forgery protection is not a barrier: a POST without the session cookie or the form's `authenticity_token` gets 422 before the action runs, but one GET of any gallery link supplies both, and the origin check passes when no `Origin` header is sent. The probe pattern: stub `InsightPhoto#get_order` with the repo's fixture, prepend a module to the controller that records `params[:password].encoding`, and drive `Rails.application` through `Rack::MockRequest` with a hand-built multipart body and harmless ASCII bytes.

   When the release also fixes case-insensitive matching (3.4.13 did: GHSA-pvgc-g7gj-pv6h reads past the end of the subject string when matching a case-insensitive backreference), the subject string matters as well as the pattern, and the second grep above skips `/…/` literals by design. Add:
   ```
   grep -rn -E '[.]match[?]?[(]|=~|!~' app lib
   grep -rn -E '\\[1-9]|\\k<' app lib --include='*.rb' --include='*.erb'
   ```
   Verdict per `/i` pattern: whether it has a backreference, and whether request or DB data is the subject. insgt-virtual-tour on 2026-11-19: two `/i` literals in `url_with_protocol` (`app/helpers/application_helper.rb:190–191`) match agent-entered URLs, with no backreference, so not exposed.
5. **Brakeman baseline** (when the prompt asks for one). insgt-virtual-tour bundles Brakeman 8.1.0 and runs `bundle exec brakeman --no-pager --exit-on-warn` in `.github/workflows/security.yml`; use its bundle there. insgt-galleries does not have it, and the bump must not add it: install it outside the bundle, under each Ruby it will run with: `mise exec ruby@<version> -- gem install brakeman -v <version>` (a no-op if `gem list brakeman` already shows it). Run it as `mise exec -- brakeman`, never `bundle exec`, and write reports to the scratchpad, never the repo: `mise exec -- brakeman -A -w1 --no-pager --no-progress --no-exit-on-warn -p <repo> -o <scratchpad>/<name>.json -o <scratchpad>/<name>.txt`. `-A` adds the optional checks and `-w1` reports every confidence level. Report every warning (type, check, `file:line`, confidence) and any EOLRuby or EOLRails notice. Do not create `config/brakeman.ignore`. insgt-galleries on 2026-11-19 (8.1.0, 86 checks): one warning, ForceSSL, High, `config/environments/production.rb:1`, and no end-of-life notices.

STOP with the tables. Wait for the deploy-branch HEADs to be confirmed as the live release.

---

## Implement (per repo)

1. `mise ls ruby` shows the target installed; if not, `mise install ruby@<target>`. Do not touch mise global config. `mise ls-remote ruby` can lag a release even with `MISE_FETCH_REMOTE_VERSIONS_CACHE=0`; on 2026-11-19 it still topped out at 3.4.12 while `mise install ruby@3.4.13` fetched a prebuilt arm64 binary in 7 seconds. Try the install before calling a version unavailable.
2. **Pre-install the lockfile's Bundler under the new Ruby.** A fresh Ruby ships only its default Bundler, and `bundle install` under a Bundler other than `BUNDLED WITH` may rewrite that line. Check with `mise exec ruby@<target> -- gem list bundler`; if the lock's version is missing, `mise exec ruby@<target> -- gem install bundler -v <BUNDLED WITH>`. This installs into the mise Ruby's gem directory — not a repo change, not mise config. Then run every bundle command as `mise exec -- bundle _<BUNDLED WITH>_ <cmd>` from inside the repo so the version is explicit. (`mise exec --` is needed because mise activation is static in the Bash tool; `ruby`/`bundle` alone ignore the repo pin.)
3. Branch `chore/ruby-<x-y-z>` from the deploy branch. Edit every pin from the survey with `sed -i` (keeps the file's trailing-newline state). `bundle install`. `git diff Gemfile.lock` must be the `RUBY VERSION` line only. Under Bundler 2.6 that line carries the patch level (`ruby 3.4.12p148`); under Bundler 4 it does not (`ruby 3.4.12`). Both are fine.
4. Commit, Tier 2 per `git-commit-messages`, no trailers. The subject is `Ruby <target>` with no `chore:` prefix, deliberately, to match the earlier bumps. The body is one sentence naming what the release fixes, then `No gem changes.`, then the release's advisory IDs (CVE, or GHSA while CVEs are pending), each whole. Wrap between IDs, never inside one, so `git log --grep=<id>` finds the commit. insgt-api `bcd26625`:
   ```
   Ruby 3.4.13

   Regexp and String case-conversion memory-safety fixes. No gem changes.

   GHSA-34m4-m9fh-gqp5 GHSA-7x2q-68qv-6p8x GHSA-87fm-7w84-j2px
   GHSA-wpqw-5qxg-m68r GHSA-3p8q-wmhx-vm2w GHSA-7whj-cfh7-xgm4
   GHSA-pvgc-g7gj-pv6h
   ```

---

## Verify (per repo)

- **V1** `bundle exec ruby -v` and `bundle exec rails runner 'puts RUBY_VERSION'` print the target.
- **V2** `bundle exec rails runner 'Rails.application.eager_load!; puts :ok'` prints `ok` with no warnings beyond the survey baseline.
- **V3** Suite green, matching the survey baseline. Both Render apps have real Minitest suites now. insgt-virtual-tour had 24 runs and 73 assertions on 2026-11-19, with two frozen-string-literal warnings at `app/helpers/application_helper.rb:35` and `:43` in the baseline. insgt-galleries had 16 runs and 56 assertions with no warnings on 2026-11-19, under both 3.4.12 and 3.4.13; run `bin/rails tailwindcss:build` before `bin/rails test` (repo CLAUDE.md trap 6). The survey run is the baseline, not a count written here.
- **V3b** Only if the survey ran Brakeman. Run it again on the bump branch under the target Ruby, after V3, with the survey flags plus `--compare <scratchpad>/<baseline>.json`; it prints the `new`, `fixed` and `obsolete` warnings. Report only: anything worth fixing goes on its own branch after Dan decides. insgt-galleries on 2026-11-19: identical under 3.4.12 and 3.4.13, with the same fingerprint.
- **V4** Only if Sidekiq is present. The dev DB is a production restore, so the probe must not reach real jobs. Confirm `Redis.new(url: "redis://redis:6379/15").dbsize` is `0`, then run `REDIS_URL=redis://redis:6379/15 timeout -s TERM 15 mise exec -- bundle _<BUNDLED WITH>_ exec sidekiq -c 1 -q ruby_bump_probe`. Expect the banner naming the target Ruby, `connecting to Redis … url: "redis://redis:6379/15"`, then `Bye!`; exit 124 is the timeout. This relies on Sidekiq reading `REDIS_URL` (insgt-api has no explicit Redis config) and dotenv not overriding a variable that is already set. If the banner names any other URL, kill it at once. The two heartbeat keys it leaves expire within a minute.
- **V5** Deliberate break: `mise exec ruby@<previous> -- bundle _<BUNDLED WITH>_ install` must fail with `Your Ruby version is <previous>, but your Gemfile specified <target>` and leave `git status` clean. If it does not fail, the Gemfile directive is wrong: STOP. Re-run V1 under the target afterwards.
- **V6** `git diff <deploy branch> --stat` lists only the pin files.

Then `predeploy-review-rails` with `<prod-ref>` = `origin/<deploy branch>`. For a pin-only diff the §2–§4 lenses have nothing to bite on; the review's value is §1 (what is live, what ships) and the host-availability row.

---

## Handoff (per repo)

Branch, commit SHA, `git diff <deploy branch> --stat`, then the host runbook.

**Render (insgt-galleries, insgt-virtual-tour):** fast-forward the deploy branch, `git push origin main`, then at once Manual Deploy → **Clear build cache & deploy**.
- Why the cache clear: Render compiles the new Ruby from source, but native gems in the build cache were built against the old libruby. insgt-virtual-tour's 3.4.13 push (2026-11-18) failed with `LoadError: linked to incompatible /usr/local/lib/libruby.so.3.4` on a cached `msgpack.so`. The deploy the push triggered may fail on that; the old instances keep serving. Confirm in Events that the clear-cache deploy is the one that goes Live.
- S1 build log (dashboard → service → Events) names the target version in either wording Render has printed: `Using Ruby version <target> via …/Gemfile.lock` or `Ruby version: ruby <target> …`.
- S2 service Shell tab: `ruby -v`.
- S3 status Live, one Puma boot in Logs, no repeated boots.
- S4 one real public URL and its signature beyond a 200. Every command prints its own status and redirect, so a redirect cannot pass as an empty grep. Run it once before the push, too, for the baseline tile count. Galleries: a bare `POST password=photos` gets 422 in production, because forgery protection is on everywhere but `config/environments/test.rb` and the form's token is bound to the session cookie. So keep a cookie jar and send the form's `authenticity_token` back:
  ```
  curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://gallery.insightphotos.net/up
  URL=https://gallery.insightphotos.net/i/<order token>; JAR=$(mktemp); PAGE=$(mktemp)
  curl -s -c "$JAR" -o "$PAGE" -w '%{http_code} %{redirect_url}\n' "$URL"
  grep -o '<title>[^<]*</title>' "$PAGE"; grep -c 'Gallery Locked' "$PAGE"
  AUTH=$(grep -o 'name="authenticity_token" value="[^"]*"' "$PAGE" | head -1 | sed 's/.*value="//; s/"$//'); echo "token length ${#AUTH}"
  curl -s -b "$JAR" -c "$JAR" -o "$PAGE" -w '%{http_code} %{redirect_url}\n' --data-urlencode "authenticity_token=$AUTH" --data-urlencode "password=photos" "$URL"
  grep -o 'data-fancybox="gallery"' "$PAGE" | wc -l; grep -c 'Gallery Locked' "$PAGE"
  ```
  Expect `200` with an empty redirect on all three requests. The `<title>` is the short address, the locked count is 1, the token is 86 characters, the POST shows N tiles (the same as the baseline), and the locked count is 0. A 422 on the POST means the cookie or token did not make the round trip, not a Ruby failure. Confirmed against production on 2026-11-19 (21 tiles). Virtual-tour: `https://www.insightlistings.com/<address-slug>/b/<order token>` — `<title>` ends `MLS #<number>`, `#carousel` holds N `carousel__slide` divs; count `class="carousel__slide"` rather than the bare name, because the layout inlines Fancybox's CSS, which also contains `carousel__slide`. `https://www.insightlistings.com/heartbeat` returns `{"lub":"dub"}`. Use the `www` host: the bare `insightlistings.com` answers 301 to `www` before the request reaches the app, and `curl -s` without `-L` prints only the redirect body (2026-11-19). Galleries has no heartbeat route.
- S5 Virtual-tour reports to Honeybadger (production only, its own project, live since 2026-11-01, with an uptime check on `/heartbeat`): no new notices for ten minutes after the first request and the uptime check stays green, plus the Logs tab for Puma worker restarts, which Honeybadger does not see. Galleries has no error tracker: Logs tab for ten minutes after the first request, watching for exceptions and Puma worker restarts.
- Rollback: Events → previous successful deploy → "Rollback to this deploy" (prior image, no rebuild). No database in either app.

**Heroku (insgt-api, until the Render cutover):** merge, `git push heroku master`; S1 `Using Ruby version: ruby-<target>`; S2 `heroku run "ruby -v" -a <app>` (quoted, or the CLI takes `-v` as its own flag and errors); S3 `heroku ps -a <app>`; S5 `heroku logs --tail -a <app>`; rollback `heroku rollback -a <app>`.

**Finding smoke records in the dev DB (a prod restore):** `Order#token` is a hashid computed from the id, not a column, so `where(token:)` fails; `Listing#order` is a method, not an association, so `joins(:order)` fails. Use `Order.where(parent_id: nil).order(id: :desc).limit(300)` filtered in Ruby by `order_event.tag == 'completed' && photos.exists?` (the limit keeps the Ruby-side filter to recent orders), and `Listing.where.not(order_id: nil)` filtered by `Listing.select_virtual(order.token).present?`; `listing.property_website_url_branded` builds the tour path (swap `PROPERTY_WEBSITE_HOST` for the production host, `https://www.insightlistings.com`).

Close with the ratchet: anything the prompt got wrong, drafted as a rule for this file, not written until approved.
