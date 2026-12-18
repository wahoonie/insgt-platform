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

## S0-A.1 and S0-A.3

Not implemented. No entries.
