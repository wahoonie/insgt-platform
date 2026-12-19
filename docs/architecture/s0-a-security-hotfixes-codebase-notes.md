# S0-A security hotfixes — codebase notes

The `file:line` map for `docs/plans/s0-a-security-hotfixes.md`. Flat and factual: file, line, what it is, which slice put it there. Verify an entry before relying on it; lines move.

Lines are insgt-api at `a765c7f9` on `fix/s0-a-2-auth-logging` (base `2fcf30ec`, `master`). Nothing here is merged or deployed yet.

## S0-A.2 — sensitive authentication logging

### Production code

| File and line | What it is | Slice |
|---|---|---|
| `app/controllers/accounts_controller.rb:162` | `convert_market_source_public_id_to_id`. The four `Rails.logger.info` dumps are gone; the method logs nothing. | S0-A.2 |
| `lib/auth.rb:11–37` | ARCHITECTURE NOTES: why log lines are literals, why errors are re-raised with `cause: nil`, the two invariants. | S0-A.2 |
| `lib/auth.rb:42` | `Auth::VerificationError < StandardError`. Its message is one of two literals. | S0-A.2 |
| `lib/auth.rb:67`, `:70` | `auth.request_verify outcome=accepted`, `outcome=canceled`, `outcome=provider_error`. The only log lines in `request_verify`. | S0-A.2 |
| `lib/auth.rb:73` | Any `StandardError` but `RestError` leaves `request_verify` as `VerificationError, 'auth.request_verify failed'`, original `backtrace_locations`, `cause: nil`. | S0-A.2 |
| `lib/auth.rb:91` | The same for `check_verify`: `'auth.check_verify failed'`. Covers the sms/call branch and the TOTP branch. | S0-A.2 |
| `lib/auth.rb:101` | `auth.create_factor_uri outcome=failed`. No caller today. | S0-A.2 |
| `app/mailers/notifier.rb:51` | Reset mail, build failure: `RuntimeError`, `Notifier.send_reset_password_email error (attempts: N)`, `cause: nil`. | S0-A.2 |
| `app/mailers/notifier.rb:80`, `:103` | Notification and invoice mail, build failure: the same with `: <ExceptionClass>` appended. | S0-A.2 |
| `app/models/user.rb:99–115` | `reset_password_and_send_notification`. Builds with `delivery.message` outside the rescue, delivers inside it; a delivery failure becomes `User#reset_password_and_send_notification delivery failed: <ExceptionClass>`. | S0-A.2 |
| `app/models/order.rb:1114`, `:1133–1141` | `send_prepay_notification` delivers through `deliver_prepay_notification`, which does the same with `Order#send_prepay_notification delivery failed: <ExceptionClass>`. | S0-A.2 |
| `config/initializers/filter_parameter_logging.rb:20–22` | The Regexp filter for `username` and `scheduler` as whole keys, including their query-string spellings. `scheduler_id` stays readable. | S0-A.2 |

### Spec support

| File and line | What it is | Slice |
|---|---|---|
| `spec/support/diagnostic_capture.rb:15` | `capture_info_log { }`: what `Rails.logger` receives at INFO and above. | S0-A.2 |
| `spec/support/diagnostic_capture.rb:23` | `capture_all_output(level:) { }`: the same at DEBUG by default, plus `$stdout` and `$stderr`. Not for code that runs SQL at DEBUG. | S0-A.2 |
| `spec/support/diagnostic_capture.rb:43` | `at_production_log_level { }`: sets every logger behind `Rails.logger` to INFO. Needed wherever Rails decides whether to write a line by asking the logger's level. | S0-A.2 |
| `spec/support/diagnostic_capture.rb:60`, `:76` | `rendering_exceptions_as_production_does { }` and `expect_exception_rendering_restored`. The first mutates `Rails.application.env_config`; every file that uses it calls the second in an `after`. | S0-A.2 |
| `spec/support/diagnostic_capture.rb:83` | `DiagnosticCapture.without_network { }`, and the `:offline` around hook that calls it. Blocks every host and restores the four WebMock settings. | S0-A.2 |
| `spec/support/twilio_verify_stubs.rb:19` | `use_synthetic_twilio_credentials`. Every stub in the file matches only these. | S0-A.2 |
| `spec/support/twilio_verify_stubs.rb:28–56` | `stub_verification_send`, `_send_error`, `_send_failure`, `stub_verification_check`, `_check_error`, `stub_factor_request_error`. | S0-A.2 |

### Specs

| File | Covers | Slice |
|---|---|---|
| `spec/requests/accounts_auth_logging_spec.rb` | Signup: status, persistence and no sentinel in the log (B1–B8). B7 characterizes the orphan-account signup. | S0-A.2 |
| `spec/lib/auth_logging_spec.rb` | `Auth`: outcome lines, the sanitized error, the Honeybadger notice, isolation, the `:offline` hook. | S0-A.2 |
| `spec/requests/sessions_logging_spec.rb` | `/sessions/verify` and `/sessions/check_verify`, including both 500s rendered as production does. | S0-A.2 |
| `spec/mailers/notifier_auth_logging_spec.rb` | Reset mail, build failure and normal path. | S0-A.2 |
| `spec/mailers/notifier_delivery_failure_spec.rb` | Notification and invoice mail, build failure and normal path; the order event entry after a failed build. | S0-A.2 |
| `spec/requests/reset_mail_delivery_failure_spec.rb` | Reset mail, delivery failure: the helper, the notice, and the one route that sends (`PUT /users/reset_password`). Since S0.3 its `update_password` example asserts that an expired link does not reach delivery. Runs at production's log level. | S0-A.2, S0.3 |
| `spec/models/order_prepay_notification_delivery_failure_spec.rb` | Prepay notification, delivery failure: the cause chain. | S0-A.2 |
| `spec/config/auth_parameter_filtering_spec.rb` | The filter over nested hashes, JSON requests, query strings and a notice. | S0-A.2 |

### Left as found, and why it matters to the next slice

| File and line | What it is |
|---|---|
| `app/controllers/sessions_controller.rb:181` | `email.user_id` raises `NoMethodError`: `PUT /sessions/reset_password` never reaches the mail for a matching email. S0-A.1 owns this file. |
| `app/controllers/sessions_controller.rb:38–40` | The same action's guard requires a session `username` and `password` before it reads the email. |
| `app/models/notification.rb:213`, `:230` | Order event entries for a failed SMS or email: raw `$ERROR_INFO`, and `email.inspect` on the email path. The build-failure message is fixed; everything else in the entry is as it was. |
| `app/models/notification.rb:223`, `:225` | The two `deliver_now` calls whose delivery failures are not sanitized. Their only sink is the order event log. |
| `app/models/notification.rb:62` | Marketing mail, delivered with no rescue. |
| `app/models/order.rb:1117–1121` | The rescue in `send_prepay_notification` names `order`, `order_event_tag` and `failure`, none of which exists: it raises `NameError`. |
| `app/helpers/order_logs_helper.rb:3` | The one serializer of `order_logs.notes`. `OrderLogsController` (`:3`) allows `system_admin` and `system_scheduler`. |
| `app/models/account.rb:519–527` | `create_first_users` ignores a false `user.save`: the orphan-account signup. |
| `config/environments/production.rb:61` | `RAILS_LOG_LEVEL`. At `debug`, SQL binds, every mail and Action Mailer's failed-delivery line are logged. |
| `config/environments/production.rb:109` | Loads `ActionMailer::Base` during environment configuration. An `ActiveSupport.on_load(:action_mailer)` block in an initializer therefore runs at once in production, before the autoloader is set up, and lazily everywhere else. |

## S0-A.1 — master password authentication guard

Lines are insgt-api at `2442aa0f` on `fix/s0-a-1-master-password-guard` (base `f22cdfc2`, `master`), merged to `master` as `f1ff654e` and released on `insgtapi` as v695 on 2026-12-18. The slice plan is `docs/plans/s0-a-1-master-password-guard.md`.

### Production code

| File and line | What it is | Slice |
|---|---|---|
| `app/controllers/sessions_controller.rb:1` | `require 'digest'`, for the master comparison. | S0-A.1 |
| `app/controllers/sessions_controller.rb:47–65` | ARCHITECTURE NOTES above `create`: the order of its steps and the two invariants (no token without a matched user; a blank or missing side never matches). | S0-A.1 |
| `app/controllers/sessions_controller.rb:68` | `submitted_password = params[:password]`, read once. Every later step uses this value; `create_params[:password]` is no longer read. | S0-A.1 |
| `app/controllers/sessions_controller.rb:71` | The type guard: not a `String` is 422, before the query and before BCrypt. | S0-A.1 |
| `app/controllers/sessions_controller.rb:75` | The NUL guard: a string holding a NUL is 422, before the query. | S0-A.1 |
| `app/controllers/sessions_controller.rb:77–92` | The eligibility query. Not changed by this slice. | — |
| `app/controllers/sessions_controller.rb:95` | The absent-user guard: no match is 422 before either password is tried. | S0-A.1 |
| `app/controllers/sessions_controller.rb:97–102` | Ordinary password first; only its failure reaches the master predicate. Ordinary success clears the reset fields; master success does not. | S0-A.1 |
| `app/controllers/sessions_controller.rb:167–169` | `user_not_authenticated?(user, submitted_password)`. One caller, `:97`. | S0-A.1 |
| `app/controllers/sessions_controller.rb:179–188` | `master_password_authenticated?(submitted_password)`. The only reader of `ENV['ACCOUNT_PASSWORD']` in the app (`:180`); the other in the repo is `lib/tasks/cypress_users.rake:12`. Type, then `valid_encoding?`, then `blank?`, then `secure_compare` over SHA-256 digests. | S0-A.1 |

### Spec support

| File and line | What it is | Slice |
|---|---|---|
| `spec/support/master_password_configuration.rb:26` | `configure_master_password(value)`: stubs `ENV['ACCOUNT_PASSWORD']` (nil is the absent variable), counts reads, and makes `ENV.fetch` raise for that key. Included in request specs. | S0-A.1 |
| `spec/support/master_password_configuration.rb:38`, `:42` | `master_password_reads`, `reset_master_password_reads`. | S0-A.1 |

### Specs

| File and line | What it is | Slice |
|---|---|---|
| `spec/requests/sessions_create_spec.rb` | `POST /sessions`: 97 examples, B1–B33 and B38–B43 of the plan, each marked with its B number in a comment. | S0-A.1 |
| `spec/requests/sessions_create_spec.rb:35–65` | `install_request_spies` and `sign_in`. Counts of `JWT.encode`, `BCrypt::Engine.hash_secret`, `User.joins` and `secure_compare` are reset per request. | S0-A.1 |
| `spec/requests/sessions_create_spec.rb:83` | `seeded_row_state`: gives the reset fields values before a refusal's snapshot, so "unchanged" is never nil compared with nil. | S0-A.1 |
| `spec/requests/sessions_create_spec.rb:589` | The example that pins the `username` defect. A fix of `username` changes it. | S0-A.1 |
| `spec/requests/sessions_authentication_compatibility_spec.rb` | `verify`, `check_verify` and earlier tokens with the master password unset, empty and set: 13 examples, B34–B37. | S0-A.1 |

### Left as found, and why it matters to the next slice

| File and line | What it is |
|---|---|
| `app/controllers/sessions_controller.rb:190–198` | `create_params`. Calls `gsub` on `params[:username]` with no type check and is evaluated six times in `create`. Its `:password` key is now unread. Any digit in the identifier selects the phone branch. |
| `app/controllers/sessions_controller.rb:200–210` | `require_params` and `missing_required_params?`: defined, wired to nothing. |
| `app/controllers/sessions_controller.rb:122` | `check_verify`'s own `render_not_authenticated if user.blank?`. Older than this slice, and the same text as `:95`. |
| `app/controllers/sessions_controller.rb:230` | `email.user_id` in `find_reset_password_user`: `PUT /sessions/reset_password` still raises. |
| `docs/plans/impersonation.md` | Removes the master branch this slice guards, and has to rebase on it. |

## S0-A.3 — safe archiver error notifications

Lines are insgt-order-archiver (`functions/insgt-order-archiver`) at `2a93260a` on `fix/s0-a-3-safe-error-notifications` (base `98167ec0`, `main`), merged to `main` as `3ebaee1` (the same tree) and released to prod on 2026-12-18. The slice plan is `docs/plans/s0-a-3-safe-error-notifications.md`.

### Production code

| File and line | What it is | Slice |
|---|---|---|
| `handler.js:15` | `ssmClient`, built with `maxAttempts: 1`. Its only user is the notification's parameter read. | S0-A.3 |
| `handler.js:36–48` | ARCHITECTURE NOTES: everything said about a failure comes from fixed lists and named fields; the two invariants. | S0-A.3 |
| `handler.js:50`, `:54`, `:61` | `OPERATIONS`, `CATEGORIES`, `EXPECTED_CATEGORIES` (the four categories that never mail). | S0-A.3 |
| `handler.js:68–70` | The three notification budgets: 1000 ms parameter read, 1000 ms send, skipped under 2500 ms remaining. | S0-A.3 |
| `handler.js:76` | `ArchiverFailure`: the one error the module throws on purpose. Holds an operation, a category and a validated status; its message is a literal. Not exported. | S0-A.3 |
| `handler.js:85` | `zip(event, context)`. `context` is read for `awsRequestId` and `getRemainingTimeInMillis()` only. | S0-A.3 |
| `handler.js:140–166` | `archiveFailed`, a boolean set by the archive, stream and file-stream listeners and by the `.catch` on `archive.finalize()` (`:164`). Nothing of the error is kept. | S0-A.3 |
| `handler.js:167–175` | The upload catch: `upload_archive` / `upload_failed`, 400 `Error uploading to S3`. | S0-A.3 |
| `handler.js:177–196` | The outer catch. `instanceof ArchiverFailure` or `handler` / `internal_error`; 500 `Could not get resources` or `Internal server error`. No `stack` key. | S0-A.3 |
| `handler.js:206` | `buildDiagnostic(fields)`: the allowlist. `httpStatus` only 400 or 500; `downstreamStatus` only an integer 100–599; `invocationId` only a UUID; unlisted operation or category becomes `unknown`. | S0-A.3 |
| `handler.js:234` | `reportFailure(failure, context)`: logs first, then mails unless the category is expected. Never throws. The only caller of `sendErrorNotification`. | S0-A.3 |
| `handler.js:252`, `:263` | `remainingTimeInMillis` (an invocation that cannot say has enough) and `logNotificationOutcome`. | S0-A.3 |
| `handler.js:304–331` | `getResources`. Endpoint, params and `Authorization` forwarding unchanged; its catch reads only the numeric status and throws `ArchiverFailure`. Sends no mail. | S0-A.3 |
| `handler.js:531`, `:540` | `ERROR_MESSAGES` and `renderErrorPage(message)`: one of six messages, or `Unknown error`. | S0-A.3 |
| `handler.js:557–603` | `sendErrorNotification(diagnostic, context)`: one `try` around the parameter read, the key check, the SendGrid setup and the send; `text` only. The catch logs a category and reads nothing of the error. | S0-A.3 |
| `handler.js:587` | The send's own abort signal, set as a request default of the SendGrid client before every send. The client's timeout stops at response headers. | S0-A.3 |
| `handler.js:608` | `startDeadline(milliseconds)`: an `AbortController` on the handler's own timer, with `clear`. Not `AbortSignal.timeout`. | S0-A.3 |
| `handler.js:620` | `getParams(event)`: returns `{ params }` (a new `{orderId, size, bundle}`) or `{ error }` holding one of `ERROR_MESSAGES`. | S0-A.3 |
| `handler.js:645–646` | `buildDiagnostic` and `renderErrorPage` exported, for the tests only. | S0-A.3 |
| `package.json:7` | `scripts.test`: `node --test test/handler.test.cjs`. | S0-A.3 |
| `README.md:21`, `:44`, `:61`, `:96`, `:129` | Error reporting, Testing, Deployment (clean worktree, `npm ci` from the lockfile, the container smoke), the code-only release with its two stack notes, and recovery without the raw notifier. | S0-A.3 |

### Tests

| File and line | What it is | Slice |
|---|---|---|
| `test/helpers/load-handler.cjs:135` | `loadHandler(options)`: compiles the real `handler.js` with `vm.compileFunction` in the test process's context and hands it stubs for every import, a synthetic `process.env` and a captured console. Returns `zip`, `calls`, `mails()`, `handlerProcess`. | S0-A.3 |
| `test/helpers/load-handler.cjs:30–36` | The network guard: `net.Socket.prototype.connect`, `dns.lookup` and `dns.promises.lookup` throw for the whole test process. | S0-A.3 |
| `test/helpers/load-handler.cjs:39` | `withSocketConnect(replacement, callback)`: swaps the socket guard for one example and restores it in a `finally`. | S0-A.3 |
| `test/helpers/load-handler.cjs:47` | The `unhandledRejection` listener behind B42. | S0-A.3 |
| `test/helpers/load-handler.cjs:218` | `createHandlerRequire(modules)`: throws `unmocked import: <name>` for anything it was not given. | S0-A.3 |
| `test/handler.test.cjs` | 140 examples, each named with its B number (B1–B12, B15–B44, B46–B48, B50, B51). B42 is last: it asserts no example left an unhandled rejection. | S0-A.3 |
| `test/archive-package.test.cjs` | 9 examples with real locked modules: `sharp` and `archiver` (B13, B14), the SSM client over a synthetic transport (B45), `@sendgrid/mail` against a connect that never opens (B49, with two guard-restored examples) and against a synthetic socket whose body trickles or never arrives (B51). Not part of `npm test`: it needs the native binding of the machine it runs on. | S0-A.3 |

### Left as found, and why it matters to the next slice

| File and line | What it is |
|---|---|
| `handler.js:336`, `:390`, `:425`, `:474` | `getFilePassThroughStream`, `getResizeStream`, `getWatermarkBuffer`, `parseContentType`. Their code is identical to the base; only commented lines were removed (`2a93260`). A failed source read or an unsupported type never ends the upload's stream: the handler hangs (S0-A M.14). |
| — | No commented `console` dump remains in `handler.js`: the owner's `2a93260` removed the last 18 comment lines, inside and outside the archive functions. Nothing to turn back on. |
| `handler.js:307` | `orderId` interpolated into the manifest URL, unescaped and untyped. |
| `handler.js:129–130`, `:490–497` | The upload writes the manifest's key with the manifest's version as metadata, and `zipAlreadyExists` trusts that version: an archive stored by a run that then answered 400 is served on the next request. |
| `serverless.yml:6–15` | Stage `dev`: prod's buckets and support address, and a tunnel hostname as the API. |
| `serverless.yml` (no `package` key) | Everything that is not a dev dependency ships, the tests included. The four AWS SDK packages are dev dependencies: production uses the runtime's. |
| `apps/insgt-ops/src/app/raw-photos/store/raw-photo.service.ts:56–58` | `downloadZipUrl`: posts `{orderId}` with a user's JWT to this Lambda. Called from `orders/raw-photos/order-raw-photos.component.ts:73–78` and `processing/dashboard/daily-tasks.component.ts:204–209`. By source it is always refused. |
| `functions/insgt-raw-archiver/handler.js:82–84`, `:91–101` | Reflects `error.message` in a 400 and forwards `Authorization`. No caller in the workspace. |

---

## S0.3 — update_password oracle and the reset routes

Lines are insgt-api at `0edd3b52` on `fix/s0-3-update-password-oracle` (base `f1ff654e`, `master`). Not merged when this was written. The slice plan, which is also its design, is `docs/plans/s0-3-update-password-oracle.md`.

### Production code

| File and line | What it is | Slice |
|---|---|---|
| `app/models/email.rb:33` | `scope :user_address`. Exact, case-insensitive lookup of a user's address: `LOWER(emails.address) = LOWER(?)`, user resource type only, blank or NUL-holding input returns `none`. No status filter, on purpose; callers add their own. The only address lookup the reset routes use. | S0.3 |
| `app/controllers/users_controller.rb:2–6` | The `password-reset` limit on `reset_password`: 10 per 10 minutes per IP, cache key `rate-limit:password-reset:<ip>`. The key is unchanged from before S0.3; `password_rate_limit_spec.rb` seeds it as a literal. | S0-A.2; comment S0.3 |
| `app/controllers/users_controller.rb:12–15` | `UPDATE_PASSWORD_LIMIT = 10` and its `rate_limit`, `name: 'update-password'`, per IP, its own counter. There is no address-keyed limit (plan D5). | S0.3 |
| `app/controllers/users_controller.rb:210` | `find_reset_password_user`: `Email.user_address(...).first`. A `%` or `_` in the address is a literal. `.first` is the lowest id and can be a deleted row (see below). | S0.3 |
| `app/controllers/users_controller.rb:222–223` | `reset_password_params`: `params.expect(user: [:email])`. A `user` that is not an object is 400. | S0.3 |
| `app/controllers/users_controller.rb:249–267` | `find_update_password_user`. One query: the user holding the submitted `reset_token` whose id is among `Email.user_address(token)`. Blank, NUL-holding or missing values, a wrong pair, a nil `reset_at` and a link two hours old or older all get the same refusal. Sends no mail, writes nothing. | S0.3 |
| `app/controllers/users_controller.rb:269` | `render_reset_link_refused`: the one refusal, 422, text approved by the engineer and asserted as a literal in `users_update_password_spec.rb`. | S0.3 |
| `app/controllers/sessions_controller.rb:15–21` | `RESET_PASSWORD_LIMIT` and `RATE_LIMIT_WINDOW` stay here and are read by `UsersController`. This controller no longer has a `reset_password` action, its `rate_limit`, or `find_reset_password_user`. | S0.3 (U5) |
| `config/routes.rb` | `PUT /sessions/reset_password` is gone; the path answers 404. | S0.3 (U5) |

### Specs

| File | Covers | Slice |
|---|---|---|
| `spec/models/email_user_address_spec.rb` | The scope: wildcards as literals, case folding on both sides, resource type, blank and NUL, a deleted row returned. 6 examples. | S0.3 |
| `spec/requests/users_update_password_spec.rb` | `update_password`: the refusal's literal and every refusal compared with it; no mail and no write on refusal; the two-hour boundary; success and reuse; a deleted user's JWT refused; a malformed `user` is 400. 22 examples. | S0.3 |
| `spec/requests/users_reset_password_spec.rb` | `reset_password`: `%` and `_` send nothing; exact match sends; a malformed `user` is 400. 3 examples. | S0.3 |
| `spec/requests/sessions_reset_password_removed_spec.rb` | The removed path: the same 404 and body for a matching address, a non-matching one, no session parameters and the 11th request; no route, no action. 6 examples. | S0.3 |
| `spec/requests/password_rate_limit_spec.rb` | Adds the `update-password` limit (11th request 429, per IP, separate from `password-reset`, window end) and the literal `password-reset` key. | S0-A.2, S0.3 |

### Left as found, and why it matters to the next slice

| File and line | What it is |
|---|---|
| `app/controllers/users_controller.rb:210` | The sender's `.first` can pick a deleted email row. In the production restore, 12 addresses have a deleted lowest-id row and an active row on another user; those 12 users get a 200 and no mail. Base behavior. A status filter here is a decision for the engineer (plan §17.2 item 1). |
| `app/controllers/users_controller.rb:136–153` | `reset_password` rotates the token on every call, delivers inside the request, and answers 500 when delivery fails against 200 for an unknown address. S1 direction: plan §1.6 item 2. |
| `app/controllers/users_controller.rb:155–` | `update_password` after the before-action: lookup and save are not one transaction, and a blank or malformed password with a valid link answers 200 and uses the link up (plan §17.2 items 3 and 4). |
| `app/models/user.rb:131–144` | `clear_password_reset!` and `reset_password!`, the only writers of `reset_token` and `reset_at`; they set both together. |
| `lib/app_jwt.rb:25` | Passes the algorithm in `JWT.decode`'s `verify` position and is safe only through the gem's default of `['HS256']`; a JSON-array payload and an object `sub` raise `TypeError`. Probed, no bypass, not changed (plan §1.6 item 12). |
| `app/models/email.rb` `taken_by_a_living_owner?`, `sessions_controller.rb` `create` | Fold the address in Ruby, not SQL. 0 rows differ between the two folds in the production restore (plan §1.6 item 7). |
| S0-A.1's row for `sessions_controller.rb:230` above | Superseded: `find_reset_password_user` in `SessionsController` was removed by U5. |

---

## S0.3a — the reset sender's lookup, and users with no account

Lines are insgt-api at `f57e82be` on `fix/s0-3a-reset-sender-lookup` (base `a9bc3a2c`, `master`, the S0.3 merge). Not merged when this was written. The plan, which is also the design, is `docs/plans/s0-3a-reset-sender-lookup.md`. Line numbers in the S0.3 section above are at `0edd3b52` and have moved in `users_controller.rb` below line 210.

### Production code

| File and line | What it is | Slice |
|---|---|---|
| `app/controllers/users_controller.rb:210–227` | `find_reset_password_user`: `Email.user_address(...).active.where(resource_id: User.active.select(:id)).order(:id).first`. The sender's rule: an active row of an active user, lowest email id. The filter is here, not in the scope. | S0.3a (U1) |
| `app/controllers/users_controller.rb:262–279` | `find_update_password_user`: `User.active`, through `Email.user_address(address).active`. A deleted user, or a link whose address row was deleted, gets the one refusal. Rule 4 of the comment above it (`:253`). | S0.3a (U4) |
| `app/mailers/notifier.rb:37` | `user.accounts.first&.scheduler`. With no active account the mail goes out from the default sender. | S0.3a (U2) |
| `app/views/notifier/send_reset_password_email.text.erb:14`, `.html.erb:1` | The scheduler's address prints only when the scheduler has an active primary email. Name and phone lines are unchanged. | S0.3a (U3) |

### Specs

| File and line | Covers | Slice |
|---|---|---|
| `spec/requests/users_reset_password_spec.rb`, "the row the sender chooses" | Deleted rows, deleted users, a retired address, two active holders (lower email id). Its `holder` helper writes the address past `Email`'s validation, because the shared rows it needs predate that validation. | S0.3a |
| `spec/requests/users_reset_password_spec.rb:205`, `:275` | A user with no account (three states) and a user whose scheduler has no address: same status and body as an unknown address, and the mail goes out. | S0.3a |
| `spec/requests/users_update_password_spec.rb:310`, `:341`, `:359` | A link refused for a deleted user or a deleted address row; a token issued at sign-in refused once the user is deleted (replaces S0.3's B28); an admin-generated link completes. | S0.3a |

### Left as found, and why it matters to the next slice

| File and line | What it is |
|---|---|
| `app/controllers/users_controller.rb:219–223` | Two active users holding one address: the lower email id is mailed, the other cannot reset. 24 addresses in the production restore. For S1. |
| `app/models/user.rb:99–101`, `app/mailers/notifier.rb:28–29` | The token is rotated before the mailer returns for a user with no active primary. An active user with only a non-primary active row loses a live link and gets no mail. 0 in the restore. For S1, with token reuse. |
| `app/controllers/users_controller.rb:127–134` | The admin link for an active user with no active primary answers 200 with a link ending `?token=`, which `update_password` refuses, and rotates the token. 12 such users in the restore, none with any email row. |
| `app/models/user.rb:295–302`, `:289–293` | `User#scheduler` reads `account_where_owner` with no status filter, so the mail's signature can name the scheduler of a deleted account while `From:` is the default sender. |
| `app/models/role.rb:20–28` | The session's account query filters the membership and the role on status, not the account: a user on a deleted account signs in with it in the session. 18 users in the restore. |
| `app/views/notifier/send_reset_password_email.html.erb:1` | With a scheduler that has a phone and no address, a ` \|` stays after the phone. The HTML fallback signs `Insight Photos Team`; the text part always signs `InsightPhotos Team` (`text.erb:12`). |
| 25 active users with no active account | 18 on a deleted account, 5 with only deleted memberships, 2 with none. Whether they are attached or deactivated is the engineer's decision. |

