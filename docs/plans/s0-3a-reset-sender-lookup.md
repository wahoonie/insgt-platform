# S0.3a — the reset sender's lookup, and users with no account

**Status:** approved by the engineer at the plan gate, 2026-12-18 ("S0.3a plan gate: decisions"), for U1–U3 with the edits recorded in §13. U4 is approved in form and has its own stop: the trace of §3 runs after U3 and before any U4 code.
**Written:** 2026-12-18.
**Repo:** `apps/insgt-api`, base `master` at `a9bc3a2c` (the S0.3 merge, released; post-deploy steps 1–8 passed 2026-12-18).
**Skill:** `slice-implementation`. Slice character: bug fix inside a landed slice, in an authentication path. This plan is its own design, so it takes the plan review (§12). Gates: after plan (the engineer's instruction), at the end.
**Source:** the engineer's "S0.3: handoff accepted; sender follow-up" of 2026-12-18, which decides Q1 and sets the conditions for Q2. The two questions come from the S0.3 review record (`docs/architecture/reviews/2026-12-18-slice-s0-3-insgt-api.md`, round 1 finding 2 and round 2 finding 2) and `docs/plans/s0-3-update-password-oracle.md` §17.2 items 1 and 5.

Measurements marked *dev DB* were run read-only on the development database, a production restore. Production was not queried. Evidence files are under `/tmp/slice-s0-3a-reset-sender-lookup/evidence/`.

---

## 1. Survey

### 1.1 Prerequisites

- S0.3 is on `master` and `origin/master` as `a9bc3a2c`; `Email.user_address` exists (`app/models/email.rb:33`) and returns deleted rows (B38 of S0.3).
- `git grep` for `user_address` in `app lib`: the scope, `users_controller.rb:213` (sender) and `:259` (link). No other reader.

### 1.2 The sender, as it is (read at `a9bc3a2c`)

| # | Where | What it does |
|---|---|---|
| 1 | `users_controller.rb:210–217` | `find_reset_password_user`: `Email.user_address(address).first`, then `User.where(id: email.resource_id).first`. No status filter on the row or on the user. `.first` is the lowest id. |
| 2 | `users_controller.rb:136–142` | `reset_password`: if a user was found, `reset_password_and_send_notification`; then a random sleep; then 200 `{}`. |
| 3 | `user.rb:99–115` | `reset_password!` rotates the token and saves, **then** the mail is built and delivered. A failure after that leaves the new token in place. |
| 4 | `notifier.rb:28–29` | Returns without a mail when the user has no active primary email. The mail goes to the user's **primary** address, whatever address was submitted. |
| 5 | `notifier.rb:34` | `user.accounts.first.scheduler`. `accounts` is active accounts through active `accounts_users` rows (`user.rb:7–8`). With none, `nil.scheduler` raises; the rescue at `:42` sleeps 2 s and retries twice, then raises → 500. |
| 6 | `send_reset_password_email.html.erb`, `.text.erb:13–14` | The templates read `@user.scheduler` (`user.rb:295–302`), not `accounts.first.scheduler`. Each use is guarded by `if @user.scheduler` or a ternary, so a nil scheduler renders. The two templates sign differently: the HTML part's fallback is `'Insight Photos Team'` (`send_reset_password_email.html.erb:1`, the file is one line), and the text part always prints `InsightPhotos Team`, unspaced (`send_reset_password_email.text.erb:12`). Reported to the engineer; not changed by U3. They then call `@user.scheduler.primary_email.address` with no guard on `primary_email`. |
| 7 | `user.rb:295–302`, `:289–293` | `User#scheduler` prefers `account_where_owner`, which reads `accounts_users` and `Account.find` with no status filter. So it can return the scheduler of a deleted account when `accounts.first` is nil. |

### 1.3 Q1 — rows with the same address (*dev DB*, `survey-dev-db.txt`)

**Status values.** `users.status_type`: 1 → 4358, 2 → 371. User email rows: 1 → 4350, 2 → 341. No other value on either table; every email row has the user resource type.

**Does any flow send a reset link to a user who is not active? No; no stop.** The reset token has three writers and two entry points (`git grep` over `app lib config`):
- `PUT /users/reset_password` (anonymous). This is the lookup being fixed; today it can pick a non-active user, which is the defect, not an invitation.
- `PUT /users/:id/reset_password_url` (`users_controller.rb:127–134`), for a system admin or scheduler, returns a link without mailing it. Its user comes from `find_instance` (`application_controller.rb:186–194`), which requires `status_type` active.
- Nothing else calls `reset_password!`, `reset_password_and_send_notification` or `reset_password_and_do_not_send_notification`. User creation and account signup do not use the reset token. There is no invitation or first-password flow on it.

**Effect of the decided rule** (active email rows whose user is active, lowest id), over 4633 distinct lowercased addresses:

| Measure | Count |
|---|---|
| Addresses where a different row is chosen than today's `.first` | 12 (the 12 of S0.3 §17.2 item 1; each now reaches its active holder) |
| Addresses with no eligible row: 200 `{}`, no mail, no token written | 308 (today the token of a deleted user is rotated for these; in 0 is today's `.first` owned by an active user) |
| Addresses whose today's `.first` is an active row of a non-active user | 1 (the one non-active user holding an active email row) |
| Addresses held on active rows by more than one active user | 24 |
| Active users who stay unreachable because another active user holds their address with a lower id | **24**, one per shared address; each holds the address as an active primary and has no other address that selects them |

The 24 are unchanged by this slice: the rule picks the lowest id among the eligible, as today. Choosing between two active users who share an address is **not decided here**; it is recorded for S1 with the Q4 direction (§9).

### 1.4 Q2 — active users with no account (*dev DB*)

25 active users have an active primary email and no `accounts.first`.

| | |
|---|---|
| Membership state | 18 hold an active `accounts_users` row on a **deleted account**; 5 hold only deleted `accounts_users` rows; 2 have no `accounts_users` row at all |
| Roles on those rows (any status) | `account_owner` 20, `account_admin` 5, `account_member` 1. No system role: `system_user?` is false for all 25 |
| Created | 2015-09-03 to 2025-07-02; by year 2015: 4, 2016: 5, 2017: 3, 2018: 4, 2019: 4, 2020: 1, 2022: 3, 2025: 1 |
| Last updated | 2015-12-03 to 2025-09-27 |
| Other | all 25 have a password and a username; 1 is in `KNOWN_INSIGHT_USER_IDS`; 2 have active order assignments; 1 holds a reset token |

**Can they sign in? Yes; no stop.** Read: `sessions#create` (`sessions_controller.rb:63–100`) joins emails only, never accounts; `User.select_self` (`user_query.rb:277–291`) and `sessions/create.json.jbuilder` render the session with whatever memberships `Role::SQL[:select_all_for_account]` returns (`role.rb:20–28`). That query filters the membership and the role on status but **not the account**, so the 18 users on a deleted account sign in with that account in their session's `accounts`; the 7 others get an empty array. Left as found; it bears on Q-C. Run (`accountless-probe.txt`, a scratch request spec outside the tree, for a user with no membership and for one whose only account is deleted, with and without `API-Version: 2021-06-29`):

| Request | Result, all four runs |
|---|---|
| `POST /sessions` with the right password | 200, token present |
| `PUT /users/self/update_password` with a valid link | 200, token present (the same view) |
| `PUT /users/reset_password` for their address | **500**, no mail, token rotated |
| `PUT /users/reset_password` for an unknown address | 200 `{}` |

So the condition for the code change holds: plan `accounts.first&.scheduler`.

**Template, nil scheduler.** Renders (§1.2 row 6). For 18 of the 25, `User#scheduler` is not nil: it comes through the owner row of the deleted account (§1.2 row 7). All 18 schedulers are active and have a primary email, so the template renders for them and names that scheduler, while the `From:` falls back to the default sender. Left as found.

### 1.5 Found by the template check, not in the engineer's list

**A user whose scheduler has no active primary email gets a 500 from the sender.** `@user.scheduler.primary_email.address` in both templates (§1.2 row 6) raises on a nil `primary_email`; the mailer's own read of the scheduler (`notifier.rb:35–38`) is nil-safe, the templates are not. Run: `scheduler-probe.txt`, 500, no mail. *Dev DB*: **42** of 4346 active users with a primary address are in this state, none of them among the 25. Same defect class as Q2: 500 against 200, and no reset mail for that user. All 42 share **one** scheduler, a deleted user; none has an active scheduler without a primary email. None of the 42 is in `KNOWN_INSIGHT_USER_IDS`, so there is no internal account to check U3 with after deploy. U3 (Q-A, approved).

**The 12 active users without a primary.** 4358 active users, 4346 with an active primary email. Of the other 12, **0** hold an active non-primary row and **12** hold no active email row at all. So in the restore nobody is in the state where the sender rotates a token and then sends nothing (§1.2 rows 3 and 4); the state is possible and goes to S1 (§9).

### 1.6 Existing specs and patterns

- `spec/requests/users_reset_password_spec.rb` (S0.3): B19, B20, B37. Builds its user with an account. New sender examples go here.
- `spec/mailers/notifier_auth_logging_spec.rb:60–67`: the scheduler's address as `From:`. Stays green.
- `spec/requests/users_update_password_spec.rb:307–322`, B28 of S0.3: a deleted user completes a reset and the JWT is refused. Its comment says a later change will refuse the link itself. U4 is that change.
- `spec/models/email_user_address_spec.rb`, "returns a deleted row": must stay green (the scope is not changed).
- Helpers: `rendering_exceptions_as_production_does`, `:offline`, `Rails.configuration.x.rate_limit_store.clear`.

### 1.7 Left out of scope (the engineer's list)

Sender timing, the 500 on SMTP failure and token reuse (S1); overlapping requests on one link; the 200 on a blank password; `lib/app_jwt.rb`.

---

## 2. Decisions

| # | Decision | Alternative rejected, and why |
|---|---|---|
| D1 | The sender chooses among `Email.user_address(address).active` rows whose `resource_id` is an active user, `order(:id).first`. The filter is at the call site in `find_reset_password_user`. (The engineer's decision.) | A filter inside the scope: B38 pins that the scope returns deleted rows, and the engineer kept it. |
| D2 | One query: `.where(resource_id: User.active.select(:id))`. The user is then loaded from the chosen row as today. | Loading rows and filtering in Ruby: more queries, and timing that varies with the number of rows. |
| D3 | The explicit `order(:id)` replaces the implicit primary-key order of `.first`. Same order; stated so the rule can be read. | — |
| D4 | `notifier.rb:34` becomes `user.accounts.first&.scheduler`. With no account the mail is sent from the default sender. (The engineer's direction, sign-in confirmed.) | Using `user.scheduler` there: it reads deleted accounts (§1.2 row 7) and would change the `From:` for users who have an account they do not own. |
| D5 | The templates' reading of `@user.scheduler` through a deleted account is left as found (§1.4). | Changing `User#scheduler`: it has other callers and is not this slice's subject. |
| D6 | `update_password`'s lookup takes the same status rule, both halves (U4), the last commit. Approved (Q-B), subject to the trace of §3. | The user half only: kept as the engineer's alternative if the trace stops. |
| D7 | The templates guard the scheduler's address only (U3), its own commit. Names, phone lines and `From:` are unchanged. Approved (Q-A). | — |
| D8 | No contract spec file, as S0.3 D9. | — |

---

## 3. Units

**U1 — the sender's lookup (Q1).** `find_reset_password_user`: `Email.user_address(reset_password_params[:email]).active.where(resource_id: User.active.select(:id)).order(:id).first`. The comment above it states the rule and that two active users sharing an address is left to S1.

**U2 — no account (Q2).** `notifier.rb:34`: `user.accounts.first&.scheduler`. One line, with a comment naming the state (an active user whose accounts are all deleted or removed can still sign in).

**U3 — scheduler without an email (Q-A, approved).** Both templates: `@user.scheduler.primary_email&.address` behind the existing `if @user.scheduler`, printing the address, and in the text part its whole line with the ` |` separator, only when an address exists. Names and phone lines are unchanged. The `From:` logic is unchanged.

**U4 — the link's lookup (Q-B, approved in form; its own stop).** Before any U4 code, after U3, a read-only trace with file:line: (a) which address the mailed link carries, the submitted one or the user's primary; (b) which address the link from `PUT /users/:id/reset_password_url` carries, whether that row can be non-active or absent for an active user, and how many active users are in that state (*dev DB*). If the admin link can name a non-active row, or the action raises without one: **stop and report**; the engineer decides between the user half only and a change to that action, and neither is implemented. If it always names an active row of that user: go on with both halves.

 `find_update_password_user`: `User.active.where(reset_token: …).where(id: Email.user_address(address).active.select(:resource_id))`. A deleted user, or an address row deleted since the link was sent, gets the one refusal of S0.3: 422, same body, no write, no mail.

What U4 changes for S0.3 §1.6 item 3 ("neither route filters on `status_type`: a deleted user can be sent a link and can complete a reset"): after U1 a deleted user is no longer sent a link; after U4 a deleted user cannot complete one either, including a user deleted in the two hours after asking and the 3 deleted users of the restore who hold (expired) tokens. The item is then closed. Without U4 it stays half open: the completed reset answers 200 with a JWT that every JWT route refuses (B28). What the email half of the rule adds, read at `email.rb:99–115` and `:130–143`: only the case where the row matching the link's address is **soft-deleted** after the link was sent. Typing a new primary address overwrites the row's address, so the old link fails under either form; promoting another existing address only demotes the old row, which stays active, so the link works under either form. If the engineer wants only the user half, U4 drops `.active` on the email side; Q-B asks.

---

## 4. Spec plan

New examples go in `spec/requests/users_reset_password_spec.rb` (U1–U3) and `spec/requests/users_update_password_spec.rb` (U4). Every example that says "unchanged" seeds `reset_token` and `reset_at` with values first and compares both after. Every sender example compares status and body with the unknown-address response, clears the rate-limit store, and runs inside `rendering_exceptions_as_production_does`.

| # | Unit | Case | Expected |
|---|---|---|---|
| B1 | U1 | The address is only on a deleted row of a deleted user | 200 `{}`; no mail; that user's `reset_token` and `reset_at` unchanged |
| B2 | U1 | A deleted lower-id row on a deleted user, and an active row on an active user | 200 `{}`; one mail, to the active user; token set on the active user; the deleted user unchanged |
| B3 | U1 | The address is only on a deleted row of an **active** user (a retired address) | 200 `{}`; no mail; `reset_token` and `reset_at` unchanged |
| B4 | U1 | An active lower-id row on a **non-active** user, and an active row on an active user | 200 `{}`; one mail, to the active user; the non-active user unchanged |
| B5 | U1 | An active row on a non-active user, nothing else | 200 `{}`; no mail; `reset_token` and `reset_at` unchanged |
| B6 | U1 | Two active users hold the address on active rows; the user with the **higher** user id holds the **lower** email id | one mail, to the owner of the lower email id; only that user's reset fields change. Characterizes today's choice (D1: lowest email id); the comment names S1 |
| B7 | U1 | The submitted address differs in case from the stored one; `%` and `_` | as S0.3 B19, B20: existing examples, unchanged and green |
| B8 | U1 | `Email.user_address` still returns a deleted row | S0.3 B38, unchanged and green |
| B9 | U2 | An active user with no `accounts_users` row asks for a reset | status and body equal to the unknown-address response (200 `{}`); one mail to their address, `From:` the default sender; token set |
| B10 | U2 | An active user with an active `account_owner` row on a deleted account whose scheduler has an address (the state of 18 of the 25) | as B9, `From:` the default sender; the HTML part still names that scheduler (D5, left as found) |
| B10a | U2 | An active user whose only `accounts_users` row is deleted (the state of 5 of the 25) | as B9 |
| B11 | U2 | A user with an account whose scheduler has an address | `From:` is the scheduler's: `notifier_auth_logging_spec.rb:60`, unchanged and green |
| B12 | U3 | A user whose account's scheduler has no active primary email | status and body equal to the unknown-address response; one mail, `From:` the default sender. HTML part: the scheduler's name and phone as today, no address. Text part: `InsightPhotos Team` (as `text.erb:12` has it, unspaced) and the phone line as today; the address line, with its ` \|` separator, is absent |
| B13 | U4 | A deleted user submits a fresh, valid link | 422, body equal to S0.3 B4's; password, `reset_token`, `reset_at` and `version` unchanged; no mail |
| B14 | U4 | An active user submits a valid link whose address row has since been deleted | as B13 |
| B15 | U4 | An active user, active row, valid link | 200, signed in: S0.3 B21, unchanged and green |
| B16 | U4 | A user signs in while active (`POST /sessions`); `GET /users/self` with that token; the user is then set to deleted and the same token is sent again | 200 on sign-in, 200 on the first `GET`, 401 on the second. No hand-encoded token. Keeps the guard S0.3 B28 gave `lib/app_jwt.rb:25` once `update_password` no longer issues the token |
| B17 | U4 | The link returned by `PUT /users/:id/reset_password_url` for an active user, submitted to `update_password` | 200, signed in. If an existing example already does this end to end, it is cited as unchanged and green instead |

**Approved changes to existing specs (they need the engineer's approval with U4):** S0.3 B28 (`users_update_password_spec.rb:307–322`) asserts that a deleted user's completed reset yields a token no JWT route accepts. After U4 no token is issued, so the example splits in two, approved by the engineer in this form: B13 (the link is refused) and B16 (a token obtained by signing in while active is refused once the user is deleted). The second half is needed: no other request spec sends a deleted user's token (`git grep` over `spec/requests` and `spec/lib` for a deleted user with a token finds none). No other existing example changes.

**Red, and the deliberate break, per unit**

| Unit | Red before the change | Deliberate break after green |
|---|---|---|
| U1 | B1 (token rotated), B2 (no mail), B3 (mail sent), B4 and B5 (the non-active user's token rotated) | Drop `.active` on emails → B3 red (B1 and B2 stay green: their deleted owners are still excluded by the user filter). Drop the user filter → B4, B5 red. Drop both → B1, B2 red as well. `order(id: :desc)` → B6 red |
| U2 | B9, B10, B10a: 500 | Remove `&.` → B9, B10, B10a red |
| U3 | B12: 500 | Remove the template guard → B12 red |
| U4 | B13: 200 with a token; B14: 200. B16 is green before and after | Drop `User.active` → B13 red. Drop `.active` on emails → B14 red. Remove the status filter at `lib/app_jwt.rb:25` → B16 red; restored, and no change to that file is committed |

B6 is green before and after; its red is the break. B7, B8, B11 and B15 are existing examples that must stay green.

---

## 5. Coverage table

| Row | Requirement | Proof |
|---|---|---|
| S1 | The sender uses only active email rows whose user is active, lowest id among those | spec — `users_reset_password_spec.rb` B1–B6 |
| S2 | The filter is at the call site; `Email.user_address` keeps returning deleted rows | spec — `email_user_address_spec.rb` "returns a deleted row" (B8), and `git diff` shows `email.rb` untouched |
| S3 | The sender answers for a user with no account as for any address, and mails them | spec — B9, B10, B10a |
| S4 | The sender answers for a user whose scheduler has no address as for any address | spec — B12 |
| S5 | `update_password` refuses a non-active user or a non-active address row, and still completes an admin-issued link (subject to the trace of §3) | spec — B13, B14, B16, B17 |
| A1 | A request example pins: an active user with no account gets the same status and body from the sender as any other address | spec — B9 |
| A2 | The survey of §2's lists is reported: status values, flows to non-active users, the 24, the 25, sign-in | document — this plan §1.3, §1.4 (the engineer asked for the report before code) |
| A3 | The choice between two active users sharing an address is recorded for S1 | document — §9, and `s0-3-update-password-oracle.md` §17.5, fourth line (it names §1.6 item 2; the item itself was left as written) |
| A4 | One concern per commit | check — `git log --oneline a9bc3a2c..HEAD`, one unit per commit |
| B1–B17 | as §4 | spec — the files named there |

Counts: 5 Scope, 4 Acceptance, 18 boundary cases (B1–B17 and B10a); 27 rows. If the U4 trace stops, S5 and B13–B17 wait for the engineer's decision.

---

## 6. Commit sequence

Branch `fix/s0-3a-reset-sender-lookup` in insgt-api, cut from `master` at `a9bc3a2c`. This plan is committed first, on `docs/s0-3a-reset-sender-lookup` in insgt-platform.

1. `fix: send the reset mail only for an active address of an active user` — U1
2. `fix: send the reset mail to a user with no account` — U2
3. `fix: send the reset mail when the scheduler has no address` — U3
4. `fix: refuse a reset link for a deleted user or address` — U4, after its trace

## 7. Files

`app/controllers/users_controller.rb` (U1, U4), `app/mailers/notifier.rb` (U2), `app/views/notifier/send_reset_password_email.html.erb` and `.text.erb` (U3), `spec/requests/users_reset_password_spec.rb`, `spec/requests/users_update_password_spec.rb`. Not touched: `app/models/email.rb`, `app/models/user.rb`, `sessions_controller.rb`, `lib/app_jwt.rb`.

## 8. Checks

Baselines were taken at `0edd3b52`; `git diff 0edd3b52 a9bc3a2c` is empty (the merge added no change), so they hold at the base `a9bc3a2c`. In the loop: the two spec files, then the touched area of S0.3 (its 13 files, 197 examples). Before handoff, on the final HEAD: `bundle exec rspec` (2533 examples at the base; the handoff reconciles the new total against 2533, example by example added), `ruby -c`, `rubocop` per touched file against its base count, `rails_best_practices -e "db/migrate,vendor" .` against 341.

## 9. Release, and what goes to S1

No migration, no config var, no ordering; rollback is a revert. The engineer merges and deploys.

Post-deploy, from the Mac, expectations reasoned before the code exists:

| # | Request | Expected |
|---|---|---|
| 1 | Request a reset for your own account from insgt-app | the mail arrives; the link works |
| 2 | `PUT /users/reset_password` with `{"user":{"email":"%"}}` | 200 `{}`; no mail in SendGrid |
| 3 | A production console with `--sandbox` (nothing persists), for user id 11507, the one accountless user in `KNOWN_INSIGHT_USER_IDS`: the U1 lookup for their primary address (`Email.user_address(address).active.where(resource_id: User.active.select(:id)).order(:id).first&.resource_id`); `user.accounts.first`; and `Notifier.send_reset_password_email(user).message`, which builds the mail without delivering it and does not touch the token (only `reset_password!`, `user.rb:99–100`, rotates it) | U1 selects 11507; `accounts.first` nil; the message builds with `To:` their primary address and `From:` the default sender (`ZONE_EMAIL_SENDER`); the HTML part contains `Insight Photos Team` and the text part `InsightPhotos Team`. Before this release the build raised `RuntimeError: Notifier.send_reset_password_email error (attempts: 3)` after its retries. Not run over HTTP: the address belongs to a person outside the company, and a request would mail them and rotate their token. The route for a user with no account is covered by B9, B10 and B10a |
| 4 | `PUT /users/reset_password` for the address of deleted user id 1277 (its one email row is deleted, and no other user holds the address). The engineer reads the address and `reset_at` in the console before and after | 200 `{}`; nothing in SendGrid; `reset_at` the same before and after (`2021-08-27T15:17:15Z` in the restore). Before this release the token and `reset_at` of user 1277 are rewritten |
| 5 | Reopen a used link | the refusal text, as S0.3 step 5. **A regression check of S0.3 only.** It does not exercise U4's status rule; U4 is proven by B13, B14, B16 and B17 and by nothing after deploy |

There is no post-deploy step for U3: none of the 42 is an internal account (§1.5).

No shift memo: no value a person reads moves.

**For S1, recorded with the Q4 direction:** when two active users hold one address (24 addresses, 24 unreachable users in the restore), which of them a reset reaches. Today and after this slice: the lower email id. Options S1 has to weigh: mail every holder; refuse to let an address be shared (`Email.taken_by_a_living_owner?` exists for signup); merge the users.

**Also for S1, with token reuse:** an active user who holds an active non-primary row and no active primary. The sender rotates their token (`user.rb:100`) and the mailer then returns without a mail (`notifier.rb:28–29`), so a link they hold is invalidated and nothing replaces it. 0 users in the restore are in this state (§1.5). No code and no example here.

**A question for S1 (the engineer, 2026-12-19):** does `Email`'s living-owner validation cover every path that writes an address? If it does, the 24 shared addresses are a closed legacy set.

**Recorded for later by the engineer at the handoff (2026-12-19); nothing is built now.** Signature copy, one change after this release when scheduled: the trailing ` |` after the phone in the HTML part when the scheduler has no address, and `InsightPhotos Team` in the text part. Data, the engineer's decisions: the accounts whose scheduler is the one deleted user (the 42); the 12 active users with no email row and the dead admin link for them; the 25 with no account and the 18 of them on a deleted account.

## 10. Questions for the engineer

- **Q-A (new, §1.5). Answered 2026-12-18: yes, U3 as its own commit, the address guard only.** 42 active users get a 500 from the sender because their scheduler has no active primary email, and the template has no guard. Add U3 to this slice, as its own commit? Recommended: yes; it is the same defect as Q2 by another path, and one guard in two templates.
- **Q-B (the engineer's, §3 U4). Answered 2026-12-18: yes, both halves, as U4, the last commit, behind the trace of §3; the B28 split approved in B16's form.** Apply the status rule to `update_password`'s lookup, as its own commit? Recommended: yes, with both halves (user and email row); it closes S0.3 §1.6 item 3 and replaces B28. The alternative is the user half only; the two differ only for a link whose address row was soft-deleted after it was sent (§3 U4).
- **Q-C. Answered 2026-12-18: not in this slice. No change to memberships, accounts or `Role::SQL`.** The 25 and the 18: 18 active users sit on a deleted account through an active membership row. Attaching or deactivating them is the engineer's decision and is not planned here.

## 11. Risks and unverified

- The 12 addresses of §1.3 start reaching their active holder. That is the intent; it also means 12 people can now be sent reset mail by anyone who knows their address, as every other user can.
- Counts are from the restore, not production.
- The templates were read for `@user.scheduler` only; other nil paths in them (for example `ENV` values) were not traced.

## 11a. The U4 trace (2026-12-19, after U3, before any U4 code)

Read at `6e81ee4e`, and run where it says so. **No stop: both halves were built.**

- **The mailed link carries the user's active primary address, not the submitted one.** Both templates print `@user.password_reset_url(@source_app_id)`; `user.rb:96` ends it `?token=#{reset_param_token}`; `user.rb:149–151` is `primary_email&.address`, and `primary_email` is active-scoped (`user.rb:273–275`). The mailer returns before building anything when there is no active primary (`notifier.rb:28–29`), so a mailed link always names an active row of that user.
- **The admin link carries the same value.** `PUT /users/:id/reset_password_url` (`users_controller.rb:127–134`) loads an active user only (`find_instance`, `application_controller.rb:186–194`; a deleted user is 204, run) and returns `reset_password_and_do_not_send_notification` (`user.rb:82–85`), which is `reset_password!` and the same `password_reset_url`.
- **Can that row be non-active? No.** `primary_email` never returns one.
- **Can it be absent? Yes, without raising.** For an active user with no active primary the action answers 200 with a link ending `?token=` (run, `u4-admin-link-probe.txt`). That link never worked after S0.3: `update_password` refuses a blank address before its query. U4 does not change it. *Dev DB*: 12 active users are in this state, the 12 of §1.5, and none of them holds any email row. The admin action still rotates their token and hands back a dead link; left as found and listed for the engineer.
- *Dev DB*: for all 4346 active users with a primary, their own primary address selects an active row of theirs (0 exceptions), so no active user's link is refused by U4.

## 12. Plan review

**Run.** Codex `gpt-6-astra`, reasoning effort `max` (session header: `model: gpt-6-astra`, `reasoning effort: max`, `sandbox: danger-full-access`), worktree mode (the `codex sandbox true` probe fails in this container), detached worktree at base `a9bc3a2cd630910ead0d15967e988b79b9afc0be`. 2026-12-18 19:56–20:02 UTC, 187,481 tokens, session `01a28ab9-f9f0-7a02-aa49-1fec986e5c3d`. Snapshot `/tmp/codex-plan-review-s0-3a/plan.md`, sha256 `e75f912f…e81f` before and after. Read-only verification: worktree clean and at the base, then removed; insgt-api HEAD and status unchanged. One round; no fix changes the commit sequence. No blockers; no challenge to a logged decision.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | major | fixed | B6 expected the lower **user** id; D1 chooses the lower **email** id. B6 now builds the two orders opposed and expects the owner of the lower email id. |
| P2 | major | fixed | Verified at `email.rb:99–115`, `:130–143`. The stated cost of U4's email half was wrong; §3 U4 and Q-B now say it differs only for a soft-deleted address row. |
| P3 | minor | fixed | Verified at `role.rb:20–28`: the session's account query does not filter on the account's status. §1.4 corrected; left as found, noted for Q-C. |
| P4 | minor | fixed | The email-filter break turns only B3 red; the break table says so and adds the both-filters break for B1, B2. |
| P5 | major | fixed | B10a added (only deleted membership rows); B10 now specifies the owner row, the deleted account's scheduler, and the HTML signature D5 leaves. |
| P6 | major | fixed | Every "unchanged" seeds and compares `reset_at` as well as `reset_token` (B1, B3, B5, B13, B14). |
| P7 | minor | fixed | B12 and U3 state the HTML and text parts separately, and that the text part's whole address line goes, separator included. |

The edits made at the plan gate (§13, 2026-12-18 and 2026-12-19) did not take a second round, by the engineer's decision.

The reviewer also noted that the two session specs do not test a deleted user's JWT; the plan had already replaced that assumption with B16 after the snapshot was taken.

## 13. Change log

- 2026-12-18 — first draft, from the survey at insgt-api `a9bc3a2c`.
- 2026-12-18 — after the snapshot: B16 added (the deleted-user JWT guard of S0.3 B28 kept as its own example).
- 2026-12-18 — plan review, one round (§12): P1–P7 fixed; B10a added; counts 5 + 4 + 17 = 26.
- 2026-12-18 — plan gate: approved for U1–U3; Q-A yes (U3), Q-B yes with both halves behind its own trace and stop (U4), Q-C out of the slice.
- 2026-12-19 — gate edits: the 12 active users without a primary measured (0 with an active non-primary row, 12 with no active row) and the state added to §9's S1 list; the 42 measured (one deleted scheduler, none internal); the two signature texts quoted with file:line and the unspaced text form reported; baselines shown to hold at `a9bc3a2c`.
- 2026-12-19 — gate edits: B16 no longer hand-encodes its token; B17 added; §9 gains the deleted-user step (user 1277), step 3 names user 11507 and what to expect, and the reopened-link step is labelled a regression check. Counts 5 + 4 + 18 = 27.
- 2026-12-19 — implementation, U1: the fixture writes the address with `update_columns`, because `Email` refuses an address a living user already holds; the shared-address rows of B6 predate that validation in production.
- 2026-12-19 — implementation, U2: `rubocop` on `app/mailers/notifier.rb` goes from 16 offenses to 17. The `&.` the engineer decided adds a branch to a method already over the limits (`Metrics/PerceivedComplexity` 9/8, new). Accepted; the alternative was a restructure of the mailer action, which is not this slice.
- 2026-12-19 — implementation, U3: guard on the address only, as decided. In the HTML part the phone is followed by ` |` and then the address, so with no address a trailing ` |` stays after the phone. Left; reported.
- 2026-12-19 — U4 trace (§11a): no stop; both halves built. B17 seen red by making `reset_param_token` return nil (restored).
- 2026-12-19 — adversarial review, one round at `f57e82be`: no findings from Codex or from Claude's pass; no change followed, so a second round had nothing to read. Record: `docs/architecture/reviews/2026-12-19-slice-s0-3a-insgt-api.md`.
- 2026-12-19 — write-back: codebase notes section; `s0-3-update-password-oracle.md` §17.5; review record. Full suite 2546 examples: the base's 2533, plus 14 added (B1–B6, B9, B10, B10a, B12, B13, B14, B16, B17), less the 1 replaced (S0.3 B28).
- 2026-12-19 — handoff accepted at insgt-api `f57e82be`. A3's row corrected: the S1 line was written in the S0.3 plan's §17.5, not under §1.6 item 2. The engineer's S1 question and later items recorded in §9.
- 2026-12-19 — §9 step 3 replaced by a console check that sends no mail and writes nothing. User 11507's address belongs to a person outside the company, which the plan had not checked, and the HTTP step would have sent them an unrequested reset mail. The engineer ran the console check after the release: it passed.
