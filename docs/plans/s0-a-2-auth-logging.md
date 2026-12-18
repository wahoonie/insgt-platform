# S0-A.2 / SEC-04 — Sensitive authentication logging — slice plan

**Date:** 2026-12-17. **Status:** approved at the plan gate on 2026-12-17 with the changes recorded in §12; reviewed once (§14).
**Repo:** `insgt-api` (single repo; no client change). **Branch:** `fix/s0-a-2-auth-logging`, cut from `master` at `2fcf30ec`.
**Platform branch:** `docs/s0-a-2-auth-logging` in insgt-platform, for this plan, S0-A itself and the write-back.
**Contract:** `docs/plans/s0-a-security-hotfixes.md` v1, §D (the hotfix), §F (manifest rows for S0-A.2), §G (test rows "2"), §H steps 5–6 and 9–10 (release). Cited below as "S0-A §…".
**Skill:** `slice-implementation`. There is no slice prompt; Scope and Acceptance lines are taken from S0-A §D.6 and §D.14 and numbered here.

**Classification.** Foundation row, for two reasons: `lib/auth.rb` is the Twilio Verify sender that every sign-in app calls, and S0-A v1 is an unreviewed plan standing in as the design, so the plan review applies whatever the row. Gates: all (nothing selected).

**Where this file lives.** The skill says the slice's repo; every earlier insgt-api slice plan and the S0-A document itself are in `insgt-platform/docs/plans/`, so this one is too (gate decision 3).

**Scope beyond S0-A §D.3.** The gate added U6: the two other `e.inspect` raises in `Notifier`. The review's first round added U7 and U8 (decisions of 2026-12-18): delivery failures of the reset mail and of the prepay notification mail. The rule for all of it: this slice closes sinks that leave the app (the Rails log, Honeybadger). The order event log is ops-only application data and is a follow-up (§1.6).

Paths below are relative to `apps/insgt-api` unless prefixed. `gems:` is `/home/vscode/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/3.4.0/gems/`. Every "current behavior" statement was read at insgt-api `2fcf30ec` (`master`, clean), the same revision S0-A §B records.

---

## 1. Survey

### 1.1 Prerequisites

- S0-A.2 depends on no other hotfix (S0-A §A, §H.6). It does not touch `sessions_controller.rb`, which S0-A.1 owns.
- No codebase notes and no contract spec exist for S0-A (`ls docs/architecture | grep s0-a` → empty; `ls apps/insgt-api/spec/architecture` holds no `s0_a*`). The notes are created at write-back.
- insgt-api `master` is two commits ahead of `origin/master` (`git log --oneline origin/master..master` → `2fcf30ec`, `e97523d3`, the `users:list_without_active_team` rake task). What Heroku runs is not known from here. The branch is cut from `master` at `2fcf30ec` all the same (gate decision 2), which departs from S0-A §H.2; the release record lists every commit between the deployed revision and the merge commit (§9).

### 1.2 The sinks, as they are

| # | Location | What is there | Verified |
|---|---|---|---|
| 1 | `app/controllers/accounts_controller.rb:163` | `Rails.logger.info("convert_market_source_public_id_to_id: #{params.require(:account).inspect}")`. Runs on every `POST /accounts/create_public`, before validation (`:14`, `:155`). | Yes |
| 2 | same, `:167` | `marketing_source.inspect` | Yes |
| 3 | same, `:171` and `:175` | `options.inspect` — the permitted hash of `:153–154`: password, confirmation, email, phone, scheduler | Yes |
| 4 | `lib/auth.rb:34` | `check.inspect`. `VerificationInstance#inspect` prints every property (`gems:twilio-ruby-5.76.0/lib/twilio-ruby/rest/verify/v2/service/verification.rb:370–373`) | Yes |
| 5 | `lib/auth.rb:35` | `check.status` interpolated | Yes |
| 6 | `lib/auth.rb:38` | `e.inspect` of a `RestError`, whose message is built from the provider's `message`, `details` and `more_info` (`gems:twilio-ruby-5.76.0/lib/twilio-ruby/framework/rest/error.rb:39–45`) | Yes |
| 7 | `lib/auth.rb:65` | `e.inspect` in `create_factor_uri` | Yes |
| 8 | `lib/auth.rb:47–56`, `:132–139` | `check_verify` rescues nothing. A `RestError` leaves `SessionsController#check_verify` (`app/controllers/sessions_controller.rb:94`) as a 500. | Yes |
| 9 | `lib/auth.rb:22–40` | Anything but `RestError` leaves `request_verify`. A Faraday failure arrives as `Twilio::REST::TwilioError` (`gems:twilio-ruby-5.76.0/lib/twilio-ruby/http/http_client.rb:69–70`), which is not a `RestError`. | Yes |
| 10 | `app/mailers/notifier.rb:48` | `raise "… (attempts: #{@token_attempts}): #{e.inspect}"` inside `rescue Exception => e`; Ruby also attaches `e` as the new error's `cause`. | Yes |
| 11 | `config/initializers/filter_parameter_logging.rb:4–8` | Substring filters. Neither `username` nor `scheduler` matches any of them. | Yes |
| 12 | `app/mailers/notifier.rb:72` | `send_notification_email` (`:57–73`): the same `rescue Exception => e`, two retries with `sleep 2`, then `raise "Notifier.send_notification_email error (attempts: …): #{e.inspect}"` | Yes |
| 13 | `app/mailers/notifier.rb:90` | `send_invoice_email` (`:75–91`): the same shape, message `Notifier.send_invoice_email error (attempts: …): #{e.inspect}` | Yes |
| 14 | `app/models/notification.rb:229–231`, into `order_logs.notes` | `Notification#send_to_email` rescues the raise of row 12 or 13 and writes `"Failed to send notification[…] to #{email.inspect}: for order[…] -> #{$ERROR_INFO}"` with `order.log_event`. The inspected exception is persisted, truncated at 2053 characters (`app/models/order_log.rb:129`). Added at the verification gate, 2026-12-17: the plan had named this write under row 13 and not listed it as a sink. | Yes |
| 15 | `gems:actionmailer-8.1.4.1/lib/action_mailer/log_subscriber.rb:9–11`, **not a sink at production's level** | Action Mailer's own subscriber writes `Failed delivery of mail <id> error_class=<class> error_message="<message>"` whenever a delivery raises, for every mailer. The call is `info`, but the subscription is gated at DEBUG (`subscribe_log_level :deliver, :debug`, `:20`; `gems:activesupport-8.1.4.1/lib/active_support/log_subscriber.rb:142–144`), so a logger at INFO never runs it. It is in the same class as the DEBUG mail dump beside it (§1.6). First listed here as an INFO sink and given a replacement subscriber (`a33581bd`); the review's second round showed both that the gate exists and that the replacement could not boot in production, and the commit was dropped (§14). The mistake came from the capture: the test logger runs at DEBUG, so the gate was open. `at_production_log_level` in `spec/support/diagnostic_capture.rb` now closes it, and B38 pins that the line is absent at INFO. | Yes: `evidence/u7d2-break-level.txt` |
| 16 | `app/models/user.rb:101` | `Notifier.send_reset_password_email(...).deliver_now`. The rescue of row 10 wraps the mailer action, which only builds the message; `deliver_now` sends it afterwards (`gems:actionmailer-8.1.4.1/lib/action_mailer/message_delivery.rb:125`), so an SMTP error leaves here raw, into the exception log and Honeybadger. Reached by `PUT /users/reset_password` (`users_controller.rb:129`) and by `PUT /users/self/update_password` with a missing or expired token (`:243`, `:250`). `PUT /sessions/reset_password` (`sessions_controller.rb:104`) never reaches it: for a matching email it raises `NoMethodError` at `:181` (`email.user_id`; `Email` has no such method) before the token is set (`evidence/u7d-sessions-route-probe.txt`). | Yes |
| 17 | `app/models/order.rb:1114–1120` | `send_prepay_notification` delivers the notification mail and rescues `StandardError`, but the rescue names `order`, `order_event_tag` and `failure`, none of which exists there, so it raises `NameError` with the delivery error as its cause. The cause chain goes to the exception log and Honeybadger whole. | Yes, run: `evidence/u8-red.txt` |

2026-12-18: `PUT /sessions/reset_password` was removed by S0.3 U5 (`docs/plans/s0-3-update-password-oracle.md` §16). The `NoMethodError` row 16's follow-up describes no longer exists; the path answers 404.

**Rows 12 and 13 (U6), surveyed after the gate.**

- Callers: `send_notification_email` from `app/models/notification.rb:225` and `app/models/order.rb:1114`; `send_invoice_email` from `notification.rb:223`. All three call `deliver_now`.
- The rescue wraps the mailer action only, so what `e` can be is whatever `set_header`, `Order.find` or `mail` raises while the message is built: a template error, or the Mail gem refusing an address or a subject, whose message quotes the value it refused. A delivery failure happens after the action and never reaches this rescue.
- Where the raised message goes: both callers in `notification.rb` rescue it and write `$ERROR_INFO` into the order's event log (`:229–231`), which staff read in ops. So the inspected exception is persisted there today (row 14). After U6 the log entry ends with the attempt count and the exception's class name (D2).
- **Where notification and invoice delivery failures go (asked at the review, 2026-12-18).** Three places. (1) The Rails log, through row 15, for both, but only when the log level is DEBUG; production runs at INFO, so nothing is changed. (2) Honeybadger and the exception log, for the notification mail only, through the prepay path of row 17: closed by U8. The invoice mail has one caller, `notification.rb:223`, inside a working rescue, so it does not reach them. (3) The order event log, for both, through `notification.rb:229–231`: not changed, by decision. So after this slice **the order event log is mixed**: a failure while the message is built records the fixed message and the class name (row 14), and a delivery failure still records the mail server's raw error.
- **Who can read row 14.** `order_logs.notes` leaves the API through one helper, `set_order_log!` (`app/helpers/order_logs_helper.rb:3`), called only by `app/views/order_logs/index.json.jbuilder:5` and `show.json.jbuilder:2`. `OrderLogsController` allows `system_admin` and `system_scheduler` and nobody else (`app/controllers/order_logs_controller.rb:3`). `git grep -n -E "set_order_log!|\.notes" -- app/views app/helpers` finds no other serializer of it; the order serializers read only `created_at` from the log (`app/helpers/orders_helper.rb:520`). The one client that shows it is insgt-ops (`src/app/orders/logs/order-log-grid-data.model.ts:57`). insgt-photographers declares an `OrderLog` interface (`src/app/orders/store/order-log.model.ts:4`) that nothing imports, and the API would answer it 401. insgt-app, the two gallery apps and the tour have no match for `order_logs|orderLog`. So: ops only, admins and schedulers.
- **Whether anything matches on the old text.** Nothing. `git grep -n -i -E "Failed to send|error \(attempts"` is empty in insgt-ops, insgt-app, insgt-photographers, insgt-disclosure-gallery, insgt-galleries and insgt-virtual-tour, and in insgt-api matches only the lines that build the strings. No query filters on `order_logs.notes`; every SQL reader of `order_logs` joins on `order_event_id` and `created_at`.
- `send_notification_email` returns before `mail` outside production (`:58`). Its spec stubs `Rails.env`, as `spec/models/notification_send_to_message_service_spec.rb:46–48` does.
- Nothing beyond the same-shaped raise was found in the two methods.

### 1.3 Where an escaped exception's message goes

S0-A §D.1 says "Rails/error monitoring can receive those strings". The two routes, read from source:

1. **`ActionDispatch::DebugExceptions`, at FATAL, to STDOUT.** `gems:actionpack-8.1.4.1/lib/action_dispatch/middleware/debug_exceptions.rb:148–162` writes the class, the message and one `Caused by: … (message)` line per cause. It runs only when the exception is rendered (`:45–46`, `:59`), which production does and the test environment does not (`config/environments/test.rb:33`).
2. **Honeybadger.** The notice takes the message and walks the cause chain (`gems:honeybadger-6.10.0/lib/honeybadger/notice.rb:212`, `:549–556`). Neither is filtered; only params are.

The Lograge request line is not a route. Rails sets `payload[:status]` when an action raises (`gems:actionpack-8.1.4.1/lib/action_controller/metal/instrumentation.rb:80–82`), so Lograge takes its status branch and never reaches the one that prints the message (`gems:lograge-0.14.0/lib/lograge/log_subscribers/base.rb:44–49`). The line says `status=500` and nothing more. (Corrected after review, P4.)

So a fixed message with `cause: nil` closes both. A fixed message that keeps the cause closes neither.

### 1.4 Callers and collisions

- `Auth` is built in two places, both in `SessionsController`: `:81` (`request_verify`) and `:94` (`check_verify`). `create_factor_uri`, `create_factor`, `verify_factor` and `find_totp_factor_sid` have no caller: `git grep -n -E "create_factor_uri|verify_factor|create_factor\b" -- app lib spec config` returns only `lib/auth.rb`.
- `Auth::VerificationError`: `git grep -n VerificationError -- app lib spec config` → empty.
- `Notifier.send_reset_password_email` has one caller, `app/models/user.rb:101` (`deliver_now`), reached from `sessions_controller.rb:104` and `users_controller.rb:129`, `:243`, `:250`.
- `:scheduler` as a parameter key is permitted in one place, `accounts_controller.rb:154`. `params[:view] = 'scheduler'` (`orders_controller.rb:135`, `:149`, `:670`) is a value and is not masked by a key filter.
- JSON keys are underscored before the controller sees them (`config/initializers/json_param_key_transform.rb:2–6`). `userName` therefore arrives as `user_name`, which the exact filter does not match and the app does not read (`sessions_controller.rb:142` reads `params[:username]`). The clients send `username` (`insgt-ops/src/app/sessions/store/session.service.ts:18`). Form-encoded and query parameters are not transformed, so `USERNAME` or `Scheduler` can arrive as typed; the filter is case-insensitive for that reason.
- No client reads a log line or the error class. No serializer, permitted param, route or enum changes.

### 1.5 Patterns to copy

- Request spec with Twilio stubbed at `Auth.new`: `spec/requests/sessions_verify_spec.rb:10–26`.
- Per-example network block: the `:stripe` hook, `spec/support/stripe.rb:104–115`.
- WebMock stubs of an outbound API with the real client: `spec/lib/recore_client_spec.rb:16`, `:109`.
- Honeybadger notice built locally and never sent: `spec/config/honeybadger_spec.rb:67–97`.
- `Account.create_public` fixtures and the role seeds it needs: `spec/requests/phone_numbers_spec.rb:535–541`, `spec/support/roles.rb`.
- `spec/support/**/*.rb` is loaded by `spec/rails_helper.rb:26`.

### 1.6 Found and left out of scope

Recorded, not fixed here:

- **Suite-wide test isolation (follow-up).** Rails boots under rspec with the real `.env`, untagged examples are unrestricted, and four examples reach real S3 (`spec/support/stripe.rb:5–14`). That describes the existing suite, not this slice (gate decision 1).
- **The integer HTTP status of a provider error (follow-up candidate).** It would tell a 401 from a 404 on the `provider_error` line. It changes S0-A §D.6 and E-2, so it is not done here (gate decision 4).
- **Existing order log rows keep the old text.** Rows written before the release hold the inspected exception after `->`. No backfill here: finding them is a `LIKE` over production `order_logs.notes`, and rewriting an audit row is its own decision.
- **What a failed notification records on the order (one named follow-up).** It covers all of: `email.inspect` in the entry (recipient, subject, both bodies; `notification.rb:230`), the raw Twilio error on the SMS path (`:213`), the raw mail delivery error (`:230`, through `$ERROR_INFO`), and a staff-readable reason (bad address, mail provider unavailable, our bug). The readers are the admins and schedulers who sent the notification, and the entry carries the recipient and both bodies beside the error text, so sanitizing the error text alone changes nothing about what the entry holds. It needs one design. The `NameError` in `send_prepay_notification`'s rescue (row 17) belongs to it too: fixing that rescue means deciding what it writes.
- **Malformed JSON bodies (follow-up, its own candidate).** `config/initializers/json_param_key_transform.rb:3` lets `JSON::ParserError` out; its message quotes the token it choked on, Rails wraps it without clearing the cause (`gems:actionpack-8.1.4.1/lib/action_dispatch/http/parameters.rb:98`), and the exception log prints the `Caused by:` line. App-wide, and it exposes only the sender's own malformed input. Two notes for whoever picks it up: the log line is gated by `log_rescued_responses`, and Rails also writes the whole raw body at DEBUG (`log_parse_error_once`), which production's INFO level hides and any DEBUG environment does not.
- **`PUT /sessions/reset_password` is dead for any matching email** (row 16). `sessions_controller.rb` is S0-A.1's file; not touched.
- **Action Mailer's DEBUG lines.** At DEBUG the subscriber of row 15 prints the failed-delivery line with the server's reply, and every message it handles, sent or not, recipient and body included. Production runs at INFO unless `RAILS_LOG_LEVEL` says otherwise (`config/environments/production.rb:61`). Left as Rails has it: setting that variable to `debug` in production writes addresses, bodies and SQL binds to the log, and that is the thing to guard.
- **Marketing mail delivery failures.** `app/models/notification.rb:62` delivers marketing mail with no rescue, so a mail server's refusal leaves `NotificationsController#send_email` raw, into the exception log and Honeybadger. The same shape as U7 on a path this slice did not touch; found in the review's second round and recorded under the owner's scope line.
- **Callers of the notification mailers.** `order.rb:1119–1120` names `order_event_tag` and `failure`, neither of which exists in that method, so its rescue raises `NameError`. `notification.rb:215` and `:232` build an error email and never deliver it. `notification.rb:230` writes `email.inspect` into the order log. None is touched by U6.
- `check_verify` turns a Twilio 404 (no pending verification for that number: expired, already approved, or never sent) into a 500. S0-A §D.7 keeps provider failures as 500s. After this slice those 500s report as `Auth::VerificationError` instead of `Twilio::REST::RestError`.
- `verify_factor`, `create_factor`, `find_totp_factor_sid` are public, uncalled, and still raise raw provider errors.
- **The orphan-account signup (named follow-up, gate decision 7).** A signup whose confirmation differs from its password leaves an account with no user. `Account#create_first_users` calls the non-bang `user.save` and ignores a false result (`app/models/account.rb:519–527`), nothing raises `RecordInvalid`, the transaction commits the account saved at `:425`, `account.errors` is blank and the controller renders `:show` (`accounts_controller.rb:74–76`). insgt-app copies the password into the confirmation (`insgt-app/src/app/sessions/create-account/create-account.page.ts:167`), so only a scripted caller reaches it. S0-A §D.5 calls this path an "existing 422"; the source says otherwise. (Found by the review, P5.)

---

## 2. Decisions this plan pins

Each is a gap S0-A §D leaves open.

| # | Gap | Pinned | Rejected, and why |
|---|---|---|---|
| D1 | Exact log strings | `auth.request_verify outcome=accepted`, `auth.request_verify outcome=canceled`, `auth.request_verify outcome=provider_error`, `auth.create_factor_uri outcome=failed`, all at INFO. Literals; nothing interpolated but the two-way choice between `accepted` and `canceled`. | Keeping the `!!!!!!TWILIO_…` prefixes: a post-deploy grep could not tell old lines from new. |
| D2 | Exception messages | `Auth::VerificationError` with `'auth.request_verify failed'` or `'auth.check_verify failed'`. Reset mail: `"Notifier.send_reset_password_email error (attempts: #{@token_attempts})"`, still a `RuntimeError`. U6 (amended at the verification gate): `"Notifier.send_notification_email error (attempts: #{@token_attempts}): #{e.class.name}"` and `"Notifier.send_invoice_email error (attempts: #{@token_attempts}): #{e.class.name}"`, for example `Notifier.send_notification_email error (attempts: 3): ArgumentError`. Only `e.class.name`; nothing from `e.message` or `e.inspect`. A class name comes from code and cannot carry provider text, and the order's event log (row 14) keeps it as the reason. The reset-mail message stays without it: S0-A §D.6 pins it and nothing persists it. U7: `"User#reset_password_and_send_notification delivery failed: #{error.class.name}"`, a `RuntimeError`, distinct from U4's so that a build failure and a delivery failure can be told apart. U8: `"Order#send_prepay_notification delivery failed: #{error.class.name}"`. | Including the original class name in the message: S0-A §D.6 says static, and on the `provider_error` branch the class is always `RestError` (gate decision 4). |
| D3 | Backtrace of the sanitized error | The original error's backtrace is passed as the third argument to `raise`, as `backtrace_locations` with the strings as the fallback (corrected 2026-12-17, `b18c702e`). Rails builds the trace it logs from the locations (`gems:actionpack-8.1.4.1/lib/action_dispatch/middleware/exception_wrapper.rb:269`), and a raise given strings leaves them nil, so the first version logged a 500 with no trace at all. Found on a dev sign-in, not by a spec: the specs asserted `backtrace`, which was set. A backtrace is file, line and method name. Without it every failure points at the `raise` line and Honeybadger merges unrelated faults into one group. | A fresh backtrace: loses the only debugging detail that is safe to keep. |
| D4 | Where `VerificationError` lives | A nested class, `Auth::VerificationError < StandardError`, in `lib/auth.rb`. | A file of its own: `lib` is autoloaded by path, and S0-A §D.3 says "small local". |
| D5 | Rescue order in `request_verify` | `rescue Twilio::REST::RestError` first (logs `provider_error`, returns false, as today), then `rescue StandardError => error` raising `VerificationError`. The `return false if phone.blank?` guard stays above both and logs nothing. | One `StandardError` rescue returning false: turns an outage into "Not able to send a code." and hides it. |
| D6 | The filter | One appended element, `/(?:\A|\[|%5B)(?:username|scheduler)(?:\]|%5D)?\z/i` (widened 2026-12-18 in `ff2674d7` and `3b296bdc`, from `/\A(?:username|scheduler)\z/i`; the committed form also allows an array suffix or a child key after the name, `(?:(?:\[|%5B).*)?`, and does not match a key whose letters are percent-encoded. The bracket alternatives are the same whole key as a query string spells it: Rails' `filtered_path` and Honeybadger's URL filter test the raw key of each pair, so a nested key arrives as `account[scheduler]` or percent-encoded. `ActiveSupport::ParameterFilter` tests a Regexp against each key at every depth (`gems:activesupport-8.1.4.1/lib/active_support/parameter_filter.rb:105–110`, `:140`), so it masks the leaf anywhere and leaves `scheduler_id` and `username_hint` alone. | The symbols `:username, :scheduler`: symbols are substring matches and would mask `scheduler_id`. |
| D7 | What the filter changes in production | Honeybadger request-notice params, and the development log. It does not change the production request line: Lograge logs no params (`config/initializers/lograge.rb:3–5`). S0-A §D.4 reads as though it did. | — |
| D8 | Test isolation | Specs run in the real tree, as every earlier slice has, and isolate themselves: each new spec file blocks the network per example with WebMock, replaces the three `TWILIO_*` values with synthetic ones, and drives the real `Auth` through WebMock stubs of `verify.twilio.com`. An unstubbed call fails the example instead of reaching Twilio. Accepted at the gate on two conditions that make it fail closed. **(a)** Every Twilio stub also matches the synthetic credentials: the synthetic service SID in the path and `basic_auth` of the synthetic account SID and token. A request built from the real `.env` values matches no stub and fails. One example proves it with a second synthetic credential, never the real one. **(b)** The `:offline` hook allows no hosts, localhost included, and afterwards restores the three WebMock settings it found (`allow_net_connect`, `allow_localhost`, `allow`), so no existing example changes behavior. This is **not** S0-A §G items 1–3 (disposable checkout without `.env`, egress denied at the container): §G is amended in the v2 write-back, not met, and the handoff report says so. The before-handoff suite stays whole, S3 examples included. | Mocking `Auth` whole, as `sessions_verify_spec.rb` does: the sinks are inside `Auth`. |
| D9 | Real Twilio objects in specs | The real `Twilio::REST::Client` answers from stubbed HTTP, so `VerificationInstance#inspect` and `RestError#message` are the gem's own and carry the sentinels the way production would. | Doubles for `check` and the error: a double's `inspect` proves nothing about the gem's. |
| D10 | Log capture | Two captures (S0-A §D.9). **Request capture:** a second logger on a `StringIO`, level INFO, attached with `Rails.logger.broadcast_to` and removed in `ensure`. INFO is production's level (`config/environments/production.rb:61`), and it keeps SQL binds out by level, not by filtering matches. **Helper capture:** around a direct call to `Auth` or `Notifier`, the same sink at DEBUG plus `$stdout` and `$stderr` redirected to `StringIO`, so a dump moved to `debug`, `puts` or `warn` is still caught. | Replacing `Rails.logger`: Lograge and `ActionController::Base.logger` hold the object captured at boot. |
| D11 | Shared spec code | Two new files. `spec/support/diagnostic_capture.rb`: the capture helpers and the `:offline` hook of D8(b). `spec/support/twilio_verify_stubs.rb` (added during U2, plan change of 2026-12-17): the synthetic Twilio credentials and the fail-closed stubs of D8(a), which `auth_logging_spec.rb` and `sessions_logging_spec.rb` both need. Neither is in S0-A §F's manifest. Both belong to this patch alone, which is what §F's closing note asks for. | Copying the helpers into five files; keeping the stubs in `diagnostic_capture.rb`, which would mix capture with provider stubs. |
| D12 | Contract spec | None added. The five spec files are the regression contract; S0-A §D.9 rules out a source grep as proof. | — |
| D13 | Behavior examples are measured on the base | For signup and verification, the status and body assertions are written and run green on `2fcf30ec` before the production change; only the sentinel assertions are red there. That is what "unchanged" means here. | Reasoning the statuses from the code alone: two of them are not obvious (see Unverified 2). |
| D14 | The failed-delivery log line | Withdrawn 2026-12-18. Not written at INFO (§1.2 row 15), so nothing replaces it. The replacement subscriber was built and dropped: it referenced an autoloaded constant from a load hook that production runs during environment configuration, before the autoloader is set up. | — |
| D15 | Where a delivery failure is sanitized | At the caller, around `deliver_now` only. The message is built first with `delivery.message`, outside the rescue, so a build failure keeps the mailer's own message (D2). Two call sites, `user.rb` and `order.rb`; the two in `notification.rb` and the marketing mail at `notification.rb:62` are not changed (§1.2, §1.6). | A `rescue_from` in `Notifier`: it would also change what `notification.rb` writes to the order log, which is the follow-up's decision. |

---

## 3. Approach, per unit

No migration, no dependency, no model spend, no serializer or route change, no consuming-repo change. Deploy ordering: insgt-api alone.

**U1 — signup dumps.** Delete `accounts_controller.rb:163`, `:167`, `:171`, `:175`. Nothing else in the method moves. Its return value is unused (`:155`).

**U2 — send outcomes.** In `request_verify`, replace `:34–36` with the existing predicate held in a local and one fixed line (D1); replace `:38` with the `provider_error` line. In `create_factor_uri`, replace `:65` with the fixed line and name the rescue `StandardError` (a bare `rescue` already means that).

**U3 — sanitized boundary.** Add `Auth::VerificationError`. Add the second rescue to `request_verify` (D5) and a method-level `rescue StandardError => error` to `check_verify`, each `raise VerificationError, '<fixed>', error.backtrace, cause: nil`. `SessionsController` is not edited: it has no rescue for this class, so the request stays a 500.

**U4 — reset mail.** `notifier.rb:48` becomes `raise RuntimeError, "<fixed, D2>", e.backtrace, cause: nil`. The `rescue Exception`, the `sleep 2`, `retry` and `MAX_TOKEN_RETRIES` stay.

**U5 — filter.** Append D6 to the list in `filter_parameter_logging.rb`.

**U6 — notification and invoice mail (added at the gate).** `notifier.rb:72` and `:90` get U4's treatment: `raise RuntimeError, "<D2>", e.backtrace, cause: nil`, with the class name appended in a seventh commit after the verification gate. The rescues, sleeps, retries and the production guard at `:58` stay.

**U7 — reset-mail delivery failure (added at the review).** D15 in `User#reset_password_and_send_notification`, with `spec/requests/reset_mail_delivery_failure_spec.rb`, which drives a failing delivery method through the real `deliver_now` at production's log level. The helper that renders exceptions as production does moves from `sessions_logging_spec.rb` into `spec/support/diagnostic_capture.rb`, since two files now use it.

**U8 — prepay notification delivery failure (added at the review).** D15 at `order.rb:1114`, in a private `deliver_prepay_notification`. The `NameError` of §1.2 row 17 is characterized, not fixed.

`Rails.logger`, the variable names `error` and `accepted`: full words, per the platform rule.

---

## 4. Spec plan

All new files; no existing spec is edited, skipped or deleted. Every file is tagged `:offline` (D11). Sentinels are unique per example: `S0A_PASSWORD_01!`, `S0A_CONFIRMATION_01!`, `s0a-registration-01@example.invalid`, `+1 202 555 0147`, `846291`, `S0A_PROVIDER_METADATA_01`, `S0A_ATTRIBUTION_01` (S0-A §G). Absence is asserted with `include?` on the whole capture, never a format snapshot.

Twilio stubs (D9): `POST https://verify.twilio.com/v2/Services/<sid>/Verifications` and `…/VerificationCheck` (`gems:twilio-ruby-5.76.0/…/verification.rb:27`, `verification_check.rb:27`), matched by regexp on the path and by `with(body: hash_including(…))`: `To` is the stored phone in international format, `Channel` is `sms` or `call`, `Code` is the submitted code. Per D8(a) each stub's path holds the synthetic service SID and each carries `with(basic_auth: [<synthetic account SID>, <synthetic token>])`. A request with any other body, service SID or credential matches no stub and fails under `:offline`.

| File | Covers |
|---|---|
| `spec/support/diagnostic_capture.rb` | `capture_info_log { … }` and `capture_all_output { … }` → String (D10); `:offline` around hook |
| `spec/support/twilio_verify_stubs.rb` | `use_synthetic_twilio_credentials` and the `stub_verification_*` / `stub_factor_request_error` stubs, each matching the synthetic service SID, `basic_auth` and body (D8a) |
| `spec/requests/accounts_auth_logging_spec.rb` | B1–B8 |
| `spec/lib/auth_logging_spec.rb` | B9–B15, B19–B21, B26, the notice half of B25 |
| `spec/requests/reset_mail_delivery_failure_spec.rb` | B38–B42 (U7) |
| `spec/models/order_prepay_notification_delivery_failure_spec.rb` | B43 (U8) |
| `spec/requests/sessions_logging_spec.rb` | B9, B10, B12, B13, B16–B18 through the routes |
| `spec/mailers/notifier_auth_logging_spec.rb` | B22, B23 (`spec/mailers/` does not exist yet) |
| `spec/mailers/notifier_delivery_failure_spec.rb` | B27–B31 (U6) |
| `spec/config/auth_parameter_filtering_spec.rb` | B24, the params half of B25 |

### Boundary cases

Expected values are reasoned from S0-A §D.5 and the source at `2fcf30ec`. "Capture" is the INFO log capture (D10).

| # | Case | Expected |
|---|---|---|
| B1 | Signup, no `marketing_source_id` | 200; account, user, email, phone persisted; `marketing_source_id` nil; capture holds no sentinel |
| B2 | Signup, known source `public_id` | 200; `account.marketing_source_id` is that source's id; `marketing_source_other` nil; no sentinel |
| B3 | Signup, source with key `other` and free text | 200; `marketing_source_other` is the text; the text is not in the capture |
| B4 | Email already held by a living user | 422 `errors`; no account created; no sentinel |
| B5 | Primary mobile already held | 422; no account; no sentinel |
| B6 | Phone Phoner rejects | 422; no account; no sentinel |
| B7 | Confirmation differs from password | A characterization of the base: 200, one account row added, no user row added. Measured on the base, `2fcf30ec`, before U1. This slice neither fixes nor depends on it. Neither sentinel in the capture. |
| B8 | No `account` envelope | 400 (`ParameterMissing`, rescuable under `show_exceptions = :rescuable`, `config/environments/test.rb:33`); no sentinel. Green on the base too: `require(:account)` at `:153` fails before the converter runs. A compatibility case, not a regression case. |
| B9 | Send, Twilio answers `pending`; once with `sms`, once with `call` | `true` / 200; the stub saw that `Channel` and the stored phone as `To`; capture has `auth.request_verify outcome=accepted` exactly once; no phone, no metadata sentinel |
| B10 | Send, Twilio answers `canceled` | `false` / 400 `Not able to send a code.`; `outcome=canceled` |
| B11 | Send, any other status (`max_attempts_reached`) | `true`; `outcome=accepted`. The label follows the existing predicate (`lib/auth.rb:36`); S0-A §D.6 forbids changing it. |
| B12 | Send, Twilio 400 whose message echoes the phone | `false` / 400; `outcome=provider_error`; the phone and the provider message are not in the capture |
| B13 | Send, connection failure (`to_raise(Faraday::ConnectionFailed)`) | helper: raises `Auth::VerificationError`, message `auth.request_verify failed`, `cause` nil; no `outcome=` line. Route, with exceptions rendered as in B18: HTTP 500, not the 400 of B12. |
| B14 | Send, internal error (`international_formatted` raises with a sentinel message) | as B13; sentinel absent from `message`, `full_message` and `cause` |
| B15 | Send, blank phone | `false`; no HTTP request; no log line |
| B16 | Check, `approved` | route: 200 with a JWT that decodes to the user; the stub saw the submitted `Code`; the code sentinel is not in the capture |
| B17 | Check, `pending` | `false` / 400 `Not able to verify code.`; no JWT |
| B18 | Check, Twilio 404 whose body carries a sentinel | helper: raises `Auth::VerificationError`, `auth.check_verify failed`, `cause` nil. Route, with the request's `action_dispatch.show_exceptions` set to `:all` and detailed exceptions off, so `DebugExceptions` renders and logs as production does: HTTP 500; the capture holds `Auth::VerificationError (auth.check_verify failed)`, no `Caused by:` line and no sentinel; the Lograge line says `status=500`; no JWT is encoded (spy on `JWT.encode`). |
| B19 | Check, user without a primary phone | `false`; no HTTP request |
| B20 | Check, `channel: :totp`, factor lookup fails | raises `Auth::VerificationError`, `cause` nil. Helper level only: the controller cannot pass `:totp` (`sessions_controller.rb:194`). |
| B21 | `create_factor_uri`, factor creation fails | `nil`; capture has `auth.create_factor_uri outcome=failed`; no sentinel |
| B22 | Reset mail, `mail` raises three times with a sentinel message | `RuntimeError`, message exactly `Notifier.send_reset_password_email error (attempts: 3)`, `cause` nil; `mail` called 3 times; `sleep` called twice with 2; nothing delivered |
| B23 | Reset mail, normal | one message to the user's primary email, `from` the scheduler's address when there is one |
| B24 | Filter over a nested payload | Masked at any depth: `username`, `USERNAME`, `scheduler`, `Scheduler`, `password`, `password_confirmation`, `email`, `phone_number`, `code`. The same through a JSON request sent in camelCase (`passwordConfirmation`, `phoneNumber`), read from `request.filtered_parameters`. Readable: `scheduler_id`, `schedulerId`, `username_hint`, `view: 'scheduler'`, `channel`, `marketing_source_id`. `userName` arrives as `user_name` and stays readable: that is the exact-key rule, and no code reads it (§1.4). |
| B25 | Honeybadger notice | built from a B13 and a B18 error, and from a request carrying `username` and `scheduler`: the JSON payload holds no sentinel in message, causes or params. Built outside any `rescue`, because the gem falls back to `$!` for a missing cause (`notice.rb:212`). Never sent. |
| B26 | Send inside `Rails.logger.tagged('S0A-REQUEST-01')` | the captured `auth.request_verify outcome=accepted` line carries the tag. Production tags every request with its id the same way (`production.rb:56`). |
| B27 | Notification mail, `Rails.env` stubbed to production, `mail` raises three times with a sentinel message | `RuntimeError`, message exactly `Notifier.send_notification_email error (attempts: 3): ArgumentError`, `cause` nil, backtrace the original's; `mail` called 3 times; `sleep` called twice with 2; nothing delivered |
| B28 | Notification mail, normal, `Rails.env` stubbed to production | one message with the given `to`, `subject` and `from` |
| B29 | Invoice mail, `mail` raises three times with a sentinel message | as B27 with `Notifier.send_invoice_email error (attempts: 3): ArgumentError` |
| B30 | Invoice mail, normal | one message to the given address, `from` the order's scheduler when there is one |
| B31 | `Notification#send_to` for an email notification, `Rails.env` stubbed to production, `mail` raises three times with a sentinel message (added at the verification gate) | the order has one event entry; it starts `Failed to send notification[<id>] to ` and ends `for order[<id>] -> Notifier.send_notification_email error (attempts: 3): ArgumentError`; no sentinel in it |
| B32 | The exception-rendering helper of `sessions_logging_spec.rb` (added at the verification gate) | both `env_config` keys are back at `:rescuable` and `true` after every example in the file, and after a wrapped block that raises |
| B33 | A verification 500, rendered as production does (`b18c702e`) | the log holds a trace line `lib/auth.rb:<n>:in 'Auth#request_verify'` (or `Auth#` for check) under the fixed message; the raised error has `backtrace_locations`. The same for the three mailer raises. |
| B34 | Query string `username=…&account[scheduler]=…&account%5Busername%5D=…&scheduler_id=42&account[scheduler_id]=43&view=scheduler` (`ff2674d7`) | no sentinel in `request.filtered_path` or in a Honeybadger notice; `scheduler_id=42`, `account[scheduler_id]=43` and `view=scheduler` readable |
| B35 | `DiagnosticCapture.without_network`, entered with four non-default WebMock settings, block raises (`6feb2eb0`) | no host allowed inside, localhost and the allowed host included; all four settings back afterwards. One example, no dependence on another. A tagged example runs with every host blocked. |
| B36 | withdrawn with D14 | — |
| B37 | withdrawn with D14 | — |
| B38 | `User#reset_password_and_send_notification`, delivery fails | `RuntimeError`, message exactly `User#reset_password_and_send_notification delivery failed: Net::SMTPFatalError`, `cause` nil, `backtrace_locations` include `app/models/user.rb`; with every logger at INFO, the capture plus stdout and stderr hold no `Failed delivery of mail` line and nothing the server said; the reset token is still set |
| B39 | Honeybadger notice built from B38's error | holds the fixed message; nothing the server said |
| B40 | Same method, `mail` raises three times | U4's message, `Notifier.send_reset_password_email error (attempts: 3)`, not the delivery one |
| B41 | `PUT /users/reset_password`, delivery fails, exceptions rendered | 500 with body `{"status":500,"error":"Internal Server Error"}`, as measured on the base; token set; log holds `RuntimeError (<B38 message>)`, a `user.rb` trace line, no `Caused by`, nothing the server said |
| B42 | `PUT /users/self/update_password` with an expired link, delivery fails | as B41 |
| B43 | `Order#send_prepay_notification`, delivery fails | `NameError` whose cause chain is `[NameError, RuntimeError]`; the `RuntimeError` is `Order#send_prepay_notification delivery failed: Net::SMTPFatalError` with `order.rb` in its locations; nothing the server said in any message of the chain or in a notice |
| B44 | Query string `username[]=…&account[scheduler][]=…&account[scheduler][name]=…&account%5bscheduler%5d%5b%5d=…&account[scheduler_id][]=44&my_scheduler=…` (`3b296bdc`, review round 2) | no sentinel in `request.filtered_path`; `account[scheduler_id][]=44` and `my_scheduler=…` readable |

2026-12-18: S0.3 replaced B42's example. `update_password` no longer sends mail (`docs/plans/s0-3-update-password-oracle.md` D3), so the example now asserts that an expired link does not reach delivery.

### Red, and the deliberate break, per unit

| Unit | Red at the base, for this reason | Deliberate break after green |
|---|---|---|
| U1 | B1–B7 sentinel assertions fail: the capture holds the password (line `:163`). B8 is green at the base. | Restore line `:171` alone → B2 and B3 red (B1 returns at `:164`); restore `:163` → B1 red |
| U2 | B9–B12, B21: the `outcome=` line is missing and the capture holds the phone | Interpolate `check.status` into the line → B11 red; restore `e.inspect` at `:38` → B12 red |
| U3 | B13, B14, B18, B20: the raw class is raised, and B18's FATAL block holds the provider message | Drop `cause: nil` → B13, B18 and B25 red |
| U4 | B22: message holds the sentinel, `cause` set | Drop `cause: nil` → B22 red |
| U5 | B24, B25: `username` and `scheduler` readable | Swap the Regexp for `:scheduler` → `scheduler_id` masked, B24 red |
| U6 amendment | B27, B29, B31: the message ends at the attempt count | Interpolate `e.message` after the class name at `:72` → B27 and B31 red |
| B32 | none on the production side; the helper already restored both keys | Leave `show_detailed_exceptions` out of the restore → every example in the file red |
| B33 | the two route examples and the four `backtrace_locations` assertions (`evidence/u7-red.txt`, 6 failures) | Pass `error.backtrace` at `auth.rb`'s first raise → the verify route and the helper example red |
| B34 | `S0A_QUERY_02 is in the logged path` (`evidence/r1fix-red.txt`) | the red itself: the filter without the bracket alternatives |
| B35 | `undefined method 'without_network'` (same file) | Restore three settings, not four → B35 red (`evidence/r1fix-break.txt`) |
| B38 at INFO | none: Rails already gates the line | Run the file without `at_production_log_level` → B38, B41, B42 red on `Failed delivery of mail` (`evidence/u7d2-break-level.txt`) |
| U7 raise | B38, B39, B41, B42: the raw `Net::SMTPFatalError`. Status, body and token assertions green on the base (`evidence/u7d2-red.txt`) | Drop `cause: nil` → B38, B39, B41, B42 red |
| U8 | B43: chain is `[NameError, Net::SMTPFatalError]` (`evidence/u8-red.txt`) | Drop `cause: nil` → chain grows a third element, B43 red |
| B44 | `S0A_QUERY_04 is in the logged path` (`evidence/r2fix-red.txt`) | the red itself: the filter without the suffix alternative |
| U6 | B27, B29: message holds the sentinel, `cause` set. B28 and B30 are green at the base. | Drop `cause: nil` at `:72` → B27 red; restore `e.inspect` at `:90` → B29 red |

---

## 5. Coverage table

10 Scope items, 6 Acceptance lines, 42 boundary cases: 58 rows. 44 at the plan gate; B31 and B32 came from the verification gate; B33–B35 and B44 from the review's fixes; S10, S11 and B38–B43 from U7 and U8. S9, B36 and B37 were withdrawn with D14 and are not counted. Scope and Acceptance are S0-A §D.6 and §D.14, numbered here because there is no prompt; S8 is the gate's addition.

| Row | Requirement | Proof |
|---|---|---|
| S1 | The four signup log calls are gone; query, early returns and attribution unchanged | spec — `accounts_auth_logging_spec.rb`, B1–B3 |
| S2 | `request_verify` logs a fixed outcome; `RestError` still returns false | spec — `auth_logging_spec.rb`, B9–B12 |
| S3 | `request_verify` re-raises anything else as `Auth::VerificationError`, fixed message, no cause | spec — `auth_logging_spec.rb`, B13, B14 |
| S4 | `check_verify` does the same at its public boundary, and never returns true or mints a JWT on failure | spec — `auth_logging_spec.rb` B18, B20; `sessions_logging_spec.rb` B18 |
| S5 | `create_factor_uri` logs a fixed outcome and returns nil | spec — `auth_logging_spec.rb`, B21 |
| S6 | The reset-mail terminal raise has no inspected exception and no cause; retries unchanged | spec — `notifier_auth_logging_spec.rb`, B22, B23 |
| S7 | `username` and `scheduler` are filtered as exact leaf keys | spec — `auth_parameter_filtering_spec.rb`, B24 |
| S8 | The notification and invoice mail raises have no inspected exception and no cause; retries unchanged | spec — `notifier_delivery_failure_spec.rb`, B27–B30 |
| S9 | withdrawn with D14 | — |
| S10 | A reset-mail delivery failure leaves `User#reset_password_and_send_notification` with a fixed message, the class name and no cause; status and body of the routes unchanged | spec — `reset_mail_delivery_failure_spec.rb`, B38–B42 |
| S11 | A prepay notification delivery failure carries nothing the mail server said in its cause chain | spec — `order_prepay_notification_delivery_failure_spec.rb`, B43 |
| A1 | No sentinel in any affected sink, across success, rejection, validation and exception cases | spec — every B row's absence assertion |
| A2 | Provider calls are stubbed and the network is blocked, failing closed | spec — in `auth_logging_spec.rb`: one example shows an unstubbed request raising `WebMock::NetConnectNotAllowedError` ("raises for a Twilio request no stub matches"); one is enough, since the block is the shared `:offline` hook and not per-file code (decided 2026-12-18). A send made with a second synthetic credential matches no stub and raises ("raises for a request made with any other credential, even when the rest matches a stub"). The hook restores the four WebMock settings it found, also when the example raises (B35). Check — every spec file the slice adds carries `:offline` on its top-level group: `grep -n "^RSpec.describe"` over the added files. |
| A3 | Signup, attribution and verification outcomes unchanged | spec — the status and persistence assertions of B1–B19, green on the base first (D13); the unknown-phone and missing-field responses stay with the existing `sessions_verify_spec.rb`, run unchanged |
| A4 | A safe outcome and request correlation remain | spec — the outcome lines (B9–B12, B21) and the tag on the line (B26) |
| A5 | No dependency, credential, schema or infrastructure change | check — `git diff --name-only <base>..HEAD` prints exactly the sixteen paths of §7. Rule: a manifest is a diff, not a behavior. |
| A6 | Existing specs unchanged and green | check — full `bundle exec rspec`, exit 0; `git diff --name-status <base>..HEAD -- spec` shows only `A` lines. Rule: the skill's before-handoff check. |
| B1–B44, less B36 and B37 | as §4 | spec — the file §4 assigns each; B32 and B33 in `sessions_logging_spec.rb` and the files B33 names; B34 and B44 in `auth_parameter_filtering_spec.rb`; B35 in `auth_logging_spec.rb` |

2026-12-18: after S0.3, S10's routes are one route, `PUT /users/reset_password`. `update_password` sends nothing and `PUT /sessions/reset_password` is removed (`docs/plans/s0-3-update-password-oracle.md` D3, §16).

---

## 6. Commit sequence

In insgt-api, on `fix/s0-a-2-auth-logging`, one unit each, messages per `git-commit-messages`, no trailer:

1. `fix: stop logging signup parameters` — U1, `accounts_auth_logging_spec.rb`, `spec/support/diagnostic_capture.rb`
2. `fix: log fixed outcomes for verification sends` — U2, `auth_logging_spec.rb` (B9–B12, B15, B21), `spec/support/twilio_verify_stubs.rb`
3. `fix: raise a sanitized error when a verification call fails` — U3, the rest of `auth_logging_spec.rb`, `sessions_logging_spec.rb`
4. `fix: keep the rescued exception out of the reset-mail failure` — U4, `notifier_auth_logging_spec.rb`
5. `fix: filter username and scheduler parameters` — U5, `auth_parameter_filtering_spec.rb`
6. `fix: keep the rescued exception out of notification mail failures` — U6, `notifier_delivery_failure_spec.rb`
7. `fix: name the exception class in notification mail failures` — U6 amended at the verification gate, B31
8. `test: check the exception-rendering settings are restored` — B32
9. `fix: keep the logged trace on sanitized errors` — B33
10. `fix: filter username and scheduler in query strings` — B34
11. `test: restore every WebMock setting after an offline example` — B35
12. `docs: qualify two comments on sanitized errors` — review nits, no behavior
13. `fix: sanitize reset-mail delivery failures` — U7, D15, B38–B42
14. `fix: sanitize prepay notification delivery failures` — U8, B43
15. `fix: filter array and child spellings of username and scheduler` — B44
16. `refactor: wrap long lines in the auth logging changes` — rubocop, no behavior

Commits 13 and 14 were rebuilt by cherry-pick after the review's second round, to drop the subscriber commit that had sat before them (`a33581bd`; then `6902dd15` and `06e21fe1`). Nothing had been pushed.

In insgt-platform, on `docs/s0-a-2-auth-logging`, cut from `main` in a separate worktree so the slice 7 working tree is not touched: `s0-a-security-hotfixes.md` unchanged first, so the v2 write-back is a diff; then this plan; then any plan change, each in its own commit; then the write-back (§10).

## 7. Files

Sixteen paths in insgt-api. Modified: `app/controllers/accounts_controller.rb`, `lib/auth.rb`, `app/mailers/notifier.rb`, `config/initializers/filter_parameter_logging.rb`, `app/models/user.rb` (U7), `app/models/order.rb` (U8). Added: ten files under `spec/` (§4): eight spec files and two support files. S0-A §F lists nine paths; the rest are D11's support files and the files of U6, U7 and U8.

## 8. Checks

- In the loop: `ruby -c` on each touched file and `git diff --check` (S0-A §D.10); the touched area's specs — `spec/requests/sessions_verify_spec.rb`, `password_rate_limit_spec.rb`, `users_create_spec.rb`, `accounts_account_type_spec.rb`, `phone_numbers_spec.rb`, `spec/models/user_primary_email_spec.rb`, `user_primary_phone_spec.rb`, `spec/config/honeybadger_spec.rb` (S0-A §G).
- Before the handoff, on the final HEAD: full `bundle exec rspec`; `ruby -c` on the four production files; `rails_best_practices -e "db/migrate,vendor" .` with the same warning count as the base (counted at the branch cut). The repo has no `.rubocop.yml`, no brakeman and no bundler-audit in its `Gemfile` (`grep -n -E "rubocop|brakeman|bundler-audit" Gemfile` → `rubocop` only), so lint is what slices 4 and 5 of the Rails upgrade used.
- Known flakes: `account_classification_rake_spec.rb:156` and `calculator_spec.rb:965` fail when a second ticks. A failure there is rerun, not fixed here.

## 9. Release and post-deploy verification

Dan's, on the Mac (S0-A §H.5–6, §D.11–13). Every command prints a count, a status or process metadata, never a log line, so nothing sensitive from before the release is displayed.

**Before promotion.** Dan fills in the target list; `insgtapi` on Heroku is the production API (gate decision 6). One row per target in the release record: the revision it runs now, the intended SHA, the release version, and the time the last old process stopped. Because the branch is cut from `master` and not from the deployed revision (gate decision 2), the record also lists every commit between the deployed revision and the merge commit: `git log --oneline <deployed>..<merge commit>`, which holds at least the two rake-task commits `e97523d3` and `2fcf30ec`.

Run once per target:

```bash
APP=insgtapi
heroku releases -n 1 -a "$APP"
heroku ps -a "$APP"
CUTOFF=<ISO time the last old dyno stopped, read from the line above>
heroku logs -n 1500 -a "$APP" | awk -v cutoff="$CUTOFF" '$1 > cutoff' | grep -c -E "convert_market_source_public_id_to_id|TWILIO_VERIFY|TOTP_URI ERROR"
heroku logs -n 1500 -a "$APP" | awk -v cutoff="$CUTOFF" '$1 > cutoff' | grep -c "auth.request_verify outcome="
```

| # | Check | Expected, reasoned before the code exists |
|---|---|---|
| 1 | Release SHA, per target | the merge commit of this branch |
| 2 | Process list | every web and worker process started after the release |
| 3 | Old prefixes after the cutoff | 0 |
| 4 | New outcome lines after the cutoff | at least 1 once anyone has signed in by SMS in the ordinary course; 0 until then is not a failure |
| 5 | 5xx count for `SessionsController` and `AccountsController#create_public` over the first hour | no higher than the hour before |
| 6 | Honeybadger over the next day | the mapping below |

No SMS, email or signup is sent to test the release, and no Twilio failure is induced (S0-A §D.12, §H.8). The provider paths are proven by the specs.

**Release record, 2026-12-18.** One target: `insgtapi`. Read by Dan from `heroku releases`, `heroku ps` and `heroku logs`; times UTC.

| Target | Live before | Released | Release | Last old process stopped |
|---|---|---|---|---|
| `insgtapi` | v691 `Deploy 795882f8` (2026-12-09). Config-only releases since: v692 `Set ACCOUNT_PASSWORD config vars` (2026-12-17 03:37), v693 `Detach PAPERTRAIL` (2026-12-17 22:38) | `f22cdfc2`, tag `v7.57.0`, the merge of `fix/s0-a-2-auth-logging` | v694, 08:49:41 | 08:49:44.921 (`backgroundworker.1`, status 0; `web.1` and `web.2` exited 143 at 08:49:43). New processes up 08:49:45–50. |

Commits shipped, `git log --oneline 795882f8..f22cdfc2`: 19. The sixteen of §6, the merge commit, and `e97523d3` and `2fcf30ec`, the `users:list_without_active_team` rake task (`lib/tasks/users.rake` and its spec; nothing runs it at boot or per request).

| # | Result |
|---|---|
| 1 | v694 `Deploy f22cdfc2`. Pass. |
| 2 | `backgroundworker.1`, `web.1`, `web.2`, all started after v694; no other process type. Pass. |
| 3 | 0 after the cutoff `2026-12-18T08:49:44.921396+00:00`. Pass. |
| 4 | 2, at 08:52:17 and 09:01:20, both `outcome=accepted`, each tagged with its request id, no phone number. **Both came from Dan's own test**: an SMS sign-in at 08:52 and a signup through the app at 09:01, followed by a verification. That departs from the line above and from S0-A §D.12: one production signup and two verification SMS were made to test the release. The signup's request logged only the Lograge summary (`status=200`, no parameters), and the signup created a real account in production. |
| 5 | Pending: first hour ends 09:49:41. Compare in Honeybadger or the Metrics tab, since the log buffer does not reach the hour before and Papertrail is detached. |
| 6 | Pending: by 2026-12-19. |

**What a reader of the logs, of Honeybadger and of an order's event log sees change.** One value in the apps moves: the notes of an order event written when a notification mail fails, which admins and schedulers read in insgt-ops (§1.2 row 14). No number moves, so there is no shift memo; this table stands in for one.

| Before | After |
|---|---|
| `convert_market_source_public_id_to_id: …`, `marketing_source: …`, `options: …` twice, per signup | nothing |
| `!!!!!!TWILIO_VERIFY_CHECK: …` and `…_STATUS: …` | `auth.request_verify outcome=accepted` or `outcome=canceled` |
| `!!!!!!TWILIO_VERIFY_ERROR: …` | `auth.request_verify outcome=provider_error` |
| `TOTP_URI ERROR: …` | `auth.create_factor_uri outcome=failed` (no caller today) |
| Honeybadger: `Twilio::REST::RestError`, `Twilio::REST::TwilioError` and any other class raised inside `Auth`, under `SessionsController#verify` and `#check_verify` | one class, `Auth::VerificationError`, split into groups by the preserved backtrace (D3). Its count is the sum of all of those, not the old `RestError` count. |
| `RuntimeError: Notifier.send_reset_password_email error (attempts: 3): #<…>` | the same without the inspected exception: one group, not one per message |
| `RuntimeError: Notifier.send_notification_email error (attempts: 3): #<…>` and the `send_invoice_email` twin | `RuntimeError: Notifier.send_notification_email error (attempts: 3): ArgumentError`: the class name in place of the inspected exception, so one group per class |
| Order event log, read in ops: `Failed to send notification[…] to … -> Notifier.send_notification_email error (attempts: 3): #<…>` (`notification.rb:230`) | `… -> Notifier.send_notification_email error (attempts: 3): ArgumentError`. The entry ends with the exception's class name and nothing the exception said. Rows written before the release keep the old text (§1.6). |
| Order event log, a notification whose delivery the mail server refused | unchanged: the entry still ends with the server's raw error. The log is mixed after this slice (§1.2); one follow-up covers all of it (§1.6). |
| Honeybadger and the exception log, reset mail refused by the mail server: `Net::SMTPFatalError: 550 5.1.1 <address>: …` under `UsersController#reset_password` or `#update_password` | `RuntimeError: User#reset_password_and_send_notification delivery failed: Net::SMTPFatalError`, grouped by the preserved trace. Distinct from the build failure, `Notifier.send_reset_password_email error (attempts: 3)`. |
| Honeybadger, prepay notification refused: `NameError` caused by `Net::SMTPFatalError: 550 …` | `NameError` caused by `RuntimeError: Order#send_prepay_notification delivery failed: Net::SMTPFatalError`. Still a `NameError` and still a 500: the rescue's bug is the follow-up's. |

**Recovery** is S0-A §D.13: forward-fix, never a rollback to a release without the redaction. A recovery build keeps the four deletions, every `cause: nil` and the filter.

## 10. Write-back

- S0-A document: version 2, a change-log line, and these amendments:
  - D1–D7 and D11 (D7 corrects §D.4).
  - §G: what D8 substituted for items 1–3 and why; items 1–3 were not met.
  - §H.2: the branch was cut from `master` at `2fcf30ec`, not from the deployed revision.
  - §D.3: scope extended to `send_notification_email` and `send_invoice_email` (U6), and to the order event log their message is written into (§1.2 row 14).
  - §D.6: the two U6 messages end with the rescued exception's class name; the reset-mail message does not. The backtrace is passed as locations. The filter Regexp also matches the query-string spellings of the two keys.
  - §D.3 again: scope extended to delivery failures of the reset mail (`user.rb`), and of the prepay notification (`order.rb`) (U7, U8). The rule: sinks that leave the app are in; the order event log is not.
  - §G: one unstubbed-request example, not one per file.
  - §D.5: the confirmation-mismatch signup is not an "existing 422" (§1.6).
  - Named follow-ups: the orphan-account signup, suite-wide test isolation, the integer provider status, what a failed notification records on the order (one item, §1.6), malformed JSON bodies (its own candidate row), the dead `PUT /sessions/reset_password`, marketing mail delivery failures, and the DEBUG log level in production.
- `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`: created, with the `file:line` map of §1.2 as it stands after the slice.
- `docs/architecture/reviews/<date>-slice-s0-a-2-insgt-api.md`.

## 11. Risks

- **Honeybadger regrouping.** Existing `verify` and `check_verify` 500s change class (§9). Anyone watching the old group sees it go quiet.
- **Less to go on in support.** A failed send says `provider_error` and nothing else. The detail is in the Twilio console.
- **Rolling deploy.** Old dynos log the old lines until they stop. S0-A §D.11 records that time.
- **S0-A.1 overlap.** None in production files. S0-A.1's `sessions_create_spec.rb` and this slice's `sessions_logging_spec.rb` are different files.
- **`:offline` and the real `.env`.** D8 relies on WebMock and on stubs that match only synthetic credentials, not on absent credentials.
- **Order logs say less (U6).** A notification that could not be built leaves an order log entry with the exception's class name and not its message (§9). The staff-readable reason is a follow-up.

## 12. Questions closed at the plan gate, 2026-12-17

None is open. Dan's answers, in the order the questions were asked:

1. **Test isolation.** D8 accepted on the two fail-closed conditions now written into it. §G is amended, not met. The review's other objections describe the existing suite and are a follow-up (§1.6). The before-handoff suite stays whole.
2. **Base.** Cut from `master` at `2fcf30ec`. Recorded as a departure from S0-A §H.2; §9 carries the commit list.
3. **Plan location.** insgt-platform, on `docs/s0-a-2-auth-logging`, S0-A committed unchanged first (§6).
4. **Original error class.** Left out. The integer HTTP status is the follow-up candidate (§1.6).
5. **The two other `e.inspect` raises.** Folded in as U6 and a sixth commit.
6. **Other deployments.** Does not block. §9 is parameterized by app; Dan fills in the targets before promotion.
7. **Orphan-account signup.** Its own fix. B7 stays a characterization, measured on the base before U1.

## 13. Unverified

1. That `Rails.logger` is a `BroadcastLogger` in test, that the Lograge and `DebugExceptions` lines reach a logger added with `broadcast_to`, and that `tagged` reaches it (D10, B18, B26). ~~Read from Rails 8.1's source, not run.~~ Run in U1–U3: the broadcast sink receives the Lograge line, the `DebugExceptions` FATAL block and the tag.
2. ~~B7's status and row counts.~~ Measured on the base before U1: 200, `Account.count` +1, `User.count` +0, as §1.6 reasoned.
6. That a request spec can turn exception rendering on for one request through its `env:` (B13, B18). If not, the example sets and restores `Rails.application.env_config`. **Resolved the second way:** `Rails::Engine#build_request` merges `env_config` over the request's env, so `sessions_logging_spec.rb` sets `action_dispatch.show_exceptions = :all` and `show_detailed_exceptions = false` on `Rails.application.env_config` and restores both in `ensure`. A detail, not a change to D10.
3. The WebMock URL patterns and the JSON a `VerificationInstance` needs. ~~Read from the gem's `@uri` lines, not exercised.~~ Exercised in U2 and U3. One correction: Auth strips the trailing `x` that `international_formatted` adds, so `To` is `+12025550147`.
4. ~~The `rails_best_practices` baseline at `2fcf30ec`.~~ Measured on a `git archive` of `2fcf30ec`: 343 warnings. Branch head: 342; the one removed is `accounts_controller.rb` "move model logic into model (marketing_source use_count > 4)", none added.
5. ~~Nothing in this plan was run.~~ True at the plan gate; every unit has since been run red, green and broken.
7. That WebMock's `basic_auth` matcher sees the credentials the Twilio client sends, and that the three WebMock settings can be read and restored through `WebMock::Config.instance` (D8). ~~Read from the gems, not run.~~ Both hold (U2). `WebMock.net_connect_allowed?` returns nil, not false, when nothing is allowed, so the hook's example asserts falsey.
8. That `send_notification_email` and `send_invoice_email` can be driven in a mailer spec with `Rails.env` stubbed and `mail` stubbed to raise (B27, B29). ~~Unrun.~~ They can (U6). B30's order needs a property and a `scheduled_at`, which the invoice templates read.

## 14. Plan review

One round. Codex `gpt-6-astra`, reasoning effort `max`, sandbox `danger-full-access` in worktree mode (the `codex sandbox true` probe failed), in a detached worktree at the base, `2fcf30ecbfb6a10f351b74fa7b3fe98889a00033`. The session header matched the command. 38 commands, 158,361 tokens, 2026-12-17 23:03:38Z to 23:10:55Z. Snapshot `/tmp/codex-plan-review-s0-a-2/plan.md`, sha256 `ff4df7ba8c0d850ad7a48f682fb36040abed186c8c6ba58a59ed3ad613f0eb7f` before and after. Afterwards the worktree was clean and at the base, and the real tree's HEAD and status were unchanged. 

**Second round: not run.** The skill runs one only if a blocker fix changes the commit sequence or the migration shape. The one blocker was P1; its fix (D8's two conditions) lands inside commits 1 and 2 and moves nothing. The sequence did grow by a sixth commit, but through gate decision 5, not through a blocker fix, and there is no migration. U6 is therefore unreviewed until the adversarial review reads its code. It has U4's shape, which this round did read.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | blocker | Decided at the gate; fixed | D8 accepted with two fail-closed conditions: stubs match the synthetic service SID and credentials, and `:offline` allows no hosts and restores what it found. §G is amended in the write-back, not met. |
| P2 | minor | Fixed in part | `git diff --check` added to §8. RuboCop rejected: the repo has no `.rubocop.yml`, and running without one was already declined for this repo (`docs/plans/rails-upgrade-slice-5.md`, Decisions 4). |
| P3 | minor | Rejected at the gate | The plan stays in insgt-platform, on its own branch (§6). |
| P4 | major | Fixed | Verified at `instrumentation.rb:80–82`. §1.3 corrected: Lograge is not a leak route. B18 now renders the exception so `DebugExceptions` logs, and asserts HTTP 500. |
| P5 | major | Fixed | Verified at `account.rb:519–527`. B7 no longer says "no account"; it characterizes the base. The defect is recorded in §1.6 as a named follow-up, and not fixed. |
| P6 | minor | Fixed | U1's break names B2 and B3 for line `:171` and B1 for `:163`; B8 marked green at the base. |
| P7 | major | Fixed | D10 gains the all-severity and stdout/stderr capture S0-A §D.9 asks for. |
| P8 | major | Fixed | Stubs match `To`, `Channel` and `Code`; B9 runs for `sms` and `call`; B13 gains a route case; the authorization responses are mapped to the existing spec under A3. |
| P9 | major | Fixed | §1.4 corrected (`userName` becomes `user_name`); B24 gains casing cases and readable controls. |
| P10 | major | Fixed | A4's configuration-diff check replaced by a spec, B26. |
| P11 | major | Fixed in part | §9 gains per-target rows, the process list, a time cutoff on the counts and the recovery rule. Decided at the gate: the commands are parameterized by app and Dan fills in the targets; the base is `master`, with the commit list in the release record. |
| P12 | major | Fixed | The SMS sign-in smoke is gone; §9 observes ordinary traffic. |
| P13 | minor | Fixed | §9 gains the before-and-after table and drops "about the same rate". |

Challenges to logged decisions: none raised.

## 15. Adversarial review

Two rounds of `predeploy-review-rails` with Codex; the record is `docs/architecture/reviews/2026-12-18-slice-s0-a-2-insgt-api.md`. Round 1 read `c665a881`, round 2 read `06e21fe1`, final HEAD `a765c7f9`. The changes made in answer to round 2 (dropping the subscriber, `at_production_log_level`, B44, and a lint pass) have not been read by a reviewer.

**Example counts, commit by commit.** The suite had 2373 examples at `950e0e1f`.

| Commit | Examples | The example that was red before the fix |
|---|---|---|
| `11057537` | 2374 (+1, B31) | B27, B29 and the new B31: the message ended at the attempt count |
| `c665a881` | 2375 (+1, B32) | none on the base; the deliberate break turned all nine in the file red |
| `b18c702e` | 2375 | six: both rendered-500 route examples, "keeps the backtrace of the original error", and the three mailer build-failure examples |
| `ff2674d7` | 2376 (+1, B34) | B34: `S0A_QUERY_02 is in the logged path` |
| `6feb2eb0` | 2375 (three hook examples became two) | the new B35: `undefined method 'without_network'` |
| `d34eb4cc` | 2375 | comments only |
| `f007ffef` | 2380 (+5, B38–B42) | B38, B39, B41, B42: the raw `Net::SMTPFatalError`. B40 was green before and after |
| `1c5683aa` | 2381 (+1, B43) | B43: the chain was `[NameError, Net::SMTPFatalError]` |
| `3b296bdc` | 2382 (+1, B44) | B44: `S0A_QUERY_04 is in the logged path` |
| `a765c7f9` | 2382 | lint only |

