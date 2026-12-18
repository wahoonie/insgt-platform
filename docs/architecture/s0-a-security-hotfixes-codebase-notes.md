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
| `spec/requests/reset_mail_delivery_failure_spec.rb` | Reset mail, delivery failure: the helper, the notice, the two routes. Runs at production's log level. | S0-A.2 |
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
