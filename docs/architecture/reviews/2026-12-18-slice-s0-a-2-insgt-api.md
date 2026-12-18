# Review record — S0-A.2 sensitive authentication logging, insgt-api

**Date:** 2026-12-18
**Branch:** `fix/s0-a-2-auth-logging`, base `2fcf30ec` (`master`). Round 1 read `c665a881`. Round 2 read `06e21fe1`. Final HEAD `a765c7f9`.
**Skill:** `predeploy-review-rails`, with the Codex step
**Rounds:** two, the skill's limit. Every finding in code the branch added or changed was fixed. **The fixes made after round 2 have not been read by a reviewer** (see *After round 2*). A third round is the owner's call.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `2fcf30ec...c665a881`, 12 files | `2fcf30ec...06e21fe1`, 19 files, with the seven commits after `c665a881` named in the brief |
| Claude | §1–§4 of the skill, finished before Codex's output was read | The same over the new commits, and the `:offline` tag check |
| Model, effort | `gpt-6-astra`, `max`, as the run header printed it (`codex exec` 0.178.0); 161,604 tokens | `gpt-6-astra`, `max`; 153,996 tokens |
| Sandbox | `danger-full-access` in a detached worktree at the reviewed SHA, tracked files only | the same |
| After | Worktree clean at `c665a881`, then removed; real tree untouched | Worktree clean at `06e21fe1`, then removed; real tree untouched |

Codex ran no spec in either round and opened no network or database connection. In round 2 it ran in-memory Ruby probes of Rails' initializer order and of the subscriber API.

Deploy target, read from the repo: `git remote -v` names `heroku` (`insgtapi`) and `origin`. `git log --oneline origin/master..master` prints `2fcf30ec` and `e97523d3`: two commits that ship with the merge push and are not under this review.

No migration, no Sidekiq change, no new environment variable, no serializer or strong-parameter change, no authorization change. Both reviewers agree.

## Round 1 — findings and dispositions

| # | Source | Graded | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | blocker | Mail delivery failures bypass the three mailer rescues: the rescue wraps the action, `deliver_now` sends afterwards. | **Owner's decision, 2026-12-18:** fold in where the sink leaves the app. Fixed for the reset mail (`f007ffef`) and the prepay notification (`1c5683aa`). The two calls in `Notification#send_to_email` reach only the order event log: follow-up. |
| 2 | codex | blocker | `notification.rb:230` still writes `email.inspect`, and `:213` a raw Twilio error, into the order event log. | **Owner's decision:** follow-up, all of it as one item. The log is ops-only application data. Re-graded: not a blocker for this slice. |
| 3 | codex | should-fix | A malformed JSON body's parse error quotes the bad token and is logged as a cause. | **Owner's decision:** follow-up, its own candidate. App-wide; exposes only the sender's own input. |
| 4 | codex | should-fix | The exact-key filter misses nested query-string keys in the logged path and in a Honeybadger notice URL. | Fixed, `ff2674d7`. Verified against `filtered_query_string` and `Honeybadger::Util::Sanitizer#filter_url`. |
| 5 | codex | should-fix | The `:offline` hook restores three of the four settings `disable_net_connect!` writes. | Fixed, `6feb2eb0`. |
| 6 | codex | should-fix | The hook's spec shares state across three ordered examples. | Fixed, `6feb2eb0`: one example, entered with four non-default settings, block raises. |
| 7 | codex | nit | "A class name cannot carry data" is too strong: a class can be given a temporary name at runtime. | Fixed, `d34eb4cc`: comment qualified. |
| 8 | claude + codex | nit | The invariant "nothing raised out of `request_verify` has a cause" covers `StandardError` only. | Fixed, `d34eb4cc`. |
| 9 | claude | nit | The comment in `request_verify` about what "the rescue below" catches was stale after the second rescue was added. | Fixed, `b18c702e`. |
| 10 | owner, on a dev sign-in | — | A sanitized 500 was logged with a class, a message and no trace: the raise passed backtrace strings, and Rails logs from `backtrace_locations`. | Fixed, `b18c702e`. Neither reviewer had caught it; the specs asserted `backtrace`, which was set. |
| 11 | codex | follow-up | The prepay rescue raises `NameError` (pre-existing). | Recorded. Its cause chain is sanitized by `1c5683aa`; the rescue itself belongs to the order-log follow-up. |

Checks the owner asked this round to report:

- **`env_config` restore.** In an `ensure`, restores both keys, and holds when the block raises. Both reviewers. An `after` in every file that uses the helper now asserts both values (`c665a881`, moved to shared support in `f007ffef`).
- **Fail-closed example.** `spec/lib/auth_logging_spec.rb`, "raises for a request made with any other credential, even when the rest matches a stub".
- **Unstubbed request raises.** Same file, "raises for a Twilio request no stub matches". One example, by the owner's decision.
- **Behavior measured on the base (D13).** Both request specs run against `2fcf30ec`'s production files: 17 examples, 13 failures, every one at a log assertion; no behavior assertion sits after a log assertion in either file. Evidence `d13-base-behavior.txt`.
- **HTTP status of `Auth`'s callers.** No change from the base in any case; Codex's table and Claude's agree.

## Round 2 — findings and dispositions

Scope rule for this round, set by the owner: a finding on a path the branch did not add or change is a follow-up whatever its grade.

| # | Source | Graded | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| 1 | codex | blocker | `config/initializers/mail_delivery_log_subscriber.rb` cannot boot in production. `production.rb:109` loads `ActionMailer::Base` during environment configuration, so the `on_load` block runs when the initializer registers it, before `setup_main_autoloader` (a finisher), and `MailDeliveryLogSubscriber` in `lib/` is not yet resolvable. | **Confirmed** against `railties-8.1.4.1/lib/rails/application/finisher.rb:17`. Fixed by removing the subscriber altogether (next row). The suite could not have caught it: test loads `ActionMailer::Base` lazily. |
| 2 | codex | note | Rails gates the delivery log event at DEBUG (`subscribe_log_level :deliver, :debug`), so at INFO the failed-delivery line is never written. | **Confirmed** (`active_support/log_subscriber.rb:142–144`). This removes the reason for the subscriber: it was added on the belief that the line was written at production's level, and the capture had shown it only because the test logger runs at DEBUG. Commit `a33581bd` dropped; the two commits after it rebuilt by cherry-pick. The specs now run at production's level through `at_production_log_level`, and one example fails if the line appears at INFO. |
| 3 | codex | should-fix | `attach_to` without `inherit_all` drops the DEBUG "processed outbound mail" line. | Moot: the subscriber is gone. |
| 4 | codex | should-fix | The query-key filter misses `username[]`, `account[scheduler][]`, `account[scheduler][name]` and `%75sername`. | Fixed for the first three, `3b296bdc`. A key whose letters are percent-encoded is not matched; the comment says so. No client sends one, and it would expose the sender's own value in the sender's own request. |
| 5 | codex | nit | Three specs leave `:s0a_failing` in Action Mailer's delivery-method registry. | Fixed: the class is set as the delivery method directly (`f007ffef`, `1c5683aa`). |
| 6 | codex | follow-up | Marketing mail is delivered with no rescue (`notification.rb:62`). | Recorded in S0-A v2, section M.6. |
| 7 | codex | follow-up | The raw mail in the DEBUG log. | Recorded with the DEBUG-level follow-up. |
| 8 | codex | note | With the string fallback of `backtrace_locations || backtrace`, Rails still has no trace to log. | Accepted as it stands. The fallback is reached only for an exception that never had locations, and Honeybadger still gets the strings. |

Round 2 also confirmed: `delivery.message` then `deliver_now` builds once and sends once; an action that returns without `mail` stays a no-op; there is no other caller of `Notifier.send_reset_password_email`; the four routes return what they did on the base.

**`:offline` on every added spec file's top-level group:** yes for all eight. `spec/lib/auth_logging_spec.rb` also holds one group left untagged on purpose, "the :offline hook", which enters `DiagnosticCapture.without_network` itself to read the settings before and after.

## After round 2

These changes were made in response to round 2 and no reviewer has read them:

- `a33581bd` removed from the history; `6902dd15` and `06e21fe1` rebuilt as `f007ffef` and `1c5683aa`. `lib/mail_delivery_log_subscriber.rb`, its initializer and its spec no longer exist.
- `at_production_log_level` added to `spec/support/diagnostic_capture.rb`, and used by `reset_mail_delivery_failure_spec.rb`.
- The two delivery specs set the failing delivery class directly.
- `3b296bdc`: the filter Regexp's suffix alternative, with its example.
- `a765c7f9`: rubocop over the branch's files. Long lines wrapped, `without_network` moved out from under `private`, one block argument made explicit. No behavior.

Each behavior change went through the loop: red, green, a deliberate break. Full suite at `a765c7f9`: 2382 examples, 0 failures. `rails_best_practices`: 342 warnings, against 343 on the base; none added.

rubocop, default configuration (the repo has none), on the ten added files: 25 offenses left on purpose. 15 `Metrics/BlockLength` on `describe` blocks, as in the existing specs; 6 `Naming/RescuedExceptionsVariableName`, which wants `e` where the platform's rule is not to shorten names; 2 `Metrics/MethodLength` and 2 `Metrics/AbcSize` in spec helpers. On the six modified files the count went from 220 to 222: four `error` names and one `Metrics/CyclomaticComplexity` on `send_reset_password_email`, less three offenses the change removed from `lib/auth.rb`.

Write-back files changed after the reviewed SHAs: this record, `docs/plans/s0-a-security-hotfixes.md` (version 2), `docs/plans/s0-a-2-auth-logging.md`, and `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`, all in insgt-platform. No spec was added at write-back.

## Pre-deploy checklist

- No migration to run. No environment variable to set.
- `git log --oneline <deployed>..<merge commit>` for the release record: it includes `e97523d3` and `2fcf30ec`, which are not part of this slice.
- Honeybadger: verification 500s regroup under `Auth::VerificationError`.
- Do not set `RAILS_LOG_LEVEL=debug` on a production target; nothing in this hotfix covers DEBUG.
