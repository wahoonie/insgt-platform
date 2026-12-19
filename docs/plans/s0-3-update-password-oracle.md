# S0.3 / SEC-03 — `update_password` email oracle — slice plan

**Date:** 2026-12-18. **Status:** approved at the plan gate on 2026-12-18 for U1–U4, with the decisions recorded in §12; reviewed once (§14). Verification gate for U1–U4 approved 2026-12-18. U5 (§16, deleting `PUT /sessions/reset_password`) approved 2026-12-18; reviewed once (§16.8).
**Repo:** `insgt-api` (single repo; no client change). **Branch:** `fix/s0-3-update-password-oracle`, to be cut from `master` at `f1ff654e`.
**Platform branch:** `docs/s0-3-update-password-oracle` in insgt-platform, for this plan and the write-back.
**Contract:** `docs/architecture/reviews/2026-12-17-security-architecture-proposal-review.md`, finding SEC-03 (lines 174–191) and the S0.3 row of §H (line 497). Cited below as "the review". `docs/plans/s0-a-security-hotfixes.md` excludes SEC-03 by name (line 719), so no design document stands behind this slice: this plan is the design.
**Skill:** `slice-implementation`. Also load `insgt-api`, `git-commit-messages`, `predeploy-review-rails`. There is no slice prompt; Scope and Acceptance lines are taken from the review's correction list and its S0.3 row and numbered in §5.

**Classification.** Foundation row: the password-reset endpoint issues a JWT to an unauthenticated caller and is called by three client repos, and the plan is its own design, so the plan review applies whatever the row. Gates: all (nothing selected). The survey gate was merged into this plan by the request that asked for both.

**Where this file lives.** `insgt-platform/docs/plans/`, as every earlier insgt-api slice plan (`s0-a-2-auth-logging.md`, gate decision 3 there).

**Model spend.** None. No model call is added or changed.

Paths are relative to `apps/insgt-api` unless prefixed. `gems:` is the bundle's gem directory (`bundle exec gem contents actionpack`). Every "current behavior" statement was read at insgt-api `f1ff654e` (`master`, clean, equal to `origin/master`). Counts marked *dev DB* were measured on 2026-12-18 with `bin/rails runner` against the development database, which is a production restore.

---

## 1. Survey

### 1.1 Prerequisites

- None in code. S0-A.1 and S0-A.2 are merged (`git log --oneline --first-parent -2` → `f1ff654e Merge branch 'fix/s0-a-1-master-password-guard'`, `f22cdfc2 Merge branch 'fix/s0-a-2-auth-logging'`). S0-A.2 rewrote `User#reset_password_and_send_notification` (`app/models/user.rb:99–115`); this slice calls it from one place fewer and does not edit it.
- `Rails.configuration.x.rate_limit_store` exists in all three environments: `config/environments/production.rb:68` (Redis), `test.rb:30` (a real `MemoryStore`), `development.rb:35` (`NullStore`, so limits are off in development).
- `ApplicationController#render_too_many_requests` exists (`app/controllers/application_controller.rb:331–334`).
- No contract spec exists for the S0 hotfixes (`ls spec/architecture` → `account_classification_spec.rb crmls_recore_spec.rb rails_upgrade_spec.rb`). The request specs of §4 are the pins.

### 1.2 The endpoint, as it is

`PUT /users/:id/update_password` (`config/routes.rb:342`, a member route). The apps call it with `id` = `self`.

| # | Location | What is there |
|---|---|---|
| 1 | `app/controllers/users_controller.rb:8` | `authenticate_with_jwt` is skipped for `reset_password` and `update_password`. |
| 2 | `:4–6` | The only `rate_limit` in the controller covers `reset_password` (10 per 10 minutes per IP, scope `password-reset`, shared with `SessionsController`). `update_password` has none. |
| 3 | `:146–157` | `update_password`: on a found user, `@user.update(user_update_password_params, @user)`, `clear_password_reset!` (which bumps `version`, `app/models/user.rb:131–137`), then renders `sessions/create` with a fresh JWT. |
| 4 | `:228–232` | The lookup: `Email.where(Email.arel_table[:address].lower.matches(options[:token].downcase)).where(resource_type: …user…).first`. `matches` is `ILIKE` with the input as the pattern, so `%` and `_` are wildcards. No status filter; `.first` orders by primary key (`gems:activerecord-8.1.4.1/lib/active_record/relation/finder_methods.rb`, `ordered_relation`), so the lowest matching email id wins, whoever holds the token. The review's `[V]` SQL was reproduced: `… WHERE LOWER("emails"."address") ILIKE 'a%_' AND "emails"."resource_type" = 1`. |
| 5 | `:233–236` | No email row → 422 `{"errors":"Could not find your account"}`. |
| 6 | `:238–244` | Email row found, no user with that id and `reset_token` → 422 `Your reset has expired to protect your account. A new link has been emailed to you.`, then `reset_password_and_send_notification`: a new token (the old link dies) and a mail through SendGrid. |
| 7 | `:245–247` | Token matches and `reset_at > 2.hours.ago` → success. |
| 8 | `:248–252` | Token matches, older than two hours → the message and the send of row 6. |
| 9 | `:253–256` | `id` other than `self` → 422 `Could not find your account`. |
| 10 | `:228`, `:230` | `options[:token]` absent → `nil.downcase` → `NoMethodError` → 500. Read, not run (§13). |
| 11 | `:238`, `:245` | `reset_token` absent → `User.where(reset_token: nil, id: …)` finds any user with no reset pending, then `user.reset_at > 2.hours.ago` is `nil > Time` → `NoMethodError` → 500. This is the review's `[I]`. It is a 500 and not a takeover only while no row has `reset_token IS NULL` with a recent `reset_at`; *dev DB*: `reset_at_without_token=0`. Nothing but `clear_password_reset!` setting both together keeps that so. |

The oracle is rows 5 against 6. The mail and the invalidated link are rows 6 and 8.

**A second defect the review did not list.** `find_reset_password_user` (`:201–209`), behind `PUT /users/reset_password`, uses the same `ILIKE` expression. `{"user":{"email":"a%"}}` rotates the token of, and mails, the user of the lowest matching email id. The response is uniform there and the route is limited, so it is not an oracle, but it is a way to mail and invalidate users whose address the caller does not know. Scope item S5 (§2, D7).

### 1.3 Data the rules meet (*dev DB*)

| Measure | Value | Why it matters |
|---|---|---|
| User email rows / active | 4691 / 4350 | — |
| Addresses containing `_` | 33 | Each is a pattern today: `first_last@…` also matches `firstXlast@…`. `Email.taken_by_a_living_owner?` was already moved off `matches` for this reason (`app/models/email.rb:17–31`). |
| Addresses containing `%` or `\` | 0 / 0 | Exact match loses nothing. |
| Addresses with an upper-case letter | 962 | The comparison must stay case-insensitive on both sides. |
| Addresses with a non-ASCII character (all / active) | 0 / 0 | Ruby's `downcase` and Postgres's `LOWER` (database ctype `en_US.utf8`) can differ only on such letters. Rows where the two fold differently today: 0. D1 folds both sides in SQL so the rule does not rest on this count. |
| Addresses with surrounding whitespace | 0 | No trimming rule is needed on the stored side. |
| Lower-cased addresses held by more than one user (all rows / active rows) | 57 / 24 | Today the lowest email id is chosen before the token is looked at; when that row is the other user's, a correct link is refused and the *other* user is mailed a reset. D1 checks address and token together. |
| Users with a `reset_token` / issued within 2 hours / without `reset_at` | 13 / 0 / 0 | No live link is in flight in the restore. |
| Deleted users holding a token | 3 | See §1.6. |

### 1.4 Callers and collisions

- **Callers.** Three Angular apps, same shape: `insgt-app/src/app/users/store/user.service.ts:38–42`, `insgt-ops/src/app/users/store/user.service.ts:110–114`, `insgt-photographers/src/app/users/store/user.service.ts:30–34`. Each reset page posts `id: 'self'`, `token` (the address, from the link's `?token=` query parameter), `resetToken` (the route parameter) and `password` (`insgt-app/src/app/sessions/reset-password/reset-password.page.ts:73–83`, `:86–90`, `:97–109`; the ops and photographers pages are the same). insgt-disclosure-gallery, insgt-galleries, insgt-virtual-tour and `lib/insgt-ui` have no match for `update_password|reset_token`.
- **The link** is built by `User#password_reset_url` (`app/models/user.rb:87–97`) from `reset_token` and `reset_param_token`, the active primary address as stored (`:149–151`), so its case is whatever the row holds.
- **Nothing matches on the two messages.** `git grep -n -E "Your reset has expired|Could not find your account"` is empty in all six app repos. Each reset page renders the API's `errors` in an error notice (`reset-password.page.html:7–10` in each app), and `errors` already arrives as a string on this route (`render_errors` with a Hash, `application_controller.rb:336–340`).
- **429.** `render_too_many_requests` sends `{errors: <string>}`, the shape the pages already show. insgt-ops documents it (`insgt-ops/src/app/core/toast/toast-message.helper.ts:27`).
- **No reset page links to "request a new link"** (`git grep -n -E "routerLink|href" -- src/app/sessions/reset-password/reset-password.page.html` is empty in the three apps). The refusal message therefore has to say what to do (D3).
- **Where a reset is requested (read 2026-12-18).** In all three apps the control is on the *email* sign-in page, `/sessions/sign-in-email`, and its visible text is `Forgot password?`: `insgt-app/src/app/sessions/sign-in-email/sign-in-email.page.html:49–50`, `insgt-ops/…/sign-in-email.page.html:46–47`, `insgt-photographers/…/sign-in-email.page.html:48–49`. The same page shows a second control, `Forgot your password?`, only inside the error notice after a failed sign-in (`:16–17`, `:13–14`, `:15–16`). The page `/sessions/sign-in` (phone) has no reset control in any app; it links to the email page as `Sign in with email?` (`insgt-app/…/sign-in/sign-in.page.html:56–57`, `insgt-ops/…:61–64`, `insgt-photographers/…:60–61`). The labels agree across the apps; the approved text names both steps (D3).
- **Name collisions.** `git grep -n -E "with_address|for_address|address_matching|matching_address" -- app lib` finds only `Property.matching_address`. `Email` has no scope taking an address (`git grep -n "scope :" -- app/models/email.rb app/models/concerns/email_query.rb` → none; `resource_owned.rb:34–35` has `with_living_owner`, `orphaned`). The new scope is `Email.user_address` (D1). `UPDATE_PASSWORD_LIMIT` and the rate-limit name `update-password` are unused (`git grep -n -E "UPDATE_PASSWORD|update-password" -- app config lib spec` → empty; to be re-run at the branch cut).

### 1.5 Existing specs that touch it, and patterns to copy

- `spec/requests/reset_mail_delivery_failure_spec.rb:146–157` (S0-A.2, B42): "PUT /users/self/update_password with an expired link answers as before and logs the sanitized failure". It pins that the expired-link branch sends mail. After this slice that branch sends nothing, so **this example is replaced** (§4, approved change of behavior). Its neighbour at `:136–144` (`PUT /users/reset_password`) stays.
- `spec/requests/password_rate_limit_spec.rb`: the pattern for limits — `rate_limit_store.clear` in `before`, `REMOTE_ADDR` through `env:`, the limit read from the constant, a second IP still served. The new limit's examples go in this file.
- `spec/requests/reset_mail_delivery_failure_spec.rb:38–45`: the pattern for a user with an address — `create(:user)`, `create(:email, resource_id:, address:)`, an `AccountsUser` row so `sessions/create` renders.
- `rate_limit` semantics were read in the installed gem, not recalled: `gems:actionpack-8.1.x/lib/action_controller/metal/rate_limiting.rb` — the cache key is `["rate-limit", scope || controller_path, name, by].compact.join(":")`; two limits on one controller need distinct `name:`; the limit is a `before_action`, so it runs after `ApplicationController`'s `deep_underscore_params` (`application_controller.rb:5`) and before the action. **The window is fixed from the first request, not sliding:** `rate_limiting` calls `store.increment(key, 1, expires_in: within)`; `RedisCacheStore#change_counter` sends `INCRBY` with `EXPIRE … NX` (or sets the expiry only when `ttl < 0`), so only the first increment sets it (`gems:activesupport-8.1.4.1/lib/active_support/cache/redis_cache_store.rb:456–474`); the test `MemoryStore` keeps the entry's `expires_at` on later increments (`memory_store.rb:251–257`). Refused requests still count and do not extend the window.

### 1.6 Found and left out of scope

1. `PUT /sessions/reset_password` (`sessions_controller.rb:132–140`, lookup `:223–231`). Read at `f1ff654e`; the 500 was run in S0-A.2 (`/tmp/slice-s0-a-2-auth-logging/evidence/u7d-sessions-route-probe.txt`, on `2fcf30ec`-equivalent code) and not re-run here. Not touched by this slice; question Q5.
   - A `before_action` (`:39–41`, `require_session_params` `:248–258`) answers 400 `Missing required parameter` unless `session[password]` and `session[username]` are present, whatever the address.
   - With them, a **non-matching** address sleeps 0.5–5 s (`:138`) and answers 200 `{}`.
   - A **matching** address — `Email.find_by(address:, status_type: active)` (`:225–226`), exact and case-sensitive, any resource type, no `matches` — raises `NoMethodError` at `:230` (`email.user_id`; `emails` has `resource_id`, and `Email` defines no `user_id`) → 500, before the sleep. No token is set and no mail is sent.
   - So it is an address oracle: 500 against 200. It confirms a whole address; it cannot enumerate by prefix.
   - It is under the `password-reset` limit (`:29–30`), 10 per 10 minutes per IP, shared with the users route.
   - No client calls it. Every `requestPasswordReset` in the three Angular apps sets the URL to `users` (`insgt-app/src/app/sessions/store/session.service.ts:40–45`, `insgt-ops/…/session.service.ts:62–67`, `insgt-photographers/…/session.service.ts:52–57`, and each `users/store/user.service.ts`); insgt-disclosure-gallery, insgt-galleries and insgt-virtual-tour have no match for `reset_password`.
2. `reset_password` rotates the token on every call, so anyone who knows an address can still invalidate that user's link 10 times per 10 minutes per IP. This slice removes the unthrottled and wildcard ways to do it. **Direction for S1 (Q4, answered 2026-12-18; nothing is built here):**
   - The sender reuses an unexpired token and keeps its original `reset_at`.
   - No per-address limit without reuse. A per-address mail cap is allowed only on top of reuse, with a window no longer than the token's lifetime.
   - S1 also evaluates replacing the stored `reset_token` with Rails' signed reset token (`has_secure_password`'s `password_reset_token`, built on `generates_token_for`).
   - **Sender timing, handed to S1 with the above.** `reset_password_and_send_notification` delivers inside the request: `deliver_now` (`app/models/user.rb:107`) over SMTP to `smtp.sendgrid.net:587` (`config/environments/production.rb:107–115`); nothing is enqueued (`git grep -n deliver_later -- app config lib` → empty). So on `PUT /users/reset_password` a known address costs the SMTP exchange and an unknown one does not, although the body is uniform. The random 0.5–5 s sleep (`users_controller.rb:130`) widens the spread and does not remove the difference of the means. Read, not timed.
3. Neither route filters on `status_type`: a deleted user can be sent a link and can complete a reset. Three deleted users hold (expired) tokens. Traced 2026-12-18, read at `f1ff654e`:
   - `sessions#create` does not sign a deleted user in: its query requires `users.status_type = active` (`sessions_controller.rb:78`), for the user's own password and for the master password alike. `User.find_for_auth` (phone sign-in) has the same condition (`app/models/user.rb:52`).
   - `authenticate_with_jwt` does not accept the JWT that `update_password` issues for one: `AppJwt.find_user_with_unsafe_payload` looks the user up with `status_type: StatusType.active` (`lib/app_jwt.rb:25`) and returns nil → 401.
   - What remains: for a deleted user with a live link, `update_password` changes the password, bumps `version`, and renders `sessions/create`, whose body carries that user's name, username, email and account ids beside a token nothing accepts. Reaching it needs the user's own token. No status filter is added here (the engineer's limit for this pass); a follow-up.
4. `SELECT … WHERE reset_token = $1` is not a constant-time comparison. The token is 16 random bytes (`user.rb:140`) and the route is limited after this slice; not changed.
5. `params.require(:user)` with `user` absent or a string answers 400 or 500 as today; neither depends on an account existing.
6. The S2 subscriber on `rate_limit.action_controller` does not exist yet. The limit of D4 is keyed by IP only, so nothing address-shaped reaches its payload.
7. **Ruby-side case folding elsewhere, found and left.** `Email.taken_by_a_living_owner?` compares `LOWER(emails.address)` with `address.to_s.downcase` (`app/models/email.rb:31`), and `sessions#create` does the same for the username and address (`sessions_controller.rb:82–84`, `:89–90`). Neither is edited by this slice. No stored address differs between the two folds today (§1.3).
8. **No log line marks a reset mail sent from `update_password`.** `User#reset_password_and_send_notification` and `Notifier#send_reset_password_email` log nothing on success. Action Mailer's `Delivered mail <id> (<ms>)` is written through a subscription gated at DEBUG (`gems:actionmailer-8.1.4.1/lib/action_mailer/log_subscriber.rb:8–20`) and production runs at INFO (`config/environments/production.rb:61`), so it is absent. What production does write is lograge's request line (`config/initializers/lograge.rb`), `method=PUT path=/users/self/update_password format=json controller=UsersController action=update_password status=422 … time=…`. Status 422 there covers four branches — no such address (no mail), wrong token (mail), expired token (mail), rejected password (no mail) — so a count of those lines is an upper bound on mails sent from this route, not the number. A failed delivery alone is distinguishable: the Honeybadger notice `User#reset_password_and_send_notification delivery failed: <class>` under `UsersController#update_password`. Format read from lograge's default formatter, not from a production line.
9. **A "request a new link" link on the three reset pages** (insgt-app, insgt-ops, insgt-photographers). Client work, outside this slice; recorded as a follow-up by the gate answer to Q3.
10. **A candidate for S1's contract spec, not a decision** (gate answer on P8, 2026-12-18): every action that skips `authenticate_with_jwt` carries a rate limit or sits on a named list.

11. **Writers of `reset_token` and `reset_at` (read 2026-12-18, `git grep -n -E "reset_token|reset_at" -- app lib`).** Two, both in `app/models/user.rb`, each setting the two columns together and saving once: `reset_password!` (`:139–144`, both set; called from `:83` and `:100`) and `clear_password_reset!` (`:131–137`, both nil; called from `sessions_controller.rb:100`, `users_controller.rb:158`, `role.rb:182`). No `update_columns`, `update_all` or raw SQL touches either (`git grep -n -i -E "UPDATE users|users SET" -- app lib` → empty), and `user_params` does not permit them (`users_controller.rb:281–284`). So no path in `app` or `lib` leaves `reset_token` NULL or empty while `reset_at` is set; the restore holds 0 such rows and 0 of the reverse. The takeover that B11a pins needed such a row and had no way to make one.
12. **`lib/app_jwt.rb`, found and left for a slice of its own (probed 2026-12-18; no change here).** The review's B.2 (line 70) and SEC-14 (lines 336–339, 527) cover the missing `exp`; the rest is not in it.
   - **The algorithm sits in the `verify` position.** `JWT.decode(token, user.jwt_secret, 'HS256')` (`lib/app_jwt.rb:27`): the signature is `decode(jwt, key = nil, verify = true, options = {})` (`gems:jwt-2.10.3/lib/jwt.rb:49`), so `'HS256'` is only a truthy flag. The allowed algorithm is the gem's default, `['HS256']` (`gems:jwt-2.10.3/lib/jwt/configuration/decode_configuration.rb`), and no initializer changes `JWT.configuration` (`git grep -n -E "JWT\.configur" -- config app lib` → empty). The intended call is `JWT.decode(token, user.jwt_secret, true, { algorithm: 'HS256' })`. Safe today only because of that default.
   - **Run** (`bin/rails runner`, read-only, one active user, at `cd6bb8f1`; `evidence/app-jwt-probe.txt`): a correct HS256 token returns the user; a wrong secret, `alg: none` (empty signature, two segments, and `None`), HS384 and HS512 with the user's own secret all return nil. **No bypass.**
   - **Inputs that raise instead of returning nil** (a 500 for an unauthenticated caller): a payload that is a JSON array → `TypeError: no implicit conversion of String into Integer` at `:8` (`unsafe_payload.first['sub']`); a `sub` that is a JSON object → `TypeError: can't cast Hash` in the `where(api_key: …)` of `:25`. A `sub` that is an array or a number, a payload that is a JSON string, and a header that is not JSON return nil.
   - **The two existing TODOs** (`:22–23`): `iss` is not checked, and there is no time-based expiry.

---

## 2. Decisions this plan pins

**D1 — one exact lookup, address and token together.** A scope on `Email`:

`scope :user_address, ->(address) { where(resource_type: ResourceType.user_resource_id).where('LOWER(emails.address) = LOWER(?)', address.to_s) }`

Both sides are folded by Postgres and there is no Ruby `downcase`: with `=`, Ruby and Postgres would have to agree on every letter, and `ILIKE` used to hide any difference (gate decision, 2026-12-18).

The scope returns `none` for an address that is blank or holds a NUL byte: PostgreSQL text parameters refuse NUL and `pg` raises `ArgumentError: string contains null byte` (`gems:pg-1.6.3/ext/pg_connection.c`; plan review P5), which would be a 500 on both routes. The reset lookup is a single query: the user whose `reset_token` equals the submitted one **and** whose id is among `Email.user_address(token).select(:resource_id)`. The expiry test stays `reset_at > 2.hours.ago`, nil-safe. No status filter is added on either table (unchanged from today; §1.6 item 3).
*Rejected:* `sanitize_sql_like` with `matches` — still a pattern operator, and the repo already chose `=` for the same question (`email.rb:17–31`). *Rejected:* keeping "find the email, then the user" — it keeps the defect of §1.3 (one email row is chosen before the token is checked) and makes "no such address" and "wrong token" take different paths.

**D2 — unusable inputs are refusals, not queries.** `token` or `reset_token` blank after `to_s`, or holding a NUL byte → the refusal of D3 without touching the database. This closes rows 10 and 11 of §1.2: a 500 becomes a 422, and `reset_token: nil` can never match a user with no reset pending.

**D3 — one refusal.** Every failure before the password is validated answers 422 with one body, sends no mail and writes nothing: `id` not `self`, blank or NUL-holding input, no such address, wrong token, expired token.

Text, approved by the engineer on 2026-12-18 (A7):

`This reset link no longer works. To get a new one, go to the sign-in page, choose Sign in with email, then Forgot password.`

The two controls read `Sign in with email?` and `Forgot password?` in the apps (§1.4). The sentence drops both question marks on purpose. B4 asserts this string as a literal, and every other refusal is compared with B4's body.

The expired token is left in place, not cleared: a refusal that writes is a side effect an anonymous caller can trigger.
*Visible change:* a user who opens an expired link is no longer mailed a new one automatically. They request one, through `reset_password`, which is the only sender and is limited. This is the review's correction ("Let `reset_password`, which is throttled, be the only sender").
*Rejected:* re-sending when the token is correct but older than two hours. It is gated by the token, so it is not an address oracle, but it keeps a second sender.
*Unchanged:* a valid link with a password the model rejects still answers 422 with the model's messages and keeps the token (`:148`, `:155`). That response is reachable only with a valid token, so it tells nothing about addresses.

**D4 — a per-IP limit.** `UsersController::UPDATE_PASSWORD_LIMIT = 10` within `SessionsController::RATE_LIMIT_WINDOW` (10 minutes), `only: :update_password`, `name: 'update-password'`, the shared store, `with: :render_too_many_requests`. Its count is its own: not the `password-reset` scope, so requesting links and using one do not eat each other's allowance. Ten matches the sender's number and its reasoning (a brokerage office behind one address, `sessions_controller.rb:4–16`); a person retyping a rejected password stays well under it. Declared beside the existing `rate_limit` at `:4–6`, above the `before_action`s, so refused requests count.

**D5 — no limit keyed by the address on this route (departs from the review; confirmed by the engineer, 2026-12-18).** The review's correction asks for "a second keyed by the address". Once D3 holds, a wrong guess sends nothing and changes nothing, so the only thing left for an address-keyed limit to stop is guessing a 128-bit token. What it would add is the review's own §11.7 scenario: anyone who knows an address could spend the address's allowance every window from any IP and keep its owner from completing a reset. **Not built.**

**D6 — responses by case.** Read at `f1ff654e` for "today"; "after" is reasoned from D1–D4 before any code exists.

| Request | Today | After |
|---|---|---|
| Unknown address | 422 `Could not find your account` | 422 refusal |
| Known address, wrong token | 422 `…A new link has been emailed…`; token rotated; mail sent | 422 refusal; token and `reset_at` unchanged; no mail |
| Known address, token older than 2 h | the same | 422 refusal; unchanged; no mail |
| `token` = `%` or `a%`, any `reset_token` | as "known address" for whichever row matched | 422 refusal; nothing changed for any user |
| `token` = `a%`, the *correct* `reset_token` of a matching user | 200, password changed | 422 refusal |
| Address, correct token, within 2 h, any letter case | 200 `sessions/create` | 200 `sessions/create` (unchanged) |
| `reset_token` absent | 500 | 422 refusal |
| `token` absent | 500 | 422 refusal |
| `token` or `reset_token` holding `\u0000` | 500 (read, §13) | 422 refusal |
| Right token at exactly 2 h, or after it was used once | refused, with a new mail | 422 refusal |
| `id` not `self` | 422 `Could not find your account` | 422 refusal |
| Valid link, invalid password | 422 model messages | unchanged |
| 11th request in 10 min from one IP | served | 429 `Too many attempts. Try again in a few minutes.` |

**D7 — `reset_password` uses the same scope (added to the review's scope; confirmed by the engineer, 2026-12-18).** `find_reset_password_user` (`:201–209`) becomes `Email.user_address(reset_password_params[:email]).first`, then the user as today. Same route, same response, same limit; a wildcard now matches nothing. `.first` (lowest email id) among duplicate addresses stays as it is: choosing between two users who share an address is a rule this slice does not own.

**D8 — contract impact: none that a client must follow.** U1–U4 change no route, permitted parameter, serializer or enum. U5 removes one route, `PUT /sessions/reset_password`, which no client calls (§1.6 item 1). Two message strings are replaced by one and a 429 becomes possible; no client matches on the strings and each page shows `errors` as given (§1.4). No deploy ordering.

**D9 — no `spec/architecture` file; the pins live in the slice's own specs (confirmed by the engineer, 2026-12-18).** No design document with a contract spec stands behind the S0 hotfixes and S0-A.1/.2 added none. The scope's rules (exact, case-insensitive, user rows only, no status filter) are pinned in `email_user_address_spec.rb` (B1–B3, B26), and the limit's numbers are pinned as literals, 10 and 600 seconds, in `password_rate_limit_spec.rb` (B27), not read back from the constants. The plan review asked for a contract spec file (P8); declined, and the engineer agreed. A candidate invariant for S1's contract spec is in §1.6 item 10.

---

## 3. Approach, per unit

Each unit runs the skill's loop: red, green, deliberate break, lint, touched-area suite, commit.

**U1 — `Email.user_address`.** The scope of D1 in `app/models/email.rb`, with the reason for `=` stated once by pointing at `taken_by_a_living_owner?`. Spec: `spec/models/email_user_address_spec.rb`.

**U2 — `update_password` lookup and refusal.** `find_update_password_user` (`users_controller.rb:225–257`) is rewritten to D1–D3: read the two permitted scalars, refuse on a non-`self` id or on a blank or NUL-holding input (D2), run the one query, test the expiry, set `@user` or refuse. One private `render_reset_link_refused` holds the text. `update_password` itself (`:146–157`) is not edited. The two `reset_password_and_send_notification` calls go. The replaced example in `reset_mail_delivery_failure_spec.rb` changes in the same commit, since the suite must be green at every commit. Spec: `spec/requests/users_update_password_spec.rb`.

**U3 — the limit.** D4. Spec: four examples added to `spec/requests/password_rate_limit_spec.rb` (B16, B16a, B16b, B27).

**U4 — `reset_password` onto the scope.** D7. Spec: examples in `spec/requests/users_reset_password_spec.rb` (new).

Runtime: one query where there were two; both scan `emails` (no index on `address`, `db/schema.rb:253–264`; 4691 user rows). No migration.

---

## 4. Spec plan

New: `spec/models/email_user_address_spec.rb`, `spec/requests/users_update_password_spec.rb`, `spec/requests/users_reset_password_spec.rb`. Extended: `spec/requests/password_rate_limit_spec.rb`. Changed: `spec/requests/reset_mail_delivery_failure_spec.rb`.

All request examples clear `rate_limit_store` first and assert that `Notifier.send_reset_password_email` is never called (so nothing is built, delivered or enqueued), that `ActionMailer::Base.deliveries` is empty, and on the reloaded user's `reset_token` and `reset_at`; "refusal" means status 422 and a body equal, byte for byte, to the body of B4, and B4 asserts the approved text of D3 as a literal.

### The approved change to an existing spec

`reset_mail_delivery_failure_spec.rb:146–157` is replaced by: "PUT /users/self/update_password with an expired link does not reach delivery" — the failing adapter stays installed, the response is the refusal, the log holds no failure line, the token is unchanged. The `describe` text at `:134` ("the two routes that send the reset mail") is reworded to name one sender. No other existing example changes; any other changed, skipped or deleted spec is a regression.

### Boundary cases

| # | Case | Expectation |
|---|---|---|
| B1 | Scope: stored `Mixed.Case@Example.com`, asked in lower and in upper case | found both ways |
| B2 | Scope: stored `first_last@example.com` and `firstXlast@example.com`, asked for the first | only the first |
| B3 | Scope: asked for `%`, `a%`, `_____@example.com`, `nil`, `''` | empty; no error |
| B4 | Unknown address, any token | 422; body `{"errors":"<the D3 text, written out in the spec>"}` (the reference body) |
| B5 | Known address, wrong token | refusal equal to B4; no delivery; `reset_token`, `reset_at` unchanged |
| B6 | Known address, right token, `reset_at` = 2 h + 1 s ago (time frozen) | refusal equal to B4; no delivery; unchanged |
| B7 | The same at 1 h 59 min 59 s | 200 |
| B8 | `token` = `%`, and `token` = the first letter + `%`, with the **correct** `reset_token` | refusal; password digest unchanged |
| B9 | Stored `firstXlast@example.com`; submitted `first_last@example.com` with that user's correct token (the submitted `_` is the pattern) | refusal; password unchanged |
| B9a | Stored `first_last@example.com`, submitted as stored, right token | 200 |
| B10 | Stored `Mixed.Case@…`, submitted lower-case, right token, fresh | 200; body has `token` and `user`; password changed; `reset_token` and `reset_at` nil; `version` + 1 |
| B11 | `reset_token` absent, and JSON `null`, for a user with no reset pending | refusal (red today: 500) |
| B11a | The same for a user whose `reset_token` is nil and whose `reset_at` is one minute old (set with `update_columns`) — the latent takeover of §1.2 row 11 | refusal; no `token` in the body; password and `version` unchanged |
| B12 | `token` absent | refusal (red today: 500) |
| B13 | `PUT /users/<a real id>/update_password` with otherwise valid input | refusal; password unchanged |
| B14 | Two users share an address (inserted with `update_columns`, as production holds 24 such pairs); the token belongs to the row created second, then to the first | 200 for the token's owner both ways; the other user unchanged and not mailed |
| B15 | Valid link, `password_confirmation` differs | 422 with the model's messages; token kept (unchanged behavior, pinned) |
| B16 | Limit: `UPDATE_PASSWORD_LIMIT` refusals from one IP, then one more; a second IP; and `RESET_PASSWORD_LIMIT` calls to `/users/reset_password` first do not use it up | 422 ×10, then 429 with the `render_too_many_requests` body; second IP 422; independent of `password-reset` |
| B16a | The over-limit request carries a valid link | 429; password unchanged; token kept; no mail |
| B16b | Time moves to 10 minutes and 1 second after the **first** request of the window | served again (422) |
| B21 | `token` holding `\u0000`; `reset_token` holding `\u0000` | refusal equal to B4 (red today: 500) |
| B22 | Right token, `reset_at` nil (set with `update_columns`) | refusal |
| B23 | Right token, `reset_at` exactly 2 h ago (time frozen) | refusal |
| B24 | A link used once successfully, submitted again | refusal; the new password still stands |
| B26 | Scope: an account-owned email row with the same address and a `resource_id` equal to a user's id | not returned; and B4-style refusal over HTTP when only the account row holds the address |
| B27 | `UPDATE_PASSWORD_LIMIT` and `RATE_LIMIT_WINDOW` | equal the literals `10` and `600` seconds |
| B28 | A deleted user (`status_type` 2, set with `update_columns`) submits a fresh, valid link; the `token` of the response body is then sent as `Authorization: Bearer …` to a JWT-protected route (`GET /users/self`) | 401 on the second request. The status of the `update_password` response is **not** pinned: the status-filter follow-up will change it (§1.6 item 3). Turns the read of T1 into a run. |

B17, B18 and B25 were never cases. B17–B18 were held for the address-keyed limit and released with it. B25 is a numbering slip made when the plan-review cases were added (they went in as B11a and B21–B24, then B26–B27); nothing was dropped or merged. The numbers stay unused.
| B19 | `PUT /users/reset_password` with `%`, with `a%`, with `first_last@…` while only `firstXlast@…` is stored, and with an address holding `\u0000` | 200 `{}`; mailer not called; no token set on any user |
| B20 | The same with the stored address in another letter case | 200 `{}`; one delivery; token set |

### Red, and the deliberate break, per unit

| Unit | Red (before the change) | Deliberate break (after green) |
|---|---|---|
| U1 | `NoMethodError: undefined method 'user_address'` | `=` → `ILIKE`: B2 and B3 red. Then drop `LOWER` from the column side: B1 red on the stored mixed-case address. Then drop `LOWER(?)` from the parameter side: B1 red on the upper-case request. Then drop the `resource_type` condition: B26 red. |
| U2 | B5/B6 red on the delivery count and the changed token; B8 red on 200; B11/B12 red on 500; B13 red on the body | Restore the `matches` lookup: B8, B9 red. Restore a send in the refusal: B5 red (and every other refusal for a known address). Remove the blank guard: B11a red, on its stored-side example (a stored empty-string token; added 2026-12-18, because `to_s` alone already keeps a missing token from becoming `reset_token: nil`, so the first form of this break stayed green). Remove `to_s` and the guard together: B11a red on the nil-token example as well. Remove the nil-safe expiry: B22 red. `>` → `>=`: B23 red. `2.hours` → `3.hours`: B6 red. Remove the NUL guard: B21 red. B28: remove the `status_type` condition at `lib/app_jwt.rb:25`, see it red, restore it; no change to `lib/app_jwt.rb` is committed. **If B28 is red on unchanged code, stop and report.** |
| U3 | B16 red: the 11th answers 422 | `only: :update_password` → `only: :reset_password`: B16 red. Then `scope: 'password-reset'` with `name:` removed, which is the sender's key (`rate-limit:password-reset:<ip>`; a changed scope alone keeps the name and stays distinct): the independence assertion red. Then `UPDATE_PASSWORD_LIMIT = 11`: B27 red. |
| U4 | B19 red: a delivery and a token | Restore `matches`: B19 red. |

Each red and each break is pasted from an evidence file, with its exit status.

---

## 5. Coverage table

Scope lines are the review's SEC-03 correction bullets and its S0.3 row; Acceptance lines are that row's "Tests" cell plus the two things any hotfix owes. Numbered here because no prompt exists.

| Row | Requirement | Proof |
|---|---|---|
| S1 | `update_password` matches the address exactly, case-insensitively | spec — `users_update_password_spec.rb` B8–B10, B9a; `email_user_address_spec.rb` B1–B3, B26 |
| S2 | One response for every refusal | spec — `users_update_password_spec.rb` B4–B6, B11–B13, B11a, B21–B24 (body equality with B4) |
| S3 | A refusal sends no mail and rotates no token | spec — the same file, B5, B6, B8; `reset_mail_delivery_failure_spec.rb`, the replaced example |
| S4 | `update_password` is rate-limited per IP | spec — `password_rate_limit_spec.rb` B16, B16a, B16b, B27 |
| S5 | `reset_password` matches exactly (D7) | spec — `users_reset_password_spec.rb` B19, B20 |
| A1 | Wildcard input matches nothing | spec — B3, B8, B19 |
| A2 | No mail is sent on a mismatch | spec — B5, B6 |
| A3 | 429 after N | spec — B16 |
| A4 | A real link still resets the password and signs the user in | spec — B7, B10, B14 |
| A5 | No existing behavior moved except the one named example | check — full `bundle exec rspec`, exit 0, on the final HEAD; `git diff --name-status <base>..HEAD -- spec` lists three added files and two modified ones, all named in §4 (rule: the skill's before-handoff checks and final proof) |
| A6 | Production answers as D6 after deploy | check — §9, post-deploy verification |
| A7 | The wording of the refusal text | engineer — approved 2026-12-18 (D3); this plan marks the line as the engineer's, there being no prompt. B4 then pins the approved string. That a refusal sends nothing is S3, a spec, not this row. |
| B1–B16b, B19–B24, B26–B28 | as §4 | spec — the file named for each in S1–S5 |

Counts: 5 Scope items, 7 Acceptance lines, 29 boundary cases — B1–B16 (16), B9a, B11a, B16a, B16b (4), B19–B24 (6), B26–B28 (3); 41 rows when the B rows are listed singly. (Before B28 the cases numbered 28, not the 29 this line said; the total of 41 was wrong by the same one.)

---

## 6. Commit sequence

insgt-platform, `docs/s0-3-update-password-oracle`:

0. `docs: plan the S0.3 update_password fix` — this file, after the gate.

insgt-api, `fix/s0-3-update-password-oracle`, each with its spec:

1. `feat: add Email.user_address for exact address lookup` (U1)
2. `fix: refuse update_password uniformly and send no mail` (U2, with the replaced example)
3. `fix: rate-limit update_password per IP` (U3)
4. `fix: match reset_password addresses exactly` (U4)

Then the write-back commits in insgt-platform (§10). No commit carries a `Co-Authored-By` trailer. Messages follow `git-commit-messages`.

---

## 7. Files

Production: `app/models/email.rb`, `app/controllers/users_controller.rb`. Specs: the five of §4. Nothing else in insgt-api; no client repo.

---

## 8. Checks

- In the loop: `ruby -c` on each touched file, `git diff --check`, `rubocop` on the touched files, and the touched area: the five spec files of §4 plus `spec/requests/sessions_create_spec.rb`, `sessions_authentication_compatibility_spec.rb`, `sessions_logging_spec.rb`, `users_create_spec.rb`, `spec/models/user_primary_email_spec.rb`, `spec/mailers/notifier_auth_logging_spec.rb`.
- Before the handoff, on the final HEAD: full `bundle exec rspec`; `rubocop` over the whole repo, as `README.md:73` runs it. The repo has no `.rubocop.yml`, so the base is not clean (7488 offenses at `f1ff654e`) and every spec file in it carries `Metrics/BlockLength`. The rule, changed 2026-12-18 once the first spec was written: the offense count of each touched production file is no higher than at the base, and the new spec files add nothing but `Metrics/BlockLength` and `Metrics/AbcSize`, which the existing request specs carry too; `ruby -c` on the two production files; `rails_best_practices -e "db/migrate,vendor" .` with the base's warning count (counted at the branch cut). The repo has no `.rubocop.yml`, no brakeman and no bundler-audit (`grep -n -E "rubocop|brakeman|bundler-audit" Gemfile` → `rubocop` only).
- Known flakes: `account_classification_rake_spec.rb:156` and `calculator_spec.rb:965` fail when a second ticks; rerun, do not fix here.
- Ruby runs through `mise exec --` in a subshell (`( cd apps/insgt-api && mise exec -- bundle exec rspec … )`).

---

## 9. Release and post-deploy verification

Single repo, no migration, no config var, no ordering. Rolling window: old and new code answer the same routes with the same parameters; a request served by an old dyno behaves as today. Rollback is a revert of the merge.

The engineer merges and deploys; the session never does. After deploy, from the Mac, against production. Expectations are reasoned from D6, before the code exists.

| # | Request | Expected |
|---|---|---|
| 1 | `PUT /users/self/update_password`, `{"user":{"token":"%","reset_token":"x","password":"…","password_confirmation":"…"}}` | 422; body `{"errors":"This reset link no longer works. To get a new one, go to the sign-in page, choose Sign in with email, then Forgot password."}`; no reset mail arrives anywhere |
| 2 | The same with `token` = an address that does not exist | 422; body identical to 1 |
| 3 | The same with `token` = the engineer's own address and a wrong `reset_token` | 422; body identical to 1; **no mail arrives**; a link requested beforehand still works |
| 4 | A real reset of the engineer's own account from insgt-app: request a link, open it, set a password | signed in; the old password no longer works |
| 5 | Reopen the link of 4 | `This reset link no longer works. To get a new one, go to the sign-in page, choose Sign in with email, then Forgot password.` in the page's error notice; no mail |
| 6 | Request 1 repeated until refused | The counter is per IP for the route, so the `update_password` requests of steps 1–5 count toward it (the link request of step 4 does not; it is the sender's counter). Expected: 429, `Too many attempts. Try again in a few minutes.`, on the 11th `update_password` request from that IP within 10 minutes of the first. The window is fixed from that first request, so the IP is served again 10 minutes after step 1. Do this last. |
| 7 | `PUT /users/reset_password`, `{"user":{"email":"%"}}` | 200 `{}`; no mail to anyone (watch SendGrid activity) |

No shift memo: no stored or computed value a person reads moves.

---

## 10. Write-back

1. **This plan** is the design: decisions the implementation makes beyond D1–D9 are added here with a dated change-log line.
2. **Codebase notes.** A section "S0.3 — update_password" appended to `docs/architecture/s0-a-security-hotfixes-codebase-notes.md` (the file that already maps `user.rb:99–115` and the reset specs), and its row for `reset_mail_delivery_failure_spec.rb` (line 47) corrected to one route.
3. **Earlier plan.** One dated line under `s0-a-2-auth-logging.md` rows B42 and S10 saying S0.3 replaced the `update_password` example.
4. **Review record.** `docs/architecture/reviews/<date>-slice-s0-3-insgt-api.md`. It states that the review's address-keyed limit on `update_password` (SEC-03 correction; §G D6) was not built, with D5's reason: after D3 a wrong guess sends and changes nothing, and the limit would let anyone who knows an address keep its owner from completing a reset.

---

## 11. Risks

- **A link in flight at deploy.** Links carry the stored address and the token; D1 accepts every link the old code accepted, except through a wildcard. None is pending in the restore (§1.3).
- **A user with two reset pages open or an old mail** now reads the refusal text and must request a link by hand. Support may hear about it; the approved text carries the instruction (D3).
- **Shared office IP.** Ten submissions per 10 minutes per address. A whole office resetting at once could meet it; the sender has had the same number since November without a report.
- **Redis outage.** `increment` returns nil and requests pass (`sessions_controller.rb:10–12`). The limit fails open, by the existing decision; D3 does not depend on it.
- **The source of the contract is untracked.** `docs/architecture/reviews/2026-12-17-security-architecture-proposal-review.md` shows as `??` in insgt-platform. It is the engineer's file; this slice cites it by line and does not commit it. If it is edited before the slice ends, the citations move.
- **Disagreement with an earlier slice.** S0-A.2's B42 and S10 said the routes' status and body are unchanged on a delivery failure. For `update_password` the branch no longer exists; §4 and §10 item 3 record it.

---

## 12. Questions for the engineer

**Answered 2026-12-18 (pinned; not reopened):**

- **Q1.** D5 stands. The address-keyed limit (U4b) is not built; the review record says so (§10 item 4). This closes plan-review P1.
- **Q2.** D7 and U4 stay in this slice.
- **Q3.** D3 stands: one refusal, no mail, no write. The text takes the form in D3; its final wording is the engineer's (A7). Re-sending on a correct but expired token is rejected (D3). A "request a new link" link on the reset pages is a follow-up (§1.6 item 9).
- **Q4.** Direction for S1, recorded in §1.6 item 2. Nothing is built here.
- **D1.** Both sides are folded in SQL.

- **Q5** (2026-12-18). Option (a), in this slice, as U5: delete `PUT /sessions/reset_password` and its action, as the last commit after U4. The U5 addition to this plan is written and approved separately; no U5 code before that.
- **Q6** (2026-12-18). The text names both steps; the final string is in D3 and is approved (A7).
- **P8** (2026-12-18). D9 stands: no `spec/architecture` file in this slice. The S1 candidate is §1.6 item 10.
- **T1** (2026-12-18). Accepted as traced; no status filter in this slice. B28 turns the read into a run.

**Open:** none for U1–U4.

---

## 13. Unverified

- The NUL-byte 500 of D6 comes from the plan review's reading of `pg` and a connection-free probe, not from a request here; U2's red run of B21 measures it.
- Rows 10 and 11 of §1.2 (the two 500s) were read, not run. U2's red run measures them; if either is not a 500 today, that is reported at the stop, not adjusted.
- "Today" in D6 for the wildcard rows was reasoned from the SQL printed by `bin/rails runner`, not exercised over HTTP. U2's red run exercises B8.
- What Heroku runs was not checked. `master` equals `origin/master` at `f1ff654e`; whether that is deployed is the engineer's to confirm before the release.
- The traces of 2026-12-18 (§1.6 items 1, 2, 3, 7, 8) were read from source, not run, except the sessions-route 500, which S0-A.2 ran. The parameter wrapping that lets a JSON body satisfy `session[password]` (`config/initializers/wrap_parameters.rb:8`) was not exercised.
- The lograge line format in §1.6 item 8 was not checked against a production log line.
- The rate-limit collision grep is re-run at the branch cut.
- B28 needs a `token` in the `update_password` response for a deleted user. That the response carries one was read (`users_controller.rb:146–152`), not run; if it does not, that is reported at the stop.

---

## 14. Plan review

**Run.** Codex `gpt-6-astra`, reasoning effort `max` (session header: `model: gpt-6-astra`, `reasoning effort: max`, `sandbox: danger-full-access`), worktree mode (the `codex sandbox true` probe failed), detached worktree at base `f1ff654e0d3f25c301cb18ee3d9b6406f09526dd`. 2026-12-18 17:47–17:54 UTC, 198,358 tokens, session `01a28a44-314e-74d3-8197-1ced1a531fbd`. Snapshot `/tmp/codex-plan-review-s0-3/plan.md`, sha256 `2f1fe01a…6a68` before and after. Read-only verification: worktree clean and at the base; insgt-api HEAD and status unchanged. One round; no fix changed the commit sequence.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | major | closed by the engineer, 2026-12-18 | The address-keyed limit is required by SEC-03 line 190 and §G D6. The engineer confirmed D5: not built, and the review record states it (§10 item 4). |
| P2 | minor | fixed | Whole-repo `rubocop` added to the before-handoff checks (§8), against the base's offense count. |
| P3 | minor | fixed | Verified: `.first` orders by primary key. §1.2 row 4, §1.3, D1 and D7 reworded; the defect is choosing the email before checking the token. |
| P4 | minor | fixed | Verified against the cache key in `rate_limiting.rb`. U3's break now removes the name as well as sharing the scope. |
| P5 | blocker | fixed | NUL bytes: the scope returns `none` and D2 refuses before the query; B21 and a B19 case added. Today's 500 is listed under §13 until the red run shows it. |
| P6 | major | fixed | B11a (nil token, recent `reset_at`), B22 (nil `reset_at`), B23 (exactly 2 h), B24 (reuse) added; the blank-guard break now targets B11a. |
| P7 | major | fixed | Verified: the submitted value is the pattern. B9 reversed, B9a added, and the underscore case added to B19. |
| P8 | major | fixed in part | Added: B26 (account-owned row with a colliding id), B27 (the literals 10 and 600 s), B16b (the window ends), and A7 narrowed to the wording. Declined: a new `spec/architecture` file — no design document with a contract spec exists for the S0 hotfixes (D9). The engineer may overrule at the gate. |
| P9 | major | fixed | Refusals assert the mailer is never called, as well as an empty `deliveries`. The app has no `deliver_later` (`git grep -n deliver_later -- app config` → empty), so nothing else can enqueue mail. |

Checks 4–7 of the brief returned no findings. Not remeasured by the reviewer: the *dev DB* counts of §1.3.

---

## 15. Change log

- 2026-12-18 — first draft, from the survey at insgt-api `f1ff654e`.
- 2026-12-18 — plan review, one round (§14): P2–P7 and P9 fixed, P8 fixed in part, P1 carried as Q1. Boundary cases 19 → 29.
- 2026-12-18 — gate answers: Q1 answered, D5 stands; U4b and the B17–B18 reservation removed; §10 item 4 states the departure.
- 2026-12-18 — gate answers: Q2 answered, D7 and U4 stay; S5 no longer pending.
- 2026-12-18 — gate answers: Q3 answered; D3's text takes the new form with `<label>` unresolved (Q6); re-send on an expired correct token recorded as rejected; reset-page link recorded as a follow-up (§1.6 item 9).
- 2026-12-18 — gate answers: Q4 answered; S1 direction recorded in §1.6 item 2.
- 2026-12-18 — D1: both sides folded in SQL, no Ruby `downcase`; U1's deliberate break updated.
- 2026-12-18 — T1: deleted users traced (§1.6 item 3); no sign-in and no accepted JWT.
- 2026-12-18 — T2: `PUT /sessions/reset_password` traced (§1.6 item 1); Q5 added.
- 2026-12-18 — T3: sender delivers inside the request; timing note added to §1.6 item 2.
- 2026-12-18 — T4: non-ASCII count added to §1.3; Ruby-side folding elsewhere listed (§1.6 item 7).
- 2026-12-18 — T5: fixed window recorded in §1.5; §9 step 6 and B16b reworded.
- 2026-12-18 — logging: no line identifies a reset mail from `update_password` (§1.6 item 8).
- 2026-12-18 — §5 counts rechecked: no row added or removed; 5 + 7 + 29 = 41.
- 2026-12-18 — plan gate: approved for U1–U4. Q6 answered: the refusal text is pinned in D3 and approved (A7); B4 asserts it as a literal; §9 steps 1 and 5 carry it.
- 2026-12-18 — plan gate: P8 closed, D9 stands; S1 contract-spec candidate recorded (§1.6 item 10).
- 2026-12-18 — plan gate: Q5 answered, option (a) as U5; D8 reworded for the removed route. The U5 addition follows in its own change.
- 2026-12-18 — plan gate: T1 accepted; B28 added with its deliberate break and its stop.
- 2026-12-18 — counts corrected: §4 held 28 cases, not 29 (B25 was a numbering slip, never a case); with B28 it holds 29, and §5 has 41 rows.
- 2026-12-18 — §3: U2 names NUL-holding input; U3 names four examples.
- 2026-12-18 — U5 addition written as §16. Not approved; no U5 code before the engineer approves it.

---

## 16. U5 — delete `PUT /sessions/reset_password` (addition; approved 2026-12-18)

**Status:** written 2026-12-18 on the engineer's decision of Q5, option (a), and approved by the engineer the same day, with the two comment rewordings of 16.2 (those sentences only), the two spec changes of 16.3, and B29–B35. Plan review: §16.8.

Read at insgt-api `f1ff654e`. Lines in `sessions_controller.rb` are that revision's; U1–U4 do not edit the file, so they hold at U5.

### 16.1 References, whole workspace

`git grep -n -I reset_password` in every repo under `apps/`, `lib/` and `functions/` (insgt-site-sls among them), with the model, mailer, `reset_password_url` and `update_password` names filtered out:

| Repo | References to the sessions route or action |
|---|---|
| insgt-api | `config/routes.rb:321`; `app/controllers/sessions_controller.rb` (16.2); `app/controllers/users_controller.rb:2–3` (a comment); two spec files (16.3) |
| insgt-app, insgt-ops, insgt-photographers | none. Each has two `'reset_password'` strings (`sessions/store/session.service.ts`, `users/store/user.service.ts`); all six set the URL to `users` first (§1.6 item 1). |
| insgt-disclosure-gallery, insgt-galleries, insgt-virtual-tour, `lib/insgt-ui` | 0 matches |
| `functions/insgt-import`, `insgt-order-archiver`, `insgt-photographer-uploader`, `insgt-raw-archiver`, `insgt-resource-downloader`, `insgt-site-sls` | 0 matches |

Nothing but the controller, the route, specs and docs references it. Docs that name it: this plan, `s0-a-security-hotfixes.md`, `s0-a-1-master-password-guard.md`, `s0-a-2-auth-logging.md`, the S0-A codebase notes, and `reviews/2026-12-18-slice-s0-a-1-insgt-api.md`. They are history and are not rewritten; 16.7 adds dated lines.

### 16.2 What goes and what stays

| Location | What it is | U5 |
|---|---|---|
| `config/routes.rb:321` | `put 'reset_password'` in the `sessions` collection | **goes** |
| `sessions_controller.rb:29–30` | `rate_limit … only: :reset_password, scope: 'password-reset'` | **goes** (a limit on an action that no longer exists). Confirmed 2026-12-18 that it covers `reset_password` alone; the limit on `create` is the separate declaration at `:27–28` (`name: 'create'`), which U5 does not touch, nor its examples. |
| `:39–41` | `before_action only: %i[reset_password] { require_session_params :password, :username }` | **goes** |
| `:128–140` | the action and the three comment lines above it | **goes** |
| `:223–231` | private `find_reset_password_user` (called only at `:133`) | **goes** |
| `:233–235` | private `reset_password_params` (called only at `:225`) | **goes** |
| `:248–258`, `:260–262` | `require_session_params`, `render_missing_param` | **stay**: `verify` and `check_verify` use them (`:32–37`) |
| `:17–21` | `VERIFY_LIMIT` … `RESET_PASSWORD_LIMIT`, `RATE_LIMIT_WINDOW` | **stay**, unmoved: `UsersController` (`users_controller.rb:4`) and the specs read them |
| `:14–16` | the comment's sentence "reset_password shares one count with UsersController's, the copy the apps call, so the two routes cannot be used to double the allowance" | the comment block stays where it is. **This one sentence becomes untrue.** Proposed: reword it to say the number is read by `UsersController#reset_password`, the only sender. Nothing else in the block changes. The engineer's to approve with this section. |
| `users_controller.rb:2–3` | "The count is shared with SessionsController#reset_password, which owns the numbers and the reasoning." | reworded the same way: `SessionsController` owns the numbers; there is no second route. |
| `users_controller.rb:4–6` | the users limit, `scope: 'password-reset'` | **stays as it is**, scope included, so the Redis key (`rate-limit:password-reset:<ip>`) does not change at deploy |
| `sessions#create` and every other action | — | not touched |

### 16.3 Existing specs that reference the route (proposals until approved)

| File and line | What it is | Becomes |
|---|---|---|
| `spec/requests/password_rate_limit_spec.rb:43–51` | example "counts both reset_password routes together": fills the users limit, then expects 429 from `PUT /sessions/reset_password` | **deleted.** There is one route. What it guarded, that a second path cannot double the allowance, is pinned from the other side by B31. |
| `spec/requests/reset_mail_delivery_failure_spec.rb:127–129` | a comment: "PUT /sessions/reset_password is not here because it never reaches the mail: …" | the comment is removed; no example changes. (The `describe` text two lines below is already reworded by U2, §4.) |

No other spec names the route (`git grep -n "sessions/reset_password" -- spec` → the two files above).

### 16.4 After U5, by case

Reasoned before the code exists. The 404 body is Rails' exceptions app, the renderer S0-A.2 measured for a 500 (`{"status":500,"error":"Internal Server Error"}`, `reset_mail_delivery_failure_spec.rb:20`). **For a request that asks for JSON** (`Accept: application/json`) and with exceptions rendered as production renders them, a 404 is expected to be `{"status":404,"error":"Not Found"}`. Two conditions, from plan review R2-P1: the removed route took `format: 'json'` from the `resources` defaults, so without an `Accept` header the exceptions app answers in whatever format the request negotiates; and under the test defaults (`config/environments/test.rb:33`, detailed exceptions on) the body also carries `exception` and `traces`, while today's `NoMethodError` is raised to the example and not rendered. The specs therefore run inside `rendering_exceptions_as_production_does` with `as: :json`, and end with `expect_exception_rendering_restored` (`spec/support/diagnostic_capture.rb:60–79`). The body never depends on the address in any format, because no application code runs. The first green run measures the body; if it differs, that is reported, not adjusted silently.

| Request to `PUT /sessions/reset_password` | Today | After U5 |
|---|---|---|
| Matching address, with `session[password]` and `session[username]` | 500 | 404, the body above |
| Non-matching address, the same | 200 `{}` after a sleep | 404, the same body |
| Without the two session parameters | 400 `Missing required parameter` | 404, the same body |
| The 11th in ten minutes | 429 | 404, the same body |

No controller runs, so nothing is counted, slept on, looked up, set or sent.

### 16.5 Boundary cases, coverage, commit, files

New file `spec/requests/sessions_reset_password_removed_spec.rb`.

| # | Case | Expectation |
|---|---|---|
| B29 | `PUT /sessions/reset_password` with both session parameters and the address of a user who holds a live link (`reset_token` and a fresh `reset_at`) | 404; body as 16.4; `reset_token` and `reset_at` unchanged; mailer not called |
| B30 | The same with an address nobody has | status and body equal to B29's, byte for byte |
| B31 | `RESET_PASSWORD_LIMIT` requests to the removed path from one IP, then `PUT /users/reset_password` from that IP | the users route answers 200: the removed path uses none of the sender's allowance |
| B33 | In `password_rate_limit_spec.rb`: the store is seeded with the literal key `rate-limit:password-reset:203.0.113.10` at `10`, unexpired; then `PUT /users/reset_password` from that IP | 429. The sender's counter keeps the key old dynos write during the deploy overlap (16.2). |
| B34 | `PUT /sessions/reset_password` without the two session parameters | status and body equal to B29's |
| B35 | The 11th request to the removed path from one IP within ten minutes | status and body equal to B29's |
| B32 | The route set and the controller | `Rails.application.routes.recognize_path('/sessions/reset_password', method: :put)` raises `ActionController::RoutingError`; `SessionsController.action_methods` does not include `reset_password`; `POST /sessions`, `/sessions/verify` and `/sessions/check_verify` are still recognized |

Red before the change: B29 is 500 and B30 is 200 (the oracle, measured for the first time over HTTP here); B32 fails on both assertions. Deliberate breaks after green: restore the route line alone → B32 red on the route (and B29 still 404, through `ActionNotFound`, which is why B32 exists); restore the action, its helpers and the route → B29 and B30 red, B34 red (400) and B35 red (429). B33: change the users limit's `scope:` to another string → red; remove it → red (the key then takes the controller path). All request examples here use `as: :json` inside `rendering_exceptions_as_production_does`.

Coverage rows added to §5:

| Row | Requirement | Proof |
|---|---|---|
| S6 | `PUT /sessions/reset_password` and its action are removed; a matching and a non-matching address get the same status and body from that path | spec — `sessions_reset_password_removed_spec.rb` B29, B30, B32, B34, B35 |
| A8 | Nothing else that the sessions controller serves moved | spec — B32's recognized routes; `sessions_create_spec.rb`, `sessions_verify_spec.rb`, `sessions_authentication_compatibility_spec.rb`, `sessions_logging_spec.rb` unchanged and green in the touched-area run |
| B29–B32, B34, B35 | as above | spec — the new file |
| B33 | as above | spec — `password_rate_limit_spec.rb` |

Counts with U5: 6 Scope items, 8 Acceptance lines, 36 boundary cases (the 29 of §5 and B29–B35); 50 rows.

Commit, last on the branch, after U4:

5. `fix: remove the unused sessions reset_password route` (U5) — body: a matching address answered 500 and any other 200, and no client calls it.

Files added to §7: `config/routes.rb`, `app/controllers/sessions_controller.rb`; `users_controller.rb` is already there. Specs: one new, two changed as 16.3.

Touched-area suite for U5: the new file, `password_rate_limit_spec.rb`, `reset_mail_delivery_failure_spec.rb`, and the four `sessions_*` request specs.

### 16.6 Release

- **Deploy.** No ordering: no client calls the route. While old and new dynos overlap, the path answers as today on one and 404 on the other.
- **Before the release, to see whether anything still calls it.** Production's lograge line for the route carries `method=PUT path=/sessions/reset_password controller=SessionsController action=reset_password status=<200|400|429|500>`. Search the log drain for `action=reset_password controller=SessionsController` (or `path=/sessions/reset_password`) over the retention window. Zero lines means no caller in that window. The Heroku router line (`path="/sessions/reset_password"`) shows the same requests with the client's address in `fwd=`. Field names are lograge's defaults, not read from a production line (§13).
- **After the release.** lograge writes nothing for the path, since no controller runs. A call shows as the router line with `status=404` and as Rails' `ActionController::RoutingError (No route matches [PUT] "/sessions/reset_password")`.
- **§9, step 8 (added).** `PUT /sessions/reset_password` with `{"password":"x","username":"x","user":{"email":"<the engineer's own address>"}}` and the headers `Content-Type: application/json` and `Accept: application/json`, then with an address nobody has → 404 both times, body `{"status":404,"error":"Not Found"}` both times; no mail arrives; a link requested beforehand still works.
- **Rollback.** Revert the commit; the route returns with its oracle.

### 16.7 Write-back, added to §10

- `s0-a-2-auth-logging.md` §1.2 row 16, one dated line beneath it: "<date of the U5 commit>: `PUT /sessions/reset_password` was removed by S0.3 U5 (`docs/plans/s0-3-update-password-oracle.md` §16). The `NoMethodError` this row describes no longer exists; the path answers 404."
- The S0-A codebase notes get the U5 rows with the rest of this slice's section (§10 item 2).
- The review record (§10 item 4) names the route's removal and the two changed specs.

### 16.8 Plan review of this addition

**Why a round.** The skill runs a second round only when a fix changes the commit sequence. U5 is not a fix, but it adds a commit and removes a route, and this plan is its own design, so nothing reviewed stood behind §16. One round, scoped to §16.

**Run.** Codex `gpt-6-astra`, reasoning effort `max` (session header: `model: gpt-6-astra`, `reasoning effort: max`, `sandbox: danger-full-access`), worktree mode, detached worktree at base `f1ff654e0d3f25c301cb18ee3d9b6406f09526dd`. 2026-12-18 18:17–18:22 UTC, 168,133 tokens, session `01a28a5f-8779-7d60-a931-bb9d5d6dcc28`. Snapshot `/tmp/codex-plan-review-s0-3-u5/plan.md`, sha256 `fb7e6622…a6af` before and after. Read-only verification: worktree clean and at the base; insgt-api HEAD, branch and status unchanged. No blockers; no challenge to a logged decision.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| R2-P1 | major | fixed | Verified against `config/environments/test.rb:33` and `spec/support/diagnostic_capture.rb:60–79`: in test the `NoMethodError` is raised, not rendered, and a 404 carries `exception` and `traces`; the removed route also loses its `format: 'json'` default. 16.4 states the conditions, the specs use the production-rendering helper with `as: :json`, and §9 step 8 sends `Accept: application/json`. |
| R2-P2 | major | fixed | B33 seeds the literal existing key and expects 429 from the users route, so a changed key fails. In `password_rate_limit_spec.rb`, not a contract spec (D9). |
| R2-P3 | major | fixed | B34 (no session parameters) and B35 (the 11th request) added; B29 now starts from a live link and asserts it is unchanged. |

Checks 1 and 4–7 of the brief returned no findings.

### 16.9 Unverified

- The 404 body (16.4) is reasoned from the 500 body, not measured.
- That a JSON body satisfies `session[password]` through parameter wrapping (`config/initializers/wrap_parameters.rb:8`) was read, not run; B29's red run shows it (a 400 there instead of a 500 is reported at the stop).
- ~~Whether Honeybadger ignores `ActionController::RoutingError`.~~ Closed 2026-12-18: it does. The class is first in the gem's default ignore list (`gems:honeybadger-6.10.0/lib/honeybadger/config/defaults.rb:9`), and nothing overrides it: `config/honeybadger.yml` sets neither `exceptions.ignore` nor `exceptions.ignore_only`, there is no Honeybadger initializer, and `git grep -n -i -E "Honeybadger\.configure|ignore_only|before_notify" -- config app lib` is empty.
- Whether production still receives calls to the route: the search of 16.6 is the engineer's.
- 2026-12-18 — plan review of §16, one round (§16.8): R2-P1–P3 fixed; B33–B35 added, B29 extended; counts with U5 are 6 + 8 + 36 = 50.
- 2026-12-18 — implementation, U2: B11a gained a stored-side example (a stored empty-string token), because the blank-guard break was green without it. No expectation changed.
- 2026-12-18 — implementation: the whole-repo `rubocop` rule in §8 restated per touched file; a count "no higher than the base's" cannot hold once any spec file is added to a repo with no `.rubocop.yml`.
- 2026-12-18 — implementation, U2 red run: the three 500s of §13 were measured (`NoMethodError` for a missing `token` and for a nil `reset_at`; `ArgumentError: string contains null byte`). B11a on unchanged code answered 200 and changed the password: the latent takeover of §1.2 row 11 is real for any row with a nil `reset_token` and a recent `reset_at` (production restore: 0 such rows).
- 2026-12-18 — verification gate approved for U1–U4; §16 approved, with its comment rewordings, spec changes and B29–B35. The decisions of the implementation phase (B11a's second example; rubocop per touched file) accepted.
- 2026-12-18 — the dev-database check of pending resets covered 10 of the 13 users because it looked each up by `primary_email`, which is active-scoped; the other 3 are deleted users whose one email row is deleted too. Run again by any stored address: all 3 are found by their own token (13 of 13), and all are years past two hours (`evidence/verify-dev-db-13.txt`).
- 2026-12-18 — writers of the reset columns listed (§1.6 item 11): no path leaves a token NULL with `reset_at` set.
- 2026-12-18 — `lib/app_jwt.rb` probed and recorded as found and left (§1.6 item 12): no bypass; two inputs raise.
- 2026-12-18 — Honeybadger item of §16.9 closed; `rate_limit` at `sessions_controller.rb:29–30` confirmed to cover `reset_password` alone.

---

## 17. Adversarial review: what it added and what it left (2026-12-18)

The review record is `docs/architecture/reviews/2026-12-18-slice-s0-3-insgt-api.md`. This section holds what changes the plan.

### 17.1 Boundary cases added by round 1's fixes

| # | Case | Expected | Proof |
|---|---|---|---|
| B36 | `PUT /users/self/update_password` with `user` a string, an array or a number, and with no `user` | 400 each; no mail; token and password unchanged | spec — `users_update_password_spec.rb`, "answers 400 when user is not an object, and changes nothing" |
| B37 | `PUT /users/reset_password` with `user` not an object | 400; no mail, no token set | spec — `users_reset_password_spec.rb`, "answers 400 when user is not an object, and sends nothing" |
| B38 | `Email.user_address` for an address whose only row is deleted | the deleted row is returned (D9: the scope adds no status filter) | spec — `email_user_address_spec.rb`, "returns a deleted row" |

Red before the change: B36 and B37 were `NoMethodError: undefined method 'permit' for an instance of String`, a 500 an anonymous caller could ask for on both routes. The change is `params.expect` in `find_update_password_user` and `reset_password_params` (`users_controller.rb:253`, `:223`), which answers a wrong shape as it already answered a missing `user`. Deliberate breaks: restore `require(...).permit(...)` → B36 and B37 red; add `.active` to the scope → B38 red. The 400 does not depend on the address, so it tells a caller nothing about an account.

B24 lost a stub (`allow(Notifier)…and_call_original`) that replaced the group's expectation that no mail is sent. No expectation changed.

Counts after the review: 6 Scope items, 8 Acceptance lines, 39 boundary cases (the 36 of §16.5 and B36–B38); 53 rows.

### 17.2 Found by the review and left, with where each goes

1. **A deleted email row can shadow an active one (Codex round 1, finding 2; measured, *dev DB*, `evidence/review-r1-deleted-row-measure.txt`).** `find_reset_password_user` takes `.first` of the matching rows, the lowest id, as it did before this slice with `ILIKE`. For 12 addresses the lowest-id row is deleted while another user holds the address on an active row. In none of the 12 is the deleted row's owner still active, so the mail has no active primary address to go to and the 12 active users get no reset mail and a 200. 307 addresses are held only by deleted rows. Not changed by this slice: the behavior is the base's, and a status filter in this lookup is outside what the engineer allowed. **Open question for the engineer** (final report): a filter on the sender's lookup, as its own change.
2. **The sender still answers 500 when delivery fails and 200 for an unknown address, and its duration depends on the address (finding 1).** S0-A.2 B41 pins the 500 on purpose; the timing was handed to S1 with Q4 (item 2 of §1.6). Unchanged by this slice.
3. **Two overlapping requests with one valid link can both succeed (finding 3).** The lookup and the save are not one transaction. Reachable only by the holder of a valid link. Read, not run here. For S1, with the signed-token evaluation, which removes the stored token.
4. **With a valid link, an omitted, blank, array or hash password answers 200 with a JWT, uses the link up and keeps the old password; a number or a NUL raises (finding 4).** Base behavior in `update_password` after the before-action, reachable only with a valid link. Read, not run here. A follow-up of its own: it needs a decision on the refusal's text and on whether the link survives it.
5. **An active user with a primary address and no account gets a 500 from the sender (Codex round 2; read at `app/mailers/notifier.rb:34`, measured, *dev DB*, `evidence/review-r2-accountless-measure.txt`).** `user.accounts.first.scheduler` raises on nil; the mailer's rescue retries with a sleep and then raises, after `reset_password!` has already rotated the token. So for these users `PUT /users/reset_password` answers 500 against 200 for an unknown address, and they cannot get a reset mail at all. 25 of 4346 active users with an active primary address are in this state; 1 of them holds a reset token. Base behavior in a file this slice does not touch, and every example of this slice builds its user with an account. Not fixed here: the slice's scope is `update_password`, the exact match and the removed route. **Open question for the engineer** (final report): `accounts.first&.scheduler` with a request example for a user without an account, as its own small fix.

### 17.3 Review rounds

Two rounds, the skill's limit. Round 1 read `98e9f8c0`; three commits followed (`091b835c`, `3247b353`, `0edd3b52`). Round 2 read `0edd3b52`, the final HEAD, and returned one finding, item 5 above, in base code outside the diff. Nothing in the diff was changed after round 2.

### 17.4 Change log, continued

- 2026-12-18 — adversarial review round 1: B36–B38 added through the loop; B24's stub removed; counts 6 + 8 + 39 = 53. Four findings recorded as left (§17.2 items 1–4).
- 2026-12-18 — adversarial review round 2: one finding, in base code, recorded as left (§17.2 item 5). No code change.
- 2026-12-18 — write-back: codebase notes section, dated lines in `s0-a-2-auth-logging.md`, review record.

### 17.5 After S0.3a (2026-12-19)

`docs/plans/s0-3a-reset-sender-lookup.md` took up three items of this plan. Dated lines, the items above are left as written:

- §1.6 item 3 (neither route filters on `status_type`): closed. The sender uses only an active row of an active user (S0.3a U1) and the link's lookup requires both (U4). B28 was replaced by S0.3a B13 and B16.
- §17.2 item 1 (a deleted row shadows an active one): fixed by S0.3a U1, at the call site. `Email.user_address` still returns deleted rows.
- §17.2 item 5 (a user with no account gets a 500): fixed by S0.3a U2. The same 500 for a user whose scheduler has no address, found there, is fixed by U3.
- §1.6 item 2, for S1 with the Q4 direction: which of two active users sharing one address a reset reaches is not decided (24 addresses, 24 unreachable users in the restore; today the lower email id). And an active user with an active non-primary row and no active primary has their token rotated and gets no mail (0 in the restore). Both are in S0.3a §9.

