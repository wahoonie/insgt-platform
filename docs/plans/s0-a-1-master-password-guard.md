# S0-A.1 / SEC-02 — Master password authentication guard — slice plan

**Date:** 2026-12-18. **Status:** approved at the plan gate on 2026-12-18 with the changes recorded in §12; reviewed twice (§14); round two's findings decided by Dan the same day (§12).
**Repo:** `insgt-api` (single repo; no client change). **Branch:** `fix/s0-a-1-master-password-guard`, to be cut from `master` at `f22cdfc2`.
**Contract:** `docs/plans/s0-a-security-hotfixes.md` v2, §C (the hotfix), §F (manifest rows for S0-A.1), §G (test rows "1"), §H steps 6 and 8–10 (release), §M.3 (test isolation as S0-A.2 settled it). Cited below as "S0-A §…".
**Skill:** `slice-implementation`. There is no slice prompt; Scope and Acceptance lines are taken from S0-A §C.6 and §C.14 and numbered here.

**Classification.** Foundation row: `POST /sessions` is the password sign-in of insgt-ops, insgt-app and insgt-photographers, and S0-A is an unreviewed plan standing in as the design, so the plan review applies whatever the row. Gates: all. The request for this plan asked for the survey and the plan in one run, so the survey is §1 here and the first pause was the plan gate. The next is after verification.

**Where this file lives.** insgt-platform, as the S0-A.2 plan does (its gate decision 3). Uncommitted until the plan gate passes.

Paths below are relative to `apps/insgt-api` unless prefixed. `gems:` is `/home/vscode/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/3.4.0/gems/`. Every "current behavior" statement was read at insgt-api `f22cdfc2` (`master`, clean). "Pnn" and "Qnn" are lines of the two survey probes (§1.3).

---

## 1. Survey

### 1.1 Prerequisites

- S0-A.1 depends on no other hotfix (S0-A §A, §H.6). S0-A.2 has landed: `master`, `origin/master` and `heroku/master` are all `f22cdfc2`, the merge the S0-A.2 release record gives as v694 on `insgtapi` (`docs/plans/s0-a-2-auth-logging.md` §9). So the base is the deployed revision, as S0-A §H.2 asks. The tracking refs are local copies; Dan's `heroku releases -n 1 -a insgtapi` before the merge is the proof (§9).
- `app/controllers/sessions_controller.rb` is unchanged since S0-A was written: `git diff --stat 2fcf30ec f22cdfc2` over the controller, `application_controller.rb`, `lib/app_jwt.rb`, `app/views/sessions`, `lib/tasks/cypress_users.rake` and `config/routes.rb` prints only `app/models/user.rb` (S0-A.2's delivery-failure rescue, `:99–115`). S0-A §C's line numbers for the controller still hold.
- Codebase notes exist (`docs/architecture/s0-a-security-hotfixes-codebase-notes.md`). The entries this slice relies on were checked: `sessions_controller.rb:181` still reads `email.user_id`, and `:38–40` still guards `reset_password`. Neither is touched here. The S0-A.1 section of the notes is empty and is written at write-back.
- No contract spec exists for S0-A (`ls spec/architecture` → `account_classification_spec.rb`, `crmls_recore_spec.rb`, `rails_upgrade_spec.rb`).

### 1.2 The code as it is

| # | Location | What is there |
|---|---|---|
| 1 | `app/controllers/sessions_controller.rb:46–73` | `create`. Builds the eligibility query (`:47–61`), takes `query.first`, then `:63–72`: if `user_not_authenticated?(user)`, compare `create_params[:password] == ENV['ACCOUNT_PASSWORD']` (`:64`) and render 422 on a mismatch; otherwise fall through to `current_user_and_jwt(user)`. Ordinary success calls `user.clear_password_reset!(skip_version: true)` first (`:70`). |
| 2 | same, `:137–139` | `user_not_authenticated?(user)` is `user.blank? || !user.authenticate(create_params[:password])`. A nil user therefore reaches the master comparison. |
| 3 | same, `:141–149` | `create_params` calls `gsub` on `params[:username]` with no type check, and is re-evaluated at every call (six times in `create`). |
| 4 | same, `:123–135` | `current_user_and_jwt(nil)` raises `NoMethodError` at `:134` (`@current_user.api_key`); `User.select_self(nil)` returns `{}` first (`app/models/concerns/user_query.rb:278`). |
| 5 | same, `:151–161` | `require_params` and `missing_required_params?`: defined, wired to nothing. |
| 6 | same, `:25–26` | `rate_limit to: 20, within: 10.minutes, only: :create`. A `before_action`, so it counts every request whatever the action then does. |
| 7 | `app/controllers/application_controller.rb:342–345` | `render_not_authenticated`: 422, `{ errors: 'Not authenticated' }`, returns false. The same body and status as the inline render at `sessions_controller.rb:65`. |
| 8 | `gems:activemodel-8.1.4.1/lib/active_model/secure_password.rb:223–226` | `authenticate` is `digest.present? && BCrypt::Password.new(digest).is_password?(unencrypted) && self`. |
| 9 | `gems:bcrypt-3.1.22/lib/bcrypt/engine.rb:63–69` | `hash_secret` calls `secret.to_s` and truncates at 72 bytes. So nil is hashed as `""`, `12345` as `"12345"`, an array as its `inspect`. A string holding a NUL raises `ArgumentError`. Run standalone: integer, `true` and array each matched the hash of their string form. |
| 10 | `gems:activesupport-8.1.4.1/lib/active_support/security_utils.rb:33–35` | `secure_compare(a, b)` is `a.bytesize == b.bytesize && fixed_length_secure_compare(a, b)`. It raises `NoMethodError` on nil. |
| 11 | `gems:actionpack-8.1.4.1/lib/action_dispatch/request/utils.rb:31–43` | Rails rejects a parameter string that is not valid in its encoding before the controller runs. |
| 12 | `lib/tasks/cypress_users.rake:12` | The only other reader of `ACCOUNT_PASSWORD` in the repo (`git grep -n -o ACCOUNT_PASSWORD` → this line and `sessions_controller.rb:64`). It seeds a user whose ordinary password is that value. Not touched. |
| 13 | `app/models/user.rb:451–455` | `generate_username` replaces a blank password with a BCrypt hash of the generated username whenever the username is blank. A fixture for a whitespace-only ordinary password therefore has to pass a username (P47 against P47a). |

### 1.3 Current behavior, measured

S0-A §C.5's "Before" column is marked inferred. It was measured for this plan with a throwaway request spec kept outside the repo and run against the working tree at `f22cdfc2`, test environment, `ENV['ACCOUNT_PASSWORD']` stubbed in every request. Spec and output: `/tmp/slice-s0-a-1-master-password-guard/survey/s0a1_probe_spec.rb` (sha256 `595f91b8…`) and `probe-base-f22cdfc2.txt` (sha256 `8d7fe67e…`), copied to `~/.claude/slice-backups/s0-a-1-master-password-guard/`. `git status --porcelain` was empty before and after.

| Probe | Request, against an eligible user unless stated | Measured at `f22cdfc2` |
|---|---|---|
| P01, P02 | password missing, or JSON null; variable unset | **200 with a token** |
| P03, P04 | `""` against `""`; `"  \t"` against `"  \t"` | **200 with a token** |
| P05–P11 | every other blank or wrong combination | 422 |
| P12–P18 | number, `true`, array, object, array holding the master, form `password[]`, form `password[a]` | 422 |
| P50 | JSON number `12345`, the user's ordinary password is `"12345"` | **200 with a token** (row 9) |
| P19 | exact master | 200; `reset_token` kept, `version` 1; body keys `username, token, roles, user`; JWT payload `iss, sub`, verifies with `user.jwt_secret` |
| P20, P21 | ordinary password, variable unset or set | 200; `reset_token` cleared, `version` 1 |
| P22 | the same with `API-Version: 2021-06-29` | 200; `user` gains `mlsNumber` |
| P23–P25 | master with surrounding spaces, exact; its trimmed form; a case variant | 200; 422; 422 |
| P26, P28, P29 | Unicode master; a 90-byte master; that master's first 72 bytes | 200; 200; 422 |
| P52, P53 | ASCII master labelled US-ASCII; non-ASCII master labelled US-ASCII (invalid) | 200; 422 |
| P30, P32 | no user matches: valid master; missing password with the variable unset | **`NoMethodError`, `undefined method 'api_key' for nil`** (a 500) |
| P31 | no user matches, wrong password | 422 |
| P45, P46 | inactive user; user whose only email row is deleted; valid master | `NoMethodError` |
| P40–P42 | an email holding a digit: no active phone, ordinary password; no phone, master; with a phone, ordinary | 422; `NoMethodError`; 200 |
| P39, P43, P44 | by username in another case; by formatted phone; by bare digits with the master | 200 |
| P33–P35 | `username` missing, or a JSON number | `NoMethodError`, `undefined method 'gsub'` |
| P36 | a string password holding a NUL | `ArgumentError`, `string contains null byte` |
| P37 | a password that is not valid UTF-8 | 400 before the controller (row 11) |
| P47a, P47b | whitespace-only ordinary password (fixture with a username) | 200 |
| P48 | wrong password | `JWT.encode` not called |
| P49 | 20 number-typed attempts, then a correct one | 429 |

The first probe printed 56 lines: P01–P53, with P46 and P47 each run again as P46a, P47a and P47b after a fixture was corrected (the email factory forces `status_type` 1 on create, and row 13 of §1.2). The table above cites all but three. P27 is a non-ASCII master whose configured copy is labelled BINARY: 422 (D4 describes it). P38 is a malformed JSON body: `ActionView::Template::Error` while parsing, before the controller, and S0-A §M.6's follow-up, not this slice's. P51 is JSON `true` against a user whose password is `"12345"`: 422; its label promised a user whose password is `"true"`, which the probe never built, so it measures the same thing as P13.

A second probe answered the plan gate's questions, on the same revision and by the same means: `s0a1_probe2_spec.rb` (sha256 `c06c3455…`) and `probe2-base-f22cdfc2.txt` (sha256 `cb52974f…`) in the same directory.

| Probe | Question | Measured at `f22cdfc2` |
|---|---|---|
| Q01, Q02 | Does BCrypt refuse a NUL when hashing, in this repo? | For a NUL near the start, which is all these two tested: `BCrypt::Password.create` raises `ArgumentError: string contains null byte` (bcrypt 3.1.22), and so does `User.new(password:)`. Past byte 72 it does not raise; see R01–R06. |
| Q1x, 22 lines | number, `true`, `false`, array, `[]`, `[null]`, object, `{}`, form `password[]=`, form `password[a]=`, each with the variable unset and with `""` | 422, all 20. `create_params` passes the value through unfiltered (`:142`), and none of these equals nil or `""`. **No new bypass shape.** The two remaining lines are the form-encoded empty string: 422 with the variable unset, 200 with `""`, which is P03 in another encoding. |
| Q20 | a user whose ordinary password is the configured master | 200; `reset_token` cleared; the variable not read in that request |
| Q30–Q32 | a NUL in the password: no user; eligible user; eligible user with the variable unset | 422; `ArgumentError`; `ArgumentError` |
| Q40, Q41 | user with `status_type` 2: valid master; wrong password | `NoMethodError`; 422 |
| Q50 | a master sign-in, with spies | `secure_compare` called 0 times anywhere on the request path; `BCrypt::Engine.hash_secret` called once |
| Q51, Q52 | `hash_secret` calls: a number password with an eligible user; a wrong password with no user | 1; 0 |
| Q60 | `ENV.fetch('ACCOUNT_PASSWORD')` stubbed to raise for that key only | raises with and without a default; another key passes through |

A third probe followed round two of the plan review (§14), which showed Q01 and Q02 had tested an early NUL only: `s0a1_probe3_spec.rb` (sha256 `c244ab3e…`) and `probe3-base-f22cdfc2.txt` (sha256 `6e4b233b…`), same directory, same revision, exit 0, tree clean before and after. The eligible user's ordinary password is 72 bytes.

| Probe | Request | Measured at `f22cdfc2` |
|---|---|---|
| R01 | the 72-byte password, exact | 200 |
| R02 | 71 bytes of it, then a NUL (NUL at byte offset 71) | `ArgumentError`, `string contains null byte` |
| R03 | the 72-byte password, then a NUL and a tail | **200 with a token** |
| R04 | the 72-byte password, then a tail with no NUL | **200 with a token** |
| R05 | a NUL password, `username` missing | `NoMethodError`, `undefined method 'gsub'` |
| R06 | a NUL password, no user matches | 422 |

BCrypt cuts the secret to 72 bytes before its native call (`gems:bcrypt-3.1.22/lib/bcrypt/engine.rb:68–69`), so nothing past byte 72 is compared, a NUL included. Run standalone in the repo's bundle: `BCrypt::Password.create` raises for a NUL at byte offset 70 or 71 and accepts one at 72 or 73, and `has_secure_password` rejects a 73-byte password ("Password is too long").

Three things the measurement adds to S0-A §C:

1. **A digit anywhere in the identifier selects the phone branch** (`:51`, `:144`). `s0a-probe@example.invalid` found no user until a phone row existed, because of the `0`. S0-A §C.9 warns of this for sequenced factory emails; it applies equally to S0-A §G's own sentinels (`s0a-registration-01@…`). See D11.
2. **A matching master with no matching user is a 500 today**, and so is a mistyped identifier typed by support. S0-A §C.1 says "can … raise"; it does, every time.
3. **A NUL in a string password is a 500 today** when the user exists, and a 422 when no user matches (P36, Q30–Q32). So it tells an unauthenticated caller whether an identifier belongs to an eligible user. S0-A does not mention it. See D7.

### 1.4 Callers and collisions

- The three clients post `username` and `password` as strings from a form: `insgt-ops/src/app/sessions/store/session.service.ts:16–18`, `insgt-app/src/app/sessions/store/session.model.ts:15`, `insgt-photographers/src/app/sessions/store/session.model.ts:22`. No function under `/workspace/functions` posts to `/sessions` or names the variable (`git grep -n -l -E "/sessions['\"\`]|ACCOUNT_PASSWORD"` in each → empty). What an integration outside the workspace sends is not known (S0-A §B).
- insgt-ops Cypress signs four test users in through the master value (`insgt-ops/cypress.config.ts:94–108`, `cypress/support/commands.ts:84–113`).
- `git grep -n -E "master_password|submitted_password|sessions_create_spec|sessions_authentication_compatibility"` in insgt-api → empty. The names this slice introduces are free.
- No serializer, permitted param, route or enum changes. The response changes only for requests that are 500s today (§9).

### 1.5 Patterns to copy

- Request spec posting to `/sessions` with the rate-limit store cleared: `spec/requests/password_rate_limit_spec.rb:8–17`.
- `Auth` replaced by a double for `verify` and `check_verify`: `spec/requests/sessions_verify_spec.rb:10–26`.
- `allow(JWT).to receive(:encode).and_call_original` as a spy: `spec/requests/sessions_logging_spec.rb:23`.
- A user with an email and an account role: `spec/requests/reset_mail_delivery_failure_spec.rb:38–45`; system roles: `spec/requests/role_escalation_spec.rb:39–51`, seeded by `spec/support/roles.rb:22–23`.
- An issued token used on a later request: `spec/support/auth_helpers.rb:6–9`.
- The `:offline` tag: `spec/support/diagnostic_capture.rb:83`.

### 1.6 Found and left out of scope

- **`username` is not type-checked** (row 3; P33–P35). S0-A §C.5 and §J leave it. See D8.
- **A user with a digit in their only email and no active phone cannot sign in by password** (P40). Existing behavior, preserved (S0-A §B, "Preserve those eligibility predicates"). Worth its own look: it is a support call waiting to happen.
- **No user match answers faster than a wrong password**, since BCrypt runs only when a user was found. True before and after.
- **`require_params`** stays defined and unwired (S0-A §C.6 step 6).
- **`OrdersController#gallery`'s token comparison** (S0-A §J). Not this slice.
- **`PUT /sessions/reset_password`** still raises at `:181` (S0-A §M.6). Same file, not this slice.

---

## 2. Decisions this plan pins

Each is a gap S0-A §C leaves open, or a point where the measurement disagrees with it.

| # | Gap | Pinned | Rejected, and why |
|---|---|---|---|
| D1 | Order of the guards in `create` | (1) `params[:password]` read once; not a `String` → 422, before the query and before `create_params`. (2) The query, unchanged. (3) No user → 422. (4) `user.authenticate`. (5) The master predicate. A consequence: a request with neither a usable `username` nor a string password is a 422 where it was a 500 (P35). | The type check after the query: it would keep a 500 for no reason. |
| D2 | What "blank" means | `String#blank?`: empty, or only characters `[[:space:]]` matches, which includes U+00A0 and U+3000. U+200B and NUL are not blank (run standalone). | `strip.empty?`: S0-A §C.4 forbids `strip`, and it misses U+00A0. |
| D3 | The comparison | `ActiveSupport::SecurityUtils.secure_compare(Digest::SHA256.digest(submitted), Digest::SHA256.digest(configured))`, on the two strings as they are (S0-A §C.6 step 5, K row E-1). `require 'digest'` at the top of the controller, as `app/models/floorplan.rb:1` does. | `hexdigest`: twice the bytes for nothing. Bare `secure_compare`: reveals a length mismatch (S0-A §C.6). |
| D4 | Encoding | Both strings must be `valid_encoding?`; then bytes are compared. An ASCII master labelled US-ASCII, which is what `ENV` yields under `LANG=C`, still matches a UTF-8 submission (P52). A configured value that is invalid in its label never matches and does not raise (P53). One reasoned difference from `==`: a non-ASCII master labelled BINARY would now match its UTF-8 bytes (422 today). `ENV` labels values with the locale encoding, never BINARY, so no spec pins it. | `Encoding.compatible?` as a fourth condition, to reproduce `==` exactly: a line in a security predicate for a case that cannot occur. |
| D5 | Where the variable is read | `ENV['ACCOUNT_PASSWORD']`, inside `master_password_authenticated?` only, once per call. Not read when the password is not a string, when no user matched, or when the ordinary password matched. | `ENV.fetch` with a default, or a constant set at boot: S0-A §C.6 step 4. |
| D6 | Method shapes | `master_password_authenticated?(submitted_password)`, private, in `SessionsController`. `user_not_authenticated?(user, submitted_password)` keeps its `user.blank?` clause. `create_params` keeps its `:password` key, now unread. An ARCHITECTURE NOTES block above `create` states the order and the two invariants: no token without a matched user, and a blank or missing value on either side never matches. | A service object: the `insgt-api` skill would want one for new logic, but S0-A §C.3 confines the change to this controller, and the impersonation work removes the branch. |
| D7 | NUL in a string password | Refused with 422 in `create`, after the type guard and before the query, as its own unit (U2a). Decided at the plan gate. Kept as a blanket refusal at the round-two decisions (§12). What holds: no password that can be set holds a NUL. In the first 72 bytes BCrypt raises (Q01, Q02, R02); past them the password is over 72 bytes and fails validation. An environment value cannot hold one either. What does not hold, and this plan first claimed: that the guard refuses no working sign-in. BCrypt drops everything past byte 72, so a 72-byte password followed by any tail signs in today (R03, R04), and the guard refuses the tails that hold a NUL. That value is not the user's password, and no client sends it. It is the second approved change to a request that succeeds today, after B10. The truncation itself is left alone (R04 stays 200). The guard also removes the difference of §1.3 point 3. A v3 amendment to S0-A §C.4, which says strings reach BCrypt unchanged, and to §C.8. | Leaving it as found, as this plan first proposed. Refusing only a NUL inside the first 72 bytes: it keeps every current 200 and puts a BCrypt detail into the controller. |
| D8 | `username` | Not validated (S0-A §C.5, §J). B29 characterizes the two 500s that remain; B30 is D1's consequence. Confirmed at the plan gate: it fails the same way whether or not the user exists. | — |
| D9 | Test isolation | As S0-A §M.3: specs run in the working tree with the real `.env` loaded. This plan does not probe whether that file holds the variable, and assumes it does. Fail-closed, three ways. **(a)** `spec/support/master_password_configuration.rb` gives `configure_master_password(value)`, which stubs `ENV.[]` for that one key and leaves every other key to the original; both new files call it in a `before` with a synthetic default, so no example runs against a real value. **(b)** The same helper makes `ENV.fetch('ACCOUNT_PASSWORD', …)` raise, so an implementation that reads another way fails every master example (B38). **(c)** B12 passes only if the code read the stubbed value, and asserts it read it exactly once. Both files carry `:offline`. **The absent variable is the stub returning nil**, not S0-A §C.9's child process: `ENV[]` returns nil for an absent key, D5 pins that the code reads no other way, and a child process would load `.env` again through dotenv and put back whatever it holds. Accepted at the plan gate; a v3 amendment to S0-A §C.9 and §G, and the handoff says §G items 1–3 were not met. | The child process; a disposable checkout (S0-A §G items 1–3, not met for S0-A.2 either). |
| D10 | Spec files | The two of S0-A §F, plus the support file of D9: three added paths, four with the controller. | The stub copied into both files. |
| D11 | Identifiers in fixtures | Email and username identifiers hold no digit (`sign-in-owner@example.invalid`), except in B24, which is about the digit. Every example about an eligible user runs in this order: (1) the preflight, a sign-in with the ordinary password that must return 200 for that identifier, which shows the query finds this user; (2) the rate-limit store cleared; (3) `reset_token` and `reset_at` set to nonblank values with `update_columns`, and the row's values read; (4) the spies on `JWT.encode`, `BCrypt::Engine.hash_secret`, `ENV.[]` and `secure_compare` installed; (5) the request under test. So a preserved or cleared reset field is never nil compared with nil, and a spy counts only the request under test. An example about a user the query must not find (B21–B24, B39, B40) has no preflight: it asserts the fixture rows directly (the user's and the contact rows' `status_type` and `resource_type`), then steps 2–5. S0-A §G's sentinel addresses are not used as identifiers. | Giving every fixture a phone: it would hide the email branch. |
| D12 | Contract spec | None added, as in S0-A.2 (its D12). The two spec files are the regression contract. | — |
| D13 | "Before" values | Measured (§1.3), not inferred. In the loop each regression example is also run red on the base, and the behavior examples green on the base, before the production change. | — |
| D14 | The failure render | `render_not_authenticated` for all three rejections. Same status and body as today's inline render (row 7). | A new message per cause: it would tell a caller which guard refused. |

---

## 3. Approach, per unit

No migration, no dependency, no model spend, no serializer, route or param change, no consuming-repo change. Deploy ordering: insgt-api alone. Preboot is off on `insgtapi`, so old and new code do not serve together.

The shape `create` ends with, for the review to read against (the query lines are not shown and do not move):

```ruby
submitted_password = params[:password]
return render_not_authenticated unless submitted_password.is_a?(String)   # U2; the line above is U1's
return render_not_authenticated if submitted_password.include?("\0")       # U2a
# query, unchanged
user = query.first
return render_not_authenticated if user.blank?                            # U3
if user_not_authenticated?(user, submitted_password)
  return render_not_authenticated unless master_password_authenticated?(submitted_password)  # U1
else
  user.clear_password_reset!(skip_version: true)
end
current_user_and_jwt(user)
```

**U0 — characterization.** No production change. `sessions_create_spec.rb` with the examples that are green at the base: ordinary and master success, exact-byte behavior, eligibility, roles, response shape, the rate limit, the left-as-found `username` 500s. With it, the support file of D9.

**U1 — the master predicate.** The first line above, `submitted_password = params[:password]`, belongs to this unit. `:64` becomes `master_password_authenticated?(submitted_password)`: both values strings, both valid in their encoding, neither blank, then D3. This unit alone closes P01–P04, because nil and `""` fail the predicate. `user_not_authenticated?` takes the captured value, which may still be nil or a number until U2.

**U2 — the type guard.** The second line above, and nothing else. Closes P50 and turns P35 into a 422.

**U2a — the NUL guard.** The third line above (D7). Turns P36 and R02 from an `ArgumentError` into a 422, with neither the query nor BCrypt reached, and R03 from a 200 into a 422.

**U3 — the absent-user guard.** The line after the query. Turns P30, P41, P45 and P46 from 500s into 422s.

**U4 — verification compatibility.** No production change. `sessions_authentication_compatibility_spec.rb`.

Variable names in full (`submitted_password`, `configured_password`), per the platform rule.

---

## 4. Spec plan

All new files; no existing spec is edited, skipped or deleted. Synthetic values only: `S0A_MASTER_01!`, `S0A_ORDINARY_01!`, `S0A_WRONG_01`. Requests are JSON unless a row says form. "Unset" is the stub returning nil (D9). A row's "base" value is the measurement of §1.3 at `f22cdfc2` unless it says "reasoned"; its expected value is the end state, after U3.

| File | Covers |
|---|---|
| `spec/support/master_password_configuration.rb` | `configure_master_password(value)` (D9 a, b) |
| `spec/requests/sessions_create_spec.rb` | B1–B33, B38–B43 |
| `spec/requests/sessions_authentication_compatibility_spec.rb` | B34–B37 |

### Boundary cases

**The master fallback refuses** (eligible user, ordinary password does not match). Each asserts 422 `Not authenticated`, no `token` key, and B28's nothing-changed checks.

| # | Case | Base | Expected |
|---|---|---|---|
| B1 | password missing; variable unset | 200 (P01) | 422 |
| B2 | password JSON null; variable unset | 200 (P02) | 422 |
| B3 | `""` against `""`: as JSON, and as a form-encoded `password=` | 200 (P03; the form encoding Q1x) | 422 |
| B4 | the same whitespace-only string on both sides: `"  \t"`, and U+00A0 | 200 (P04; U+00A0 reasoned from `==`) | 422 |
| B5 | different whitespace-only strings | 422 (P05) | 422 |
| B6 | missing, null, `""`, `" "` against a valid master | 422 (P06–P08; null reasoned) | 422 |
| B7 | a wrong nonblank password; variable unset, `""`, whitespace | 422 (P09, P10; whitespace reasoned) | 422 |
| B8 | wrong for both; valid master | 422 (P11) | 422 |
| B9 | number, `true`, array, object; valid master | 422 (P12–P15), with one `BCrypt::Engine.hash_secret` call (Q51) | 422, and `BCrypt::Engine.hash_secret` is not called. `BCrypt::Password#==` calls it (`gems:bcrypt-3.1.22/lib/bcrypt/password.rb:79`), so the spy proves "before BCrypt" directly. |
| B10 | JSON number `12345`; the user's ordinary password is `"12345"` | 200 (P50) | 422. One of the two approved changes to a request that succeeds today (S0-A §C.8); the other is B31's 72-byte row. |
| B11 | array holding the master; form `password[]=`; form `password[a]=` | 422 (P16–P18) | 422 |
| B42 | number, `true`, `false`, array, `[]`, `[null]`, object, `{}`, form `password[]=`, form `password[a]=`: with the variable unset, and with `""` | 422, all 20 (Q1x) | 422; `hash_secret` not called; the variable not read |

**The master fallback accepts.**

| # | Case | Base | Expected |
|---|---|---|---|
| B12 | exact master | 200 (P19) | 200; `reset_token` and `reset_at` kept; `version` unchanged; `ENV['ACCOUNT_PASSWORD']` read exactly once |
| B13 | master with a leading and a trailing space: exact; trimmed; and a case variant of a plain master | 200; 422; 422 (P23–P25) | the same |
| B14 | Unicode master, exact; the same text in NFD against NFC | 200 (P26); 422 (reasoned: different bytes) | the same |
| B15 | a 90-byte master, exact; its first 72 bytes | 200; 422 (P28, P29) | the same. The digest does not truncate as BCrypt does. |
| B16 | the master less its last character; the master plus one | 422 (reasoned) | 422 |
| B17 | ASCII master labelled US-ASCII; non-ASCII master labelled US-ASCII | 200; 422 (P52, P53) | 200; 422 without raising |
| B41 | the comparison itself, on B12's request and on B8's | 0 calls to `secure_compare` anywhere on the request path of a master sign-in (Q50). U0 asserts that zero on the base, so the count of one after U1 is the predicate's own. | `ActiveSupport::SecurityUtils.secure_compare` is called once, with `Digest::SHA256.digest` of the submitted string and of the configured string. On B3, B6 and B7 (a blank or missing side) it is not called at all. |

**The ordinary password.**

| # | Case | Base | Expected |
|---|---|---|---|
| B18 | correct ordinary password; variable unset, `""`, whitespace, valid | 200 (P20, P21; the middle two reasoned) | 200; `reset_token` and `reset_at` cleared; `version` unchanged; `ENV['ACCOUNT_PASSWORD']` not read |
| B19 | ordinary password `" S0A_ORDINARY_01! "`: exact; trimmed, with a valid master | 200; 422 (reasoned from row 8) | the same |
| B43 | a user whose ordinary password is the configured master, which is how `lib/tasks/cypress_users.rake:12` seeds its user | 200; reset fields cleared; the variable not read (Q20) | the same: the ordinary path, never the predicate; `secure_compare` not called |
| B20 | whitespace-only ordinary password (fixture with a username): variable unset; variable set to the same whitespace | 200 (P47a, P47b) | 200 both, by the ordinary path: reset fields cleared, the variable not read |

**Who can be signed in.**

| # | Case | Base | Expected |
|---|---|---|---|
| B21 | no user matches: valid master; wrong password; missing password with the variable unset | `NoMethodError`; 422; `NoMethodError` (P30–P32) | 422 all three; `JWT.encode` not called; the variable not read |
| B22 | user row with `status_type` 2 (soft-deleted), and with 0, each by `update_columns`; valid master | `NoMethodError` both (Q40 for 2, P45 for 0) | 422 both |
| B23 | user whose only email row is deleted, valid master | `NoMethodError` (P46) | 422 |
| B24 | an email holding a digit. No active phone: ordinary; master. With a phone: ordinary | 422; `NoMethodError`; 200 (P40–P42) | 422; 422; 200 |
| B39 | a matching phone row that is soft-deleted (`status_type` 2), the user otherwise eligible, signing in by that phone: ordinary; master. Control: the same user with the row active | `NoMethodError` for the master, 422 for the ordinary (reasoned from `:57` and P41); control 200 (P43) | 422; 422; 200. Named by S0-A §C.9. |
| B40 | a contact row whose `resource_type` is not the user's (an account's), `resource_id` equal to the user's id. Two fixtures, because the email conditions (`:49–50`) apply to a phone sign-in too. **Email ownership:** the matching email row is the account-typed one and the user has no other email; sign-in by that address. **Phone ownership:** the user keeps an active user-typed email whose address holds no digit; the matching phone row is the account-typed one; sign-in by that phone. Ordinary and master each. Control for each: the same fixture with only that row's `resource_type` set to the user's | 422; `NoMethodError` (reasoned from `:50`, `:58`); controls 200 (reasoned) | 422 both, in both fixtures; `JWT.encode` not called; the user row unchanged; controls 200 |
| B25 | by username in another case; by email in another case; by formatted phone; by bare digits. Ordinary and master each | 200 (P39, P43, P44; email case reasoned from `:52`) | 200 |
| B26 | `system_admin`, `system_owner`, `system_photographer`, account owner, account member, and a user with no active account: ordinary and master each | 200 (reasoned: `create` has no role or membership predicate, `:47–61`) | 200; `roles` is `['admin']` for the `system_admin` and `[]` for the rest (`app/views/sessions/create.json.jbuilder:3`) |
| B27 | the success response | P19, P22 | keys `username, token, roles, user`; `user` keys as measured, with `mlsNumber` under `API-Version: 2021-06-29`; the token verifies with `user.jwt_secret`, its `sub` is the user's `api_key`; it authenticates `GET /users/self` |
| B28 | what a refusal leaves | P48 | `JWT.encode` not called; no `Set-Cookie`; the user row's `reset_token`, `reset_at`, `version` and `updated_at` unchanged |

**Left as found**, measured on the base and asserted unchanged, except B30 and B31, which this slice changes.

| # | Case | Base | Expected |
|---|---|---|---|
| B29 | `username` missing, or a JSON number; a string password | `NoMethodError` (P33, P34) | the same (D8) |
| B30 | `username` missing and password missing | `NoMethodError` (P35) | 422 (D1) |
| B31 | a string password holding a NUL. (a) Eligible user, variable valid. (b) Eligible user, variable unset. (c) No user (control). (d) NUL at byte offset 71 of a 72-byte ordinary password, eligible user. (e) The 72-byte ordinary password, then a NUL and a tail. (f) The 72-byte ordinary password, then a tail with no NUL (control). (g) A NUL password with `username` missing | (a) `ArgumentError` (Q31); (b) `ArgumentError` (Q32); (c) 422 (Q30, R06); (d) `ArgumentError` (R02); (e) 200 (R03); (f) 200 (R04); (g) `NoMethodError` on `gsub` (R05) | 422 for (a)–(e) and (g); (f) 200 before and after: the truncation is left alone. On every 422: `BCrypt::Engine.hash_secret` not called, the variable not read, and `User.joins` not called, which is the lookup (`:47`). (e) is the second approved change to a request that succeeds today (D7). (g) and the `User.joins` spy pin the guard before the query: below it, (g) raises on `gsub` and the spy fires. A regression row, not a characterization. |
| B32 | a password that is not valid UTF-8 | 400 (P37) | 400 |
| B33 | 20 refused number-typed attempts from one address, then a correct one | 429 (P49) | 429 |

**Verification is not touched** (`Auth` a double, as `sessions_verify_spec.rb`). Each runs with the variable unset, `""` and valid.

| # | Case | Expected, from S0-A §C.5 and `sessions_controller.rb:76–97` |
|---|---|---|
| B34 | `POST /sessions/verify`, `sms` and `call`, known phone, no password in the request | 200 `{}` |
| B35 | `POST /sessions/check_verify`: approved; not approved | 200 with B27's keys; 400 `Not able to verify code.`. The variable is not read in either. |
| B36 | unknown phone on verify and on check; a missing field; an unparsable phone | 401; 422; 400 `Missing required parameter`; 400 `Enter a valid phone number.` |
| B37 | a token issued before a refused sign-in, and before a master sign-in, for the same user | still authenticates `GET /users/self` after each |

**The isolation holds.**

| # | Case | Expected |
|---|---|---|
| B38 | `ENV.fetch('ACCOUNT_PASSWORD')` under `configure_master_password` | raises. With B12's read count, an implementation that reads the variable any other way fails. |

### Red, and the deliberate break, per unit

Each value in the "red at" column is the state named: the base, or the commit before the unit.

| Unit | Red before the unit, for this reason | Deliberate break after green |
|---|---|---|
| U0 | none: green at the base by design. It includes B41's base half: `secure_compare` is called 0 times on a master sign-in. | Delete `:70` → B18, B20 and B43 red. Drop `.downcase` at `:52` → B25 red. |
| U1 | at the base: B1–B4 return 200 | Drop both `blank?` checks, keeping the type and encoding checks and the comparison → B3 and B4 return 200, red. (Dropping one alone leaves them green: the other side's check still refuses.) Replace D3 with `submitted == configured` → B41 red and nothing else, which is why B41 exists. Replace D3 with `configured.start_with?(submitted)` → B16 red. Add `.strip` to one side → B13 red. Read the variable twice → B12 red. |
| U2 | after U1: B10 returns 200; the `hash_secret` spy of B9 and B42 fires; B30 raises | `is_a?(String)` → `respond_to?(:to_s)` → B10 red |
| U2a | after U2: B31 (a), (b) and (d) raise `ArgumentError`; (e) returns 200; (g) raises `NoMethodError`; (c) is 422 already and red only on `User.joins` not called. (f) is green at the base and sits in U0. | Remove the line → (a), (b), (d), (e) and (g) red. Move the line below the query → (g) red, and the `User.joins` assertion red on every 422 case. |
| U3 | after U2a, of B21–B24, B39 and B40: the valid-master examples raise `NoMethodError`; the wrong-password and ordinary-password examples return 422 already and are red on "the variable not read", because with no user the predicate still runs and reads it. Green before U3, and so not part of its red: the active controls, and B21's missing-password variant, which U2 refuses before the query without reading the variable. | Remove the line → the valid-master and the wrong- and ordinary-password examples red again; the controls and B21's missing-password variant stay green |
| U4 | none: no production change | Make `check_verify` return `render_not_authenticated` unless `master_password_authenticated?(params[:password])` → B35 red |

---

## 5. Coverage table

7 Scope items, 9 Acceptance lines, 43 boundary cases: 59 rows. B39–B41 came from the plan review; S7, B42 and B43 from the plan gate. Scope is S0-A §C.6 steps 1–6; Acceptance is §C.14, one line per clause, with A9 added from the skill's rule that existing specs stay as they are.

| Row | Requirement | Proof |
|---|---|---|
| S1 | The password is read once; a non-string is refused with 422 before BCrypt; the rate limit still runs first | spec — `sessions_create_spec.rb`, B1, B2, B9–B11, B33, B42 |
| S2 | The query is unchanged; no user is a 422 even with a valid master | spec — B21–B25, B39, B40 |
| S3 | The captured string is what `authenticate` receives; ordinary verification unchanged | spec — B18–B20, B43 |
| S4 | The predicate replaces the equality; the variable is read only inside it, once | spec — B12 (read once), B18 and B21 (not read), B38 |
| S5 | Type, encoding and blank checks on both sides, then a digest comparison of the unchanged strings | spec — B3–B8, B13–B17 for the outcomes; B41 for the primitive and its operands |
| S6 | Ordinary success still clears the reset fields without a version bump; both success paths render as before; `require_params` is not wired | spec — B18, B12, B27; B1 answers 422 `Not authenticated`, not `require_params`' 400 |
| S7 | A string password holding a NUL is refused with 422 before the query and before BCrypt (plan gate, D7) | spec — B31: (g) and the `User.joins` spy for "before the query", the `hash_secret` spy for "before BCrypt" |
| A1 | Every row of S0-A §C.5's matrix passes | spec — B1–B33, B39, B40, B42 |
| A2 | Customer, admin and photographer sign-in and SMS or call verification keep their semantics | spec — B26, B34–B36 |
| A3 | An eligible master sign-in still succeeds | spec — B12–B15, B17, B25, B26 |
| A4 | A missing user never mints a token | spec — B21–B24, B39, B40 |
| A5 | A refusal establishes nothing | spec — B28 |
| A6 | No credential, secret-loader, dependency or schema change | check — `git diff --name-only <base>..HEAD` prints exactly the four paths of §7. Rule: a manifest is a diff, not a behavior. |
| A7 | Every active deployment runs the corrected code | check — §9, rows 1 and 2, per target. Rule: the post-deploy verification. |
| A8 | A recovery keeps the guard | document — §9's recovery rule, carried into the write-back. Rule: a write-back step. |
| A9 | Existing specs unchanged and green | check — full `bundle exec rspec`, exit 0; `git diff --name-status <base>..HEAD -- spec` shows three `A` lines and nothing else. Rule: the skill's before-handoff check. |
| B1–B43 | as §4 | spec — the file §4 assigns each |

---

## 6. Commit sequence

In insgt-api, on `fix/s0-a-1-master-password-guard`, one unit each, messages per `git-commit-messages`, no trailer. Each commit's own state is green: an example is added in the commit that makes it pass.

1. `test: characterize password sign-in` — U0: the support file, and B5–B8, B11–B20, B25–B29, B32, B33, B38, B43, the status-only halves of B9 and B42, B41's base half, the active controls of B24, B39 and B40, and B31's control (f)
2. `fix: require a nonblank master password on both sides` — U1, B1–B4 (B3 in both encodings), B41
3. `fix: refuse a sign-in password that is not a string` — U2, B10, B30, the `hash_secret` spy of B9 and B42
4. `fix: refuse a sign-in password that holds a NUL` — U2a, B31
5. `fix: answer 422 when no user matches a sign-in` — U3, B21–B23 and the rest of B24, B39 and B40
6. `test: pin verification sign-in against the master password setting` — U4, B34–B37

In insgt-platform, on `docs/s0-a-1-master-password-guard` cut from `main`: this plan first, then any plan change in its own commit, then the write-back (§10).

## 7. Files

Four paths in insgt-api. Modified: `app/controllers/sessions_controller.rb`. Added: `spec/requests/sessions_create_spec.rb`, `spec/requests/sessions_authentication_compatibility_spec.rb`, `spec/support/master_password_configuration.rb`. S0-A §F lists the first three; the fourth is D10. U2a adds no path.

## 8. Checks

- In the loop: `ruby -c app/controllers/sessions_controller.rb`, `git diff --check` (S0-A §C.10), and the touched area: `spec/requests/sessions_verify_spec.rb`, `password_rate_limit_spec.rb`, `sessions_logging_spec.rb`, `reset_mail_delivery_failure_spec.rb`, `users_authorization_spec.rb`, `role_escalation_spec.rb`, `spec/config/honeybadger_spec.rb`.
- Before the handoff, on the final HEAD: full `bundle exec rspec`; `rails_best_practices -e "db/migrate,vendor" .` with no warning added. The base counts are carried over, not measured at `f22cdfc2`: 2382 examples and 342 warnings at `a765c7f9`, whose tree is identical (`git diff --stat a765c7f9 f22cdfc2` is empty). Both are counted again at the branch cut (Unverified 3).
- The repo has no `.rubocop.yml`, no brakeman and no bundler-audit (`Gemfile:51–53`). rubocop with its defaults is run over the four files and its count reported, as S0-A.2 did.
- Known flakes: `account_classification_rake_spec.rb:156` and `calculator_spec.rb:965` fail when a second ticks. Rerun, not fixed here.

## 9. Verification, release and post-deploy

**Before the merge, in development.** Dan's, by hand, against the dev API serving the branch: rows 3–5 of the table below, in ops on `localhost:4300`. It shows the real configuration path working end to end, which the synthetic specs cannot. No session runs it and no Cypress run stands in for it (§14, P1).

**Was the bypass reachable on a deployed target?** §1.3 measures the test environment. P01 and P02 need the variable unset; P03 and P04 need it blank.

- What S0-A settles: the variable is present on every deployment, by the owner's statement of 2026-12-17 (S0-A header, §C.11, K row O-1). That covers "unset" as of that date. It does not cover "blank", and it does not cover the time before: the S0-A.2 release record shows `insgtapi` v692, `Set ACCOUNT_PASSWORD config vars`, at 2026-12-17 03:37 UTC. Heroku words a first set and a change the same way, so the record does not say whether the variable existed before v692. Dan knows what v692 did; nothing in the repo does.
- **v692, Dan's statement of 2026-12-18 about `insgtapi`:** v692 changed a value that was already set and nonblank. The variable was never unset or blank on production, so P01–P04 were not reachable there. No release-history command is run for it.
- No command in this plan reads whether the variable is set and nonblank. The CLI can only answer by fetching the value, which S0-A §C.11 rules out by name ("rather than `config:get`, config dumps, or a client-side filtered secret fetch").
- Tokens: a token minted through the bypass is an ordinary token for that user. It carries no `exp` (P19) and survives every later sign-in (B37), so this release retires none. That is S0-A §I.2's work ("Review lifetime/revocation", "Choose narrowly scoped invalidation": the per-user `version`), under K rows B-2 and B-3, and S0-A §J's third bullet. A pointer only: with the statement above, nothing in this slice triggers it.

**Release.** Dan's, on the Mac (S0-A §C.11, §H.6). `ACCOUNT_PASSWORD` is not read, changed or unset. Every command below prints release or process metadata.

```bash
APP=insgtapi

# Rows 1 and 2.
heroku releases -n 3 -a "$APP"
git log --oneline <deployed>..<merge commit>
heroku ps -a "$APP"
```

| # | Check | Expected, reasoned before the code exists |
|---|---|---|
| 1 | Before the merge: the live release | `Deploy f22cdfc2`. Anything else means the base is not what runs, and the commit list above is read before promoting. |
| 2 | After: release SHA and process list, per target | the merge commit of this branch; every web and worker process started after it |
| 3 | Dan signs in to ops with his own password. In dev before the merge, and in production after the deploy | in, as before |
| 4 | Dan signs in to ops through the master value, typed by him, as an account whose own password he knows differs from the master value; his own is the simplest. In dev before the merge, and in production after the deploy | in, as before (S0-A §C.12: owner-operated, never given to a session). A 200 is then the fallback and nothing else: an account whose own password is the master value would sign in by the ordinary path (B43) and prove nothing. A failure is inconclusive. Dan retypes once, then decides. |
| 5 | **Dev only, before the merge.** The master value with the identifier `nobody@example.invalid` | "Not authenticated" on the sign-in page; before this change that request is a 500. If it signs in instead, the dev database holds that identifier: pick another and repeat. That outcome says nothing about the guard. Not run in production, where nothing shows the identifier is absent and a match would sign in as that user (§14, round two, P2). In production B21 proves the refusal, row 2 proves the code is deployed, and row 6 shows the 500 stopping. |
| 6 | Honeybadger over the next day, `SessionsController#create` | `NoMethodError: undefined method 'api_key' for nil` stops. `ArgumentError: string contains null byte` stops. `undefined method 'gsub' for nil` continues at its old rate (D8), less the requests whose password is not a string or holds a NUL, which are now 422. No new class. |

Rows 3, 4 and 6 carry the post-deploy check. A count of sign-ins by status was dropped at the round-two decisions: tokens carry no `exp`, so sign-ins are rare, and an hour's count cannot show a regression at this volume.

No variable is unset to test a refusal, and no sign-in is attempted with a blank password in production (S0-A §C.12). The refusals are proven by the specs.

**What a caller sees change.** No number moves, so there is no shift memo; this table stands in for one.

| Request | Before | After |
|---|---|---|
| password missing, null or blank, when the variable is missing or equally blank | 200 with the user's token | 422 |
| a JSON number, boolean, array or object as the password | 422, or 200 when BCrypt's string form of it is the user's password | 422 |
| the master value with an identifier no eligible user has | 500 | 422 |
| neither `username` nor a string password | 500 | 422 |
| a string password holding a NUL, for an identifier an eligible user has | 500 | 422, as it already is for an identifier nobody has |
| a user's 72-byte password followed by a tail that holds a NUL | 200 with the user's token | 422. The same password followed by a tail with no NUL stays 200. |
| a string password holding a NUL, with `username` missing | 500 | 422 |
| everything else, including `username` missing with a string password (500) | — | unchanged |

**Recovery** is S0-A §C.13: forward-fix, never a release without the guard. The containment build makes `master_password_authenticated?` return false and changes nothing else.

## 10. Write-back

- S0-A document, version 3, with a change-log line and these amendments:
  - §C.4: a string password holding a NUL is refused with 422 before the query (D7). Strings otherwise reach BCrypt unchanged, its 72-byte truncation included.
  - §C.8: a second accepted change to a request that succeeds today, beside the numeric password: a 72-byte password followed by a tail holding a NUL (B31 e).
  - §C.5: the measured "Before" column in place of the inferred one, with the three corrections of §1.3.
  - §C.6: D1–D6, D11 and D14 as built.
  - §C.9 and §G: the absent variable is the stub returning nil, not a child process; §G items 1–3 were not met for this slice either (D9).
  - §M.6, new follow-ups: `username` type; digit-in-email without a phone; and the Cypress entry below.
- **Follow-up entry: Cypress keeps the master value in its command log (insgt-ops; no change in this slice).** The facts, read without opening `.env` or `cypress.env.json`:
  - Where the value comes from: the environment, never a committed literal. `cypress.config.ts:10` loads the untracked `.env` with dotenv, `:101` reads `process.env.ACCOUNT_PASSWORD`, and `applyAccountPassword` (`:44–55`) writes it over the password of every test user in the Cypress env. `.env` and `cypress.env.json` are ignored (`.gitignore:48`, `:54`); the one tracked file of that family is `cypress.env.example.json`.
  - Lines that type it without `log: false`: `cypress/e2e/sign-in-email.cy.ts:44`, `cypress/e2e/marketing-sources/marketing-sources-list.cy.ts:12`, `cypress/e2e/sales-person.cy.ts:16` and `cypress/support/commands.ts:127`. The shared `signIn` helper (`commands.ts:87`) does pass `log: false`.
  - Video and screenshots: both off (`cypress.config.ts:115–116`). `cypress/screenshots` exists on disk and holds one file, not opened; the directory is ignored (`.gitignore:63`).
  - Recording: no `projectId` and no `--record` (`package.json:12–13` are `cypress run` and `cypress open`), so nothing goes to Cypress Cloud. The repo has no CI configuration (no `.github`, GitLab, CircleCI or Jenkins file), so no CI keeps run output.
  - Tracked artifacts: none. `git ls-files` lists nothing under `cypress/videos`, `cypress/screenshots` or `cypress/downloads`.
  - So the value has been in the runner's command log in memory during `cypress run`, and readable in the command log panel during `cypress open`, on the machine that ran it. Nothing found writes it to disk or sends it anywhere. What a terminal's scrollback or a screen recording held is not knowable from the repo.
  - Not established: whether insgt-app and insgt-photographers type the same value. Both have unlogged `.type(password)` lines (nine and six), and their passwords come from `.env` and `cypress.env.json`, which were not read.
- `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`: the S0-A.1 section, with the `file:line` map of the controller and the three spec paths.
- `docs/architecture/reviews/<date>-slice-s0-a-1-insgt-api.md`.

## 11. Risks

- **A caller that sends a numeric password.** B10 turns its sign-in from 200 to 422. The three apps send strings (§1.4); an integration outside the workspace is not known. S0-A §C.8 accepts this.
- **A caller that sends a NUL after a 72-byte password.** B31 (e) turns its sign-in from 200 to 422. It needs a user whose password is exactly 72 bytes and a client that appends a NUL; none of the three apps does (§1.4). Accepted at the round-two decisions (D7).
- **Cypress and the master predicate.** The user `cypress:seed_system_admin` creates has the master value as its ordinary password (`lib/tasks/cypress_users.rake:12`), so it signs in by the ordinary path and never reaches the predicate (B43). The other test users get the same value typed for them (`insgt-ops/cypress.config.ts:44–55`); whether they reach the predicate depends on their own stored passwords, which nothing in the repo says. A wrong predicate would stop those runs. B12–B17 and Dan's dev check of §9 guard it.
- **Impersonation** (`docs/plans/impersonation.md`) removes the branch this slice guards and must rebase on it.
- **B29 pins a defect.** A later fix of `username` has to change that example; it says so in a comment.
- **The real `.env` in the test process.** D9 relies on the stub, not on the variable being absent.
- **S0-A.2 overlap.** None in production files. `sessions_logging_spec.rb` is run in the loop and not edited.

## 12. Questions closed at the plan gate, 2026-12-18

Dan's answers, in the order of his reply. One point under 6 is left with him.

1. **Test isolation.** D9 accepted, with nil from the stub standing for the absent variable. A v3 amendment to S0-A §C.9 and §G; the handoff says §G items 1–3 were not met.
2. **The two 500s.** Split. The NUL is fixed here as U2a (D7, S7, B31). `username` stays as planned (D8, B29).
3. **Two gaps in §4.** Non-string passwords with the variable unset and `""`: measured, all 422, no new bypass shape (Q1x); B42. A user whose ordinary password is the master: measured (Q20); B43, and §11 corrected.
4. **§9 row 5** uses `nobody@example.invalid`. Rows 3–5 run in dev before the merge and in production after the deploy.
5. **§9 row 7** rewritten to bound a falling 200 count, with the live tail as its source.
6. **Was the bypass reachable on a target.** §9 answers with what S0-A settles, row 0, row 4 and the token paragraph. Left with Dan: the set-and-nonblank reading he asked for needs a fetch of the value, which S0-A §C.11 rules out, so the plan does not carry that command.
7. **The Cypress line.** The facts are in §10's follow-up entry. No insgt-ops change here.
8. **Evidence corrections.** Probe count reconciled, and P27, P38 and P51 explained (§1.3); B22 covers both status values; B41 gains its base half and §13 item 8; `hash_secret` is the BCrypt spy; U3's red row names every example that is red before it.
9. **Second plan-review round:** run (§14).

Stops named for that run: `BCrypt::Password.create` accepting a NUL, and a blocker in round two. Both fired (§14).

### Decisions after round two, 2026-12-18

Dan's, in the order of his reply.

1. **P1, the NUL guard:** the blanket refusal stays; D7's premise restated; B31 gains the offset-71 row, the 72-byte-then-NUL row and the no-NUL control, alongside P6's. Carried into B10's wording, §9's caller table, §11 and the v3 amendments to S0-A §C.4 and §C.8.
2. **P2, row 5:** dropped in production, kept in dev with its second outcome.
3. **v692:** settled by Dan's follow-on the same day: the value was already set and nonblank, so P01–P04 were not reachable on `insgtapi` (§9). Row 0 and its command are dropped, and P4 is moot.
4. **P3, row 4:** an account whose own password Dan knows differs from the master value; a failure is inconclusive.
5. **Row 7:** dropped, with its pipeline and §13 item 9. P8 is moot.
6. **P5, P6, P7:** accepted as planned.
7. **One addition:** the form-encoded empty password joins B3.
8. **No third review round.**

Stop named for this run: either 72-byte row of B31 not 200 on the base. Both are 200 (R03, R04).

## 13. Unverified

1. Every expected value in §4 marked "reasoned". Each is run on the base in U0 or as a unit's red.
2. ~~That `ENV.fetch` can be stubbed to raise for one key.~~ Run: Q60.
3. The example count and the `rails_best_practices` count at `f22cdfc2` (§8): carried over from an identical tree, not measured there.
4. Withdrawn with the Cypress run (§14, P1).
5. ~~The `authenticate` spy.~~ Replaced by a spy on `BCrypt::Engine.hash_secret`, run: Q50–Q52.
6. B26's fixtures for the three system roles; the pattern is `role_escalation_spec.rb:39–51`, not exercised against `create.json.jbuilder`.
7. Whether the test process's `.env` holds `ACCOUNT_PASSWORD`. Deliberately not probed (D9).
8. That nothing else on the request path of `POST /sessions` calls `secure_compare`, so that B41's count of one is the predicate's. Measured as zero on the base for a master sign-in (Q50); U0 asserts it on the base, and B41 asserts zero on the refusals where the predicate must not compare. Not measured for the verification routes, which B41 does not count.
9. Withdrawn with §9 row 7.
10. Q01 and Q02 tested an early NUL only. R01–R06 cover byte offsets 71 and 72; offsets 70 and 73 were run standalone, not through the endpoint.
11. That `User.joins` is called nowhere on the path of `POST /sessions` before `create`'s own query, so that B31's spy can assert zero. Reasoned, not measured; the U2a red run shows it.
12. B40's two controls: reasoned from `:49–50` and `:57–58`, run in U0.

## 14. Plan review

Two rounds. Round one: Codex `gpt-6-astra`, reasoning effort `max`, sandbox `danger-full-access` in worktree mode (the `codex sandbox true` probe failed), in a detached worktree at the base, `f22cdfc246e377afcd3fcc826a52bb0165d852ea`. The session header matched the command. 66 commands, 176,239 tokens, 2026-12-18 09:31:41Z to 09:39:55Z. Snapshot `/tmp/codex-plan-review-s0-a-1/plan.md`, sha256 `94497b72d849f22c9845a56125edb44905ab5221d17d14f517e9bb156ee69f6f` before and after. Afterwards the worktree was clean and at the base, and was removed; the real tree's HEAD and status were unchanged. Codex ran no spec. Its report is `/tmp/slice-s0-a-1-master-password-guard/codex-plan-review-s0-a-1.md`. Line numbers in its findings are the snapshot's.

The round-one table follows; round two is below it.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | blocker | Fixed | Verified at `insgt-ops/cypress/e2e/sign-in-email.cy.ts:44`: `.type(adminUser.password)` with no `log: false`, and `cypress.config.ts:94–108` puts the master value there. The Cypress run is withdrawn from §9; Dan's hand check replaces it. The spec line is recorded as an insgt-ops follow-up (§10). |
| P2 | major | Fixed | B39 (soft-deleted phone, which S0-A §C.9 names) and B40 (contact rows of another `resource_type`) added, each with an active control. |
| P3 | major | Fixed | D11 now fixes the order: preflight, clear the store, seed the reset fields, install the spies, then the request. Ineligible fixtures assert their rows and take no preflight. |
| P4 | major | Fixed | B41 asserts the call to `secure_compare` and its two digests, and that no call is made when a side is blank. U1 gains the break that only B41 catches. |
| P5 | major | Fixed | Verified by reading the predicate's order: with one `blank?` check removed the other still refuses. The break now removes both. |
| P6 | major | Fixed | The capture line moves to U1; U2 adds only the type guard. |

On the open questions the review said: question 1 conflicts with S0-A §C.9 and §G as written, which is why it is a question for the gate; question 2 conflicts with nothing. Challenges to logged decisions: none raised.

### Round two, 2026-12-18: two blockers, stopped, then decided

Scoped to what changed since the round-one snapshot. Codex `gpt-6-astra`, reasoning effort `max`, sandbox `danger-full-access` in worktree mode, in a detached worktree at `f22cdfc246e377afcd3fcc826a52bb0165d852ea`. The session header matched the command. 40 commands, 182,845 tokens, 2026-12-18 10:01:10Z to 10:08:19Z, exit 0. Snapshot `/tmp/codex-plan-review-s0-a-1/plan-round2.md`, sha256 `6d2bccf50a3a6b233e26bf951a5430661219ea53cedc568ec1e26519b0fd9f7e` before and after. Afterwards the worktree was clean and at the base, and was removed; the real tree's HEAD and status were unchanged. Its report is `/tmp/slice-s0-a-1-master-password-guard/codex-plan-review-s0-a-1-round2.md`. Line numbers in its findings are the snapshot's.

Both of the gate's stop conditions were met, so the run stopped before the branch cut. Dan's decisions are in §12; the dispositions below follow them. No third round, by his decision.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | blocker | Fixed, by decision 1 | Verified in the repo's bundle (bcrypt 3.1.22, `lib/bcrypt/engine.rb:68–69`, `byteslice(0, 72)` before the native call). A NUL at byte offset 70 or 71 raises `ArgumentError`; at offset 72 or 73 `BCrypt::Password.create` accepts it and the result matches the 72-byte prefix. With `has_secure_password`, a user whose password is exactly 72 bytes signs in today with that password plus a NUL and any tail; a 73-byte password is invalid ("Password is too long"). Q01 and Q02 tested an early NUL only. U2a as planned turns that 200 into 422, so D7's premise that the guard refuses no working sign-in was false. Measured through the endpoint as R01–R06. The guard stays; D7 restated; B31 (d)–(f) added. |
| P2 | blocker | Fixed, by decision 2 | Verified at `app/controllers/sessions_controller.rb:52–53`: the query matches `users.username` or an active user email, and nothing stops a row holding the `@example.invalid` address. §9 row 5 with the master value signs in as that user if one exists on the target. Row 5 is dev only now. |
| P3 | major | Fixed, by decision 4 | §9 row 4 proves the fallback only with a user whose ordinary password differs from the master value (B43 is the reason), and a failed row 4 is inconclusive, not proof the bypass was live. |
| P4 | major | Moot: row 0 dropped (decision 3) | Row 0's filter on `Set ACCOUNT_PASSWORD` misses a rollback that restores configuration and does not separate failed releases. The row reads the whole release sequence, or reports the interval as unknown. Not checked against the Heroku CLI source here. |
| P5 | major | Fixed | Verified at `sessions_controller.rb:47–50`: the email conditions apply to phone sign-in too, so B40's phone case with no user email is refused for the email, not the phone. B40 splits into an email-ownership fixture and a phone-ownership fixture that keeps a valid user email. |
| P6 | major | Fixed | B31 gains an assertion that the lookup is not reached and a NUL password with no username (422 expected, where the base raises on `gsub`), so moving the guard below the query goes red. S7 stays `spec`. |
| P7 | minor | Fixed | U3's red row lists its red variants; B21's missing-password variant is already green after U2. |
| P8 | minor | Moot: row 7 dropped (decision 5) | Row 7's pipeline has no time bound and `--tail` replays earlier lines. The row filters on recorded start and end timestamps, or is dropped. |

Challenges to logged decisions: D7 (P1), answered by decision 1.

## 15. As built, 2026-12-18

Recorded at the write-back; the sections above are the plan as approved and are left as written.

- **Commits in insgt-api**, base `f22cdfc2`, head `2442aa0f`: the six of §6 in their order (`d3a18a8e`, `732f55d6`, `2050612b`, `9cdb5a6e`, `b8a586d8`, `38bebce6`), then three spec commits from the adversarial review (`f9f754d5`, `5384fe68`, `2442aa0f`). The review record is `docs/architecture/reviews/2026-12-18-slice-s0-a-1-insgt-api.md`.
- **§13 items 1, 6 and 12: every "reasoned" base value held.** Those that an example could show were green on the base in U0 or red before their unit. Seven sat behind a looped example's first failure and were measured with the base controller checked out (`survey/probe4-base-controller.txt`, T01–T07): U+00A0 against U+00A0 is 200; a deleted phone, an account-typed email and an account-typed phone are each 422 for the ordinary password and `NoMethodError` for the master. B26's role fixtures and B40's two controls ran green on the base.
- **§13 item 11:** nothing before `create`'s own query calls `User.joins`; the U2a red run showed one call, the query's.
- **Examples.** §4's rows are proven by 97 examples in `sessions_create_spec.rb` and 13 in `sessions_authentication_compatibility_spec.rb`. Every variant whose outcome this slice changes has its own example; characterization rows that share one are listed in the review record.
- **D11 as built:** the spies are installed in a `before` and their counts reset by `sign_in`, which gives each count the scope D11 asks for without installing spies after the preflight. `seeded_row_state` seeds the reset fields before every refusal snapshot.
- **Counts on the final head:** 2492 examples, 0 failures (base 2382, measured at `f22cdfc2`); `rails_best_practices` 342 warnings, as the base.

## 16. Release record, `insgtapi`, 2026-12-18

From Dan's `heroku releases -n 3 -a insgtapi` and `heroku ps -a insgtapi`, pasted into the session. Times are US Eastern (-0500).

| §9 row | Expected | Read |
|---|---|---|
| 1, the release before | `Deploy f22cdfc2` | v694, `Deploy f22cdfc2`, 03:49:41. The base was what ran. |
| 2, the release | the merge commit of this branch | v695, `Deploy f1ff654e`, 06:00:24. `f1ff654e` is `Merge branch 'fix/s0-a-1-master-password-guard'`, parents `f22cdfc2` and `2442aa0f`; its tree is the reviewed head's (`git diff 2442aa0f f1ff654e` is empty). `master`, `origin/master` and `heroku/master` are all `f1ff654e`. |
| 2, the processes | every web and worker process started after the release | `backgroundworker.1` up 06:00:28, `web.2` up 06:00:33, `web.1` up 06:00:38: all after 06:00:24. No process from v694 remains. |
| 3, Dan's own password in production | in, as before | Success, reported by Dan on 2026-12-18. |
| 4, the master value as an account whose own password differs | in, as before | Success, reported by Dan on 2026-12-18. The fallback works on the deployed configuration. |
| 5, dev only: the master value with `nobody@example.invalid` | "Not authenticated" | The local hand check ran successfully, reported by Dan on 2026-12-18. Not run in production, by design. |
| 6, Honeybadger over the next day | the two 500s stop; `gsub` continues; no new class | due 2026-12-19 |

`ACCOUNT_PASSWORD` was not read, changed or unset. Row 5 is dev only and is not run in production. `insgtapi` is the one target this record covers.
