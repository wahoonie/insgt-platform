# S0-A — Emergency Security Hotfixes — Implementation Plan

**Date:** 2026-12-17. **Version:** 5 (2026-12-18; amendments in section M, change log in section N). **Status:** S0-A.2 released on `insgtapi` (the record is in `docs/plans/s0-a-2-auth-logging.md`). S0-A.1 released on `insgtapi` as v695, `f1ff654e` (the record is §16 of `docs/plans/s0-a-1-master-password-guard.md`). S0-A.3 released to the prod archiver on 2026-12-18 as `3ebaee1` (section M.13 onward; the record is §17 of `docs/plans/s0-a-3-safe-error-notifications.md`).

This document is the sole new deliverable. No application source, existing tests, dependencies, migrations, environment configuration, infrastructure, AWS resources, branches, commits, or deployments were changed. No application tests, production probes, Lambda invocations, email/SMS sends, customer-account access, or historical-log/mailbox investigations were performed.

**Owner-confirmed infrastructure fact:** `ACCOUNT_PASSWORD` is currently set in all deployment environments. This is accepted as settled context, including environments whose identities cannot be established from this checkout. Its value was not retrieved, displayed, or independently inspected. No further confirmation of its presence is required. This confirmation resolves current configuration uncertainty; it does not resolve SEC-02 or change S0-A.1. Preserve the existing master-password workflow until the separately planned administrative impersonation implementation replaces it. Do not modify or remove the variable in S0-A.

**Do not remove, unset or empty ACCOUNT_PASSWORD in any deployment until the corrected code has been deployed and verified in that deployment.** This is a necessary condition for any future retirement, not authorization to retire it after this hotfix. Impersonation and its Cypress transition must also be complete first.

## A. Executive summary

| Hotfix | Finding status at inspected source | Recommended correction | Estimated engineering effort | Deployment impact |
|---|---|---|---|---|
| S0-A.1 / SEC-02 / P0 | **Confirmed and still present.** The missing/empty equality defect remains; current presence is owner-confirmed. | Validate password types before BCrypt; require an eligible user and nonblank strings for the master fallback; compare safely; retain ordinary password and SMS behavior. | 4–7 hours implementation/tests, plus 1–2 hours release verification | API code release; no migration, credential change, or frontend release |
| S0-A.2 / SEC-04 / P0 | **Confirmed and still present.** Raw signup parameters, Twilio objects and exceptions reach application diagnostics. | Delete parameter/object dumps; use fixed operation/outcome diagnostics; sanitize adjacent authentication exception boundaries; close two parameter-filter gaps. | 6–10 hours implementation/tests, plus 1–2 hours release verification | Separate API code release; reduced diagnostic detail, unchanged successful workflows |
| S0-A.3 / SEC-07 / P0 pending deployment verification | **Confirmed and still present in `insgt-order-archiver`.** Deployed revision and historical exposure remain unverified. | Allowlisted diagnostics only in notification/log/error-response paths; no email for expected client failures; one bounded notification attempt per unexpected failed invocation. | 8–14 hours implementation/tests/package verification, plus 1–3 hours release verification | Separate Lambda code release; no planned API Gateway/IAM/configuration changes |

Estimates are for one engineer, not measurements or delivery commitments. Approximately 3–5 engineer-days including review and release work; historical investigation is separate and not estimated without retention/access information.

**Recommended release sequence: S0-A.2 → S0-A.1 → S0-A.3.** The owner-confirmed presence resolves the review's current missing-configuration uncertainty; the logging statements are enabled by the source's default production logging configuration. No credential-content inference or independent inspection is needed. Stop that exposure first, then ship the guard promptly. Prepare and release the Lambda independently as soon as its deployment identity/package is established; a confirmed live token-disclosure issue can move it ahead of either Rails release. No hotfix requires another hotfix to be merged or deployed. Do not wait for a multi-day soak of one emergency patch before addressing the next.

Expected risk reduction: prevent future missing/blank master configuration from authenticating users; stop new credential-bearing signup/Twilio diagnostics; stop event/token/exception disclosure through archiver notifications and associated diagnostics. These changes do not revoke credentials already exposed or remove the shared master password.

Immediate precautions: preserve existing configuration; keep raw debug logging disabled; do not forward suspect support emails; preserve historical evidence under restricted access; identify release owners and deployment targets from non-secret inventory. No assumption of unauthorized access is justified by source inspection alone.

The owner needs to approve implementation of the three independently scoped patches. No further credential-presence decision is needed. Historical investigation access and any later credential resets, revocations, customer communications, or evidence disposal require separate decisions (K).

## B. Phase 0 discovery report

### Evidence conventions and boundaries

- **[V] Verified:** directly established from current source, configuration definitions, or read-only Git metadata; not proof of live deployment behavior.
- **[I] Inferred:** expected runtime behavior derived from source; not exercised in this planning session.
- **[U] Unverified:** deployment identity/revision, live service settings, operational activity, or historical exposure not established from repository access.
- **[C] Changed/corrected:** differs from the review's description, evidence confidence, or earlier documentation; does not necessarily mean source changed after review.
- **[O] Owner-confirmed:** the infrastructure statement above. Keep distinct from source verification.
- Effort, budgets, release observation intervals, and proposed behavior are recommendations/estimates.

Source references use these roots: `platform:` = `/workspace`; `api:` = `/workspace/apps/insgt-api`; `ops:` = `/workspace/apps/insgt-ops`; `app:` = `/workspace/apps/insgt-app`; `photographers:` = `/workspace/apps/insgt-photographers`; `archiver:` = `/workspace/functions/insgt-order-archiver`; `tour:` = `/workspace/apps/insgt-virtual-tour`. A reference ending `:46–73` identifies source lines, not a live environment. `gems:` below denotes installed source under `/home/vscode/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/3.4.0/gems/`.

Read applicable platform/API/caller `CLAUDE.md` files. No applicable `AGENTS.md` was found by the recursive instructions-file search. Applied repository skills: `platform:.claude/skills/architecture-planning/SKILL.md`, `.claude/skills/insgt-api/SKILL.md`, and `.claude/skills/ab-723-compliance/SKILL.md`. The user's explicit single-document, complete-planning assignment supersedes the architecture skill's intermediate discovery-file/STOP phases. No database population query was necessary: S0-A changes no schema or data classification. Bundle rules are preservation constraints, not proposed changes.

### Repository state

Read-only `git rev-parse HEAD`, `git --no-optional-locks status --short --branch`, and relevant `git log` commands established:

| Repository | HEAD | Branch/state at discovery |
|---|---|---|
| insgt-platform | `f5f1532035c7b2e82480eec68e75802f3dac8e64` | `docs/dependency-upgrade-slice-7`; existing untracked security review preserved |
| insgt-api | `2fcf30ecbfb6a10f351b74fa7b3fe98889a00033` | `master`, clean, two commits ahead of local `origin/master` tracking ref |
| insgt-order-archiver | `98167ec038a67aba211544f8cb8dce513b6ca23a` | `main`, clean |
| insgt-ops | `002db889990cd8c81c765eda6f928d3c6e76079e` | `chore/dependency-upgrade-slice-7`, clean |
| insgt-app | `a98e99a8f3ea48b3ba3b5ef2e2c0986911abe9ff` | `main`; pre-existing modified `package-lock.json` |
| insgt-photographers | `d9c10b342d1bd83f20558d35f1670f67c3d7b413` | `main`, clean |
| insgt-virtual-tour | `7a319dd498265ad1a2b7f03c194af1e7f343ccc8` | `main`, clean; inspected historical host reference |

Other existing changes noticed in the inventory: `apps/insgt-disclosure-gallery/package-lock.json`; `functions/insgt-raw-archiver/README.md` and `package-lock.json`. They are outside S0-A and untouched. No existing changes overlap proposed API or order-archiver files. During the final status check, a separate untracked `docs/plans/dependency-upgrade-slice-7.md` appeared from concurrent work; it was not created, edited, or inspected for this assignment. Root Git status does not report application changes: this is a polyrepo shell (`platform:CLAUDE.md:9–17`).

The requested plan path was absent before creation; `docs/plans/` is the established location. The existing untracked `docs/architecture/reviews/2026-12-17-security-architecture-proposal-review.md` is the adversarial review, not a plan to overwrite.

`git -C apps/insgt-api diff --stat 2fcf30ec --` returned empty: **no tracked difference from the original review revision**. Relevant API history includes password limits `927b1fa9`, SMS limits `8fbf4e64`, and malformed-phone handling `dac1ffd2` (2026-11-18); all precede the review. Archiver history includes runtime logging `e30e86d` (2026-10-27), API hostname change `6a506c4` (2026-10-24), and debug-log commenting `13b3849` (2025-12-23). The review does not pin an archiver SHA, so a byte-for-byte comparison to its inspected Lambda cannot be asserted.

### Finding verification and corrections to the review

| Finding | Independent source evidence | Conclusion / difference |
|---|---|---|
| SEC-02 | `api:app/controllers/sessions_controller.rb:46–73,137–161` | [V] Unguarded equality and unwired `require_params` remain. [O/C] Presence in **all** deployment environments is now settled; do not retain the review's Las Vegas configuration uncertainty. [I] Missing/null password with missing configuration can match after ordinary password failure for a query-eligible user. |
| SEC-04 | `api:app/controllers/accounts_controller.rb:152–175`; `api:lib/auth.rb:22–65`; production logger at `api:config/environments/production.rb:51–61` | [V] Confirmed. [C] The review called this P1; this assignment prioritizes it P0. The `MarketingSource#inspect` line is not itself established to contain passwords and production AR inspection is ID-only (`production.rb:94–95`); raw parameter/options lines conclusively expose credentials. |
| SEC-07 | `archiver:handler.js:184–207,421–449`; `archiver:serverless.yml:74–93` | [V] Confirmed. Exact event serialization is now cited at line **205**, SendGrid text/HTML at **436–437**, raw SendGrid error body at **445**. [C] Downstream failures attempt notifications in both `getResources` and the outer catch; actual delivery is unreliable because promises are not awaited. The review's one-email-per-request description is incomplete. |
| Archiver credential identity | `ops:src/app/raw-photos/store/raw-photo.service.ts:53–62`; `ops:src/app/shared/api/api.service.ts:154–167`; `api:app/models/concerns/order_zip.rb:11–22,100–134` | [C] Both administrative user JWTs and the SSM service token can reach the event. The downstream manifest endpoint checks the **SSM token by substring**, not ordinary JWT role authorization. Forwarding an ops JWT does not establish successful downstream authentication. |
| JWT lifetime/revocation | `api:app/controllers/sessions_controller.rb:129–135`; `api:app/controllers/users_controller.rb:193–198`; `api:app/models/user.rb:118–124,272–273`; `api:lib/app_jwt.rb:24–29` | [V] Issued session payloads lack `exp`. Per-user `version` participates in the signing secret, despite the stale comment suggesting it is a token claim. Reset completion increments version; ordinary login explicitly skips increment. |
| Existing tests/documentation | `api:spec/support/auth_helpers.rb:3–14`; `api:CLAUDE.md:158`; tracked-file inventory | [C] A shared JWT request helper exists despite CLAUDE's stale “no shared helper” note. No current `spec/models/order_zip_spec.rb` is tracked despite the bundle skill citing it. Do not claim those missing archive tests passed. |

### Authentication and caller map

[V] Password login is `POST /sessions`, with top-level `username` and `password`; `create_params` treats username as username/email and derives phone digits. It assumes username is a string. The query requires an active user and active user-type email even for username/phone matching, with active phone rows whenever the identifier yields any phone digits. This also affects digit-containing usernames/emails, not just phone-number login. It does not require an active account membership or check system roles at login (`api:app/controllers/sessions_controller.rb:47–60,141–148`). Preserve those eligibility predicates; do not add a role/account gate or relax email/phone scoping.

[V] `User` uses `has_secure_password` (`api:app/models/user.rb:5`). Ordinary success clears reset metadata with `skip_version: true`; master success does not. Both call `current_user_and_jwt`, serialize user/accounts, and return the existing `sessions/create` view (`sessions_controller.rb:63–73,123–135`; `api:app/views/sessions/create.json.jbuilder:1–34`). No session establishment or JWT minting should occur on rejection.

[V] Passwordless SMS/call login has separate `verify`/`check_verify` actions and callbacks, not a blank-password convention in `create`. Stored active phone lookup occurs in `User.find_for_auth`; Twilio is sent the stored primary phone. `session_params` accepts sms/call and maps other channels to sms; the TOTP branches in `Auth` are not activated by a `totp` request through this controller (`sessions_controller.rb:30–39,75–97,189–227`; `api:app/models/user.rb:46–58`; `api:lib/auth.rb:47–55`). Do not accidentally enable TOTP or require a password on these actions.

[V] Admin, customer and photographer clients call the same password and SMS endpoints (`ops:src/app/sessions/store/session.service.ts:44–80`; `app:src/app/sessions/store/session.service.ts:26–58`; `photographers:src/app/sessions/store/session.service.ts:24–39`). Roles affect downstream access/UI, not a separate master-password implementation. Active system users with eligible identifiers use the same password path; service integrations can instead use stored tokens. No source evidence establishes every external integration's login practice.

`git grep -n -o ACCOUNT_PASSWORD` over non-secret tracked source found exactly these API consumers:

| Location | Purpose | S0-A treatment |
|---|---|---|
| `api:app/controllers/sessions_controller.rb:64` | Production master-password fallback | Guard it |
| `api:lib/tasks/cypress_users.rake:5–12,21–29` | Maintenance/test-user seeding reads the variable and uses it as an ordinary seeded password | Preserve; never execute during planning |

Cross-repository references were classified separately: `ops:cypress.config.ts:5–10,94–108` overlays test-user passwords from the environment; `.gitignore:50` documents exclusion; platform `bin/repomix-pack:294,328` mentions the variable in scanner comments; impersonation, dependency-slice and review documents discuss the workflow. `platform:docs/plans/impersonation.md:203–214` also records photographer Cypress dependence historically. Cypress environment files and `.env` files were excluded and not read; no assertion is made about their current contents. No other API worker/task consumer of `ACCOUNT_PASSWORD` was found.

A separate credential comparison exists in `OrdersController#gallery` (`api:app/controllers/orders_controller.rb:530–538`), discussed in J. It does not authenticate a user through `SessionsController` and is not silently included in S0-A.1.

### Logging, exceptions, tests and deployment evidence

[V] Rails is 8.1.4.1; BCrypt 3.1.22; Twilio Ruby 5.76.0; JWT 2.10.3; Honeybadger 6.10.0; Lograge 0.14.0 (`api:Gemfile.lock:26,65,111,246,266,279,379,543`); Ruby 3.4.13 (`api:Gemfile:4`). Installed gem source was read directly; Rails was not booted.

[V] Production logs to tagged STDOUT with a default INFO threshold. Lograge adds only time, not params. Existing filters cover password/confirmation, code, token, email and phone; they do not filter arbitrary strings already interpolated into log messages (`api:config/environments/production.rb:51–61`; `api:config/initializers/lograge.rb:1–6`; `api:config/initializers/filter_parameter_logging.rb:4–8`). [U] Actual log-level overrides, drains, retention and readership were not inspected.

[V] Honeybadger is configured for production errors, with Insights and logging breadcrumbs disabled; its default Authorization filter is intentionally retained (`api:config/honeybadger.yml:13–56`; `api:spec/config/honeybadger_spec.rb:49–97`). This is a partial mitigation, not a repair of STDOUT logging or arbitrary exception messages. Twilio client logging is optional (`gems:twilio-ruby-5.76.0/lib/twilio-ruby/rest/client.rb:20–29,92–106,121–124`); `Auth#initialize` supplies no logger (`api:lib/auth.rb:12–16`), and source search found no app Twilio logger configuration. Provider-side logging is [U]. No custom authentication logger or request-body telemetry configuration was found in the searched app/lib/config sources.

[V] RSpec/FactoryBot conventions exist; useful current coverage is `spec/requests/sessions_verify_spec.rb`, `password_rate_limit_spec.rb`, authorization/phone/email specs, and `spec/config/honeybadger_spec.rb`. The SMS suite mostly exercises parsing/rate limits with `Auth` mocked; it does not pin the master fallback or raw Twilio logging (`sessions_verify_spec.rb:5–24,28–89`). No current dedicated successful password-login/master-guard test or order-archiver test harness was found in the inventories.

**Existing test commands are not safe to run blindly.** `api:spec/support/stripe.rb:5–23` explicitly enables external HTTP and describes real-S3-dependent tests; dotenv loads in test (`api:Gemfile:44–48`); `rails_helper.rb:3–6,28–35` boots Rails before its production check and can prepare the database. Test delivery mode and fake Sidekiq are present (`config/environments/test.rb:52–55`; `spec/support/sidekiq.rb:3–8`) but do not establish complete isolation. No application tests were executed. G defines the required isolated verification setup.

[V] API release conventions merge reviewed work to `master` and push Heroku from the host; the runbook records `git push heroku master` and release identification (`platform:docs/runbooks/deploy-rails-upgrade-5b.md:77–79,383–384`). `api:Procfile:1–2` runs web and Sidekiq, with no release migration command. No tracked GitHub/GitLab/CircleCI/Jenkins pipeline or `bin/ci` was found in the API/order-archiver inventories; do not describe automated CI as already enforcing these checks.

[V] Archiver repository name is `insgt-order-archiver`; Serverless service name is `insight-order-archiver`. Source config declares Serverless 4, Node 22, `us-west-1`, dev/prod stages, HTTP REST `POST /zip`, no authorizer/private-key requirement/throttle/dedup declaration (`archiver:serverless.yml:1–33,74–96`). `package.json:6–8` contains a failing placeholder test script. Locked versions inspected: Axios 1.13.2, SendGrid mail/client/helpers 7.7.0, Archiver 7.0.1, Sharp 0.34.5, AWS SDK S3/lib-storage 3.957.0. `.tool-versions:1` pins local Node 22.23.4. Lockfile evidence: `archiver:package-lock.json:243,617,1595,1615,1626,2457,2505,3368`. These are lockfile/source facts, not deployed-version assertions.

### Deployment inventory and sequencing conflicts

| Environment/reference | What is established | Remaining release prerequisite |
|---|---|---|
| Primary `insgtapi`, `api.insightphotos.net`, historical `insgtapi.herokuapp.com` | [V] Allowed hosts (`api:config/application.rb:24–25`) and Heroku runbooks above; [O] credential present | Identify current deployed SHA/release using non-secret release metadata; do not equate local `master` or `origin/master` to production |
| Las Vegas / `insgtnvapi` | [V] Historical reference in `platform:docs/architecture/api-host-survey.md:219`; current searched API/tour/galleries source has no match | Establish whether active, retired, or separately maintained and identify its repository/release procedure; no renewed credential-presence question |
| Staging/additional deployments | [O] credential presence in all deployments; [U] names, code revisions, and existence of a production-isolated staging service | Enumerate from owner-maintained app inventory/release metadata; do not invent app names or copy production data/secrets |
| Future Render API | [V] Planned in `platform:docs/plans/secrets-hardening-plan.md:106–141`; not a verified current API deployment | Carry both API patches into the cutover revision; no migration implementation here |
| Archiver dev/prod | [V] Declared stages and documented endpoints/log-group links (`archiver:README.md:9–19`), not live attestation | Establish target stack/function/integration revision and current architecture/alias routing before deployment |

**The Lambda dev stage is not an isolated test environment:** dev and prod name the same S3 bucket, source bucket and notification-secret/support destinations in source (`archiver:serverless.yml:9–28`). Do not use `serverless dev`, `invoke local` with inherited credentials, or the dev endpoint as a safety shortcut. Ops' dev zip endpoint also differs from this README (`ops:src/environments/environment.ts:27–28`; `archiver:README.md:15–18`). Production caller mapping must be verified operationally before a release, without invoking it in this session.

Existing-plan interactions:

- **Impersonation:** preserve the master fallback until audited replacement and Cypress migration. Do not consolidate JWT issuance or add claims here. Rebase its future removal on the guarded code; remove the branch before any future variable retirement on every instance (`platform:docs/plans/impersonation.md:151–162,203–214,239–258`).
- **Secrets migration:** Phase 4 step 5 removes migrated plaintext variables. S0-A must precede that step for this credential; the future loader must provide the same runtime input before authentication executes. Absence must disable only the master fallback, not normal login or application boot (`platform:docs/plans/secrets-hardening-plan.md:106–122`). Do not rotate/migrate/unset anything now.
- **Render:** no Heroku-specific dependency is introduced. Carry source fixes to every new instance before traffic cutover; migration rollback images must retain them. No standalone API Render migration file was found by the documentation filename inventory; the secrets plan and hosting survey are the available sequencing references, not a completed migration runbook.
- **Other work:** ops dependency slice 7 is a separate frontend release. Preserve its branch/lockfiles and Cypress configuration. Hotfixes require no Angular change, upgrade, or co-deploy.

Discovery commands actually executed were filesystem/source reads (`rg`, `nl`, bounded `sed`, Python file reads), read-only Git status/history/diff/inventory commands, and public vendor-document lookups. No `rails`, `rspec`, `npm`, `serverless`, AWS, Heroku, production HTTP, credential-store, log-tail, or mailbox command was executed. All commands in C–H are **proposed future verification/release commands**, gated as stated.

## C. S0-A.1 — Master password authentication guard

### 1. Verified current behavior

[V] `create` attempts ordinary authentication, then compares the submitted value directly to `ENV['ACCOUNT_PASSWORD']` (`api:app/controllers/sessions_controller.rb:63–68`). Missing and null parameters are Ruby `nil`; equal empty or whitespace strings also compare equal. [I] For an eligible user whose ordinary password does not match, these equalities issue that user's JWT. A nonexistent/ineligible user is different: the same equality can call `current_user_and_jwt(nil)` and raise instead of issuing a token (`:123–130`). Reject that path safely too.

Installed BCrypt accepts objects responding to `to_s` and converts them (`gems:bcrypt-3.1.22/lib/bcrypt/engine.rb:55–76,103–105`); Rails delegates authentication to it (`gems:activemodel-8.1.4.1/lib/active_model/secure_password.rb:223–234`). Non-string JSON passwords are not reliably rejected today: some can authenticate against their string representation; parameter objects can also raise. Do not rely on BCrypt for request type validation.

### 2. Root cause

The fallback mistakes equality for proof that both operands are credentials. There is no master-value presence/type gate and no user-presence gate on that fallback. `require_params` is unused and would return a different 400 contract; it also calls `create_params` before protecting malformed usernames (`sessions_controller.rb:141–161`).

### 3. Exact files and methods affected

Only production file: `api:app/controllers/sessions_controller.rb`; methods `create`, `user_not_authenticated?`, and a small new private `master_password_authenticated?` predicate. New request specs listed in F/G. No model, route, JWT issuer, credential loader, or environment change.

### 4. Proposed minimal correction

Read the submitted password once. Reject non-strings before BCrypt using the existing 422 `Not authenticated` response. Preserve the existing eligible-user query. An absent query result must return that same 422, even with a valid master password. Keep ordinary authentication first. Only its failure can reach a master predicate requiring both values to be strings, validly encoded, and nonblank. Do not call `to_s`, `strip`, `downcase`, Unicode normalization, or truncate either password.

Blank checking applies to the **master fallback**. Preserve ordinary string-password verification as it currently works, including exact leading/trailing spaces and any legacy whitespace-only ordinary password whose stored hash genuinely matches. The matrix below assumes a normal, nonblank ordinary password except where explicitly noted; it tests rejection of master authentication, not a new ordinary-password policy.

### 5. Proposed authentication matrix

All password rows use a valid string identifier resolving to an eligible synthetic user, absent rate limiting, and a nonmatching ordinary password unless stated. Before behavior is [I] from the inspected source, not a production probe. `200/token` means the existing response view; `422/auth` means `{ "errors": "Not authenticated" }`, no token/session.

| Submitted credential | Master configuration | Before | After |
|---|---|---|---|
| Missing | Missing | 200/token through `nil == nil` | 422/auth |
| JSON null | Missing | 200/token through `nil == nil` | 422/auth |
| Empty string | Empty string | 200/token | 422/auth |
| Same whitespace-only string | Same whitespace-only string | 200/token | 422/auth |
| Different whitespace-only strings | Whitespace-only string | 422/auth | 422/auth |
| Missing/null | Valid nonblank string | 422/auth | 422/auth |
| Empty string | Valid nonblank string | 422/auth | 422/auth |
| Whitespace only | Valid nonblank string | 422/auth | 422/auth |
| Nonblank incorrect string | Missing/empty/whitespace | 422/auth | 422/auth |
| Number, boolean, array, object | Valid nonblank string | No reliable type contract; BCrypt can coerce or raise | 422/auth before BCrypt/comparison |
| Incorrect ordinary and master password | Valid nonblank string | 422/auth | 422/auth |
| Valid ordinary password | Missing | 200/token | 200/token; reset metadata cleared, version unchanged |
| Valid ordinary password | Empty | 200/token | Same |
| Valid ordinary password | Whitespace only | 200/token | Same |
| Valid ordinary password | Valid master string | 200/token | Same; master predicate unnecessary |
| Exact valid master password | Same valid master string | 200/token | 200/token; existing reset-metadata behavior retained |
| Nonblank master with leading/trailing spaces, exact bytes | Same exact value | 200/token | 200/token; no trimming |
| Trimmed/normalized variant of master | Different exact value | 422/auth | 422/auth |
| Legacy whitespace-only **ordinary** password, stored hash matches | Any | 200/token ordinarily | 200/token ordinarily; never master acceptance |
| Valid master, user absent/deleted or lacks query-required active email/phone | Valid master | Can enter nil-user failure/500, no legitimate token | 422/auth; no broader user lookup |
| Valid ordinary/master; active user with no active account membership | Valid configuration as applicable | Login not blocked by a membership predicate | Preserve current login; downstream permissions unchanged |
| Missing/invalid encoded string at master predicate boundary | Any | May raise at comparison-adjacent operations | Master predicate false, no comparison; malformed transport itself may be rejected before controller |
| Valid SMS/call initiation | Any | 200 `{}` on successful mocked provider send | Same; no password prerequisite |
| Valid SMS/call verification | Any | 200/token on approved check | Same |
| Invalid SMS/call code | Any | 400 `{errors: 'Not able to verify code.'}` | Same |
| Unknown phone on send / check | Any | 401/auth on send; 422/auth on check | Same |
| Missing SMS fields / unparsable phone | Any | 400 with existing fixed validation message | Same |
| Rate limit exceeded | Any | 429 existing message | Same; invalid-password requests still count |

The ordinary-password exception above is deliberate scope control, not permission to authenticate through a blank master value. Missing/null/non-string passwords are always rejected in `create`; strings reach ordinary BCrypt unchanged. An HTTP request whose username has an unsupported type may still encounter the existing `create_params` defect; broader identifier validation is documented in J.

### 6. Proposed method/conditional changes

1. In `create`, capture `submitted_password`; return `render_not_authenticated` unless it is a `String`. Keep rate-limit callbacks ahead of the action.
2. Run the existing query without changing joins/predicates. Return `render_not_authenticated` when `user.blank?`.
3. Pass the captured string to `user_not_authenticated?`, replacing its repeated `create_params[:password]` read; preserve ordinary `authenticate` behavior.
4. Replace the fallback equality with `master_password_authenticated?(submitted_password)`. Read `ENV['ACCOUNT_PASSWORD']` only inside that predicate, once per fallback attempt; do not cache it at boot or introduce a fail-on-missing initializer.
5. Predicate order: submitted type/encoding/nonblank → configured type/encoding/nonblank → timing-safe comparison. Prefer `ActiveSupport::SecurityUtils.secure_compare` on SHA-256 digests of the two **unchanged** strings, using Ruby's existing `Digest::SHA256`. This makes comparison operands fixed-length without changing password bytes or introducing a stored/replacement secret. Require the existing library explicitly if needed; no gem addition.
6. Keep ordinary success's `clear_password_reset!(skip_version: true)` and both existing success-render paths intact. Do not wire, rename, or clean up the unused parameter callbacks in this patch.

Installed `secure_compare` checks byte lengths before fixed-length comparison (`gems:activesupport-8.1.4.1/lib/active_support/security_utils.rb:5–35`). It is unsuitable for nil/non-string operands and does not by itself reject blank strings. Direct string comparison is content-safe at equal lengths but reveals length mismatch; fixed-length digests avoid that comparator distinction. This does not claim the entire login action is constant-time. [Rails SecurityUtils documentation](https://api.rubyonrails.org/v8.1.0/classes/ActiveSupport/SecurityUtils.html).

### 7. Alternatives considered

- Direct `secure_compare` after identical guards: smaller, fixes bypass; retains length distinction. Digest operands are a small standard-library refinement, not a new authentication architecture.
- Wire `require_params`: rejected because it alters status/validation behavior and is unnecessary to protect the fallback; never apply it to SMS.
- Remove the master branch, fail application boot on missing configuration, replace the secret, or implement impersonation: rejected for this scope and availability requirements.

### 8. Regression risks

Accidentally changing query eligibility, ordinary reset-token clearing, role serialization, string bytes, or SMS callbacks would break legitimate flows. Rejecting numeric passwords intentionally removes BCrypt coercion; clients already submit string passwords. An inactive user's valid master must not trigger a new unscoped lookup. Do not increment user version or invalidate existing JWTs. A digest mismatch must reject without exposing operands or digests in diagnostics.

### 9. Exact proposed tests

New `spec/requests/sessions_create_spec.rb`: every password row above; distinct username/email/phone identifiers; absent/deleted user, deleted email and phone; active customer/admin/photographer/system-owner/system-user fixtures; active user without active team; leading/trailing spaces, Unicode nonblank passwords and differing lengths; ordinary reset clearing vs master preservation; token signature/subject and current response keys; no JWT encode, user session response, or reset mutation on failure. Use eligible active email fixtures and active phone fixtures when the identifier contains digits (including common sequenced factory emails), so a test cannot pass merely because the user was never found. Assert the expected query-eligible user exists before testing the credential branch.

New `spec/requests/sessions_authentication_compatibility_spec.rb`: successful and failed SMS/call checks with `Auth` mocked, master configuration varied independently, no password needed, original parameter/rate-limit semantics, existing JWTs still usable. Preserve existing `sessions_verify_spec.rb` and `password_rate_limit_spec.rb` unchanged.

Use only synthetic credentials. Prefer per-example RSpec stubs for `ENV.[]` on **only** `ACCOUNT_PASSWORD`; normal RSpec cleanup restores the method even on failures. All test processes start with synthetic configuration, so no real value is saved/read to restore. For a literal absent-variable case, use a disposable child test process whose synthetic key is absent from launch; its exit discards its environment. Run these examples serially within each process; process-based parallel workers have separate environments and databases. Do not use thread-parallel global ENV/logger stubs or mutate the shared developer/production environment.

### 10. Proposed local verification commands

Only after the isolated setup in G, from `apps/insgt-api` in the disposable test checkout:

```bash
bundle exec rspec spec/requests/sessions_create_spec.rb spec/requests/sessions_authentication_compatibility_spec.rb spec/requests/sessions_verify_spec.rb spec/requests/password_rate_limit_spec.rb
ruby -c app/controllers/sessions_controller.rb
git diff --check
```

These commands were not executed. No test requires the actual master password, Twilio, SMTP, AWS, RedisCloud, or a production/restored-customer database.

### 11. Deployment procedure

Use the separate API branch/release procedure in H. Cover every active deployment in B, including any Las Vegas or staging instance identified by the release inventory. Preserve the variable everywhere. Rebuild/restart all web instances on the corrected revision; verify no old image remains eligible for traffic or autoscaling. Workers share the release but need no job migration. No maintenance mode or database migration is expected for this code-only patch.

**Configuration presence process:** for this release, record the owner's dated all-environment attestation in the release checklist. That is sufficient; no command, console access, credential fetch, presence probe, or further owner confirmation is requested. For a future environment outside that attestation, use the operator's secret-blind deployment inventory/control-plane presence indicator if one exists; record only the variable name and configured status. If the platform offers no value-free presence indicator, use its provisioning attestation rather than `config:get`, config dumps, or a client-side filtered secret fetch. Nonblank behavior is proved with synthetic local configuration, not by inspecting this credential. This future procedure does not reopen the settled current fact.

### 12. Post-deployment verification

Record deployed SHA/release and instance replacement using release metadata. With release approval, use a designated synthetic account to check ordinary login and the existing response shape through the normal UI, and observe routine SMS success without triggering real SMS in this planning assignment. Any later synthetic SMS test must use a provider test facility or be separately authorized. Owner-operated master-workflow smoke may use the existing workflow without disclosing its credential to an agent/log/terminal; source/local tests establish the guard without needing the production value. Do not unset production configuration to exercise negative cases. Review only aggregate status/error signals and secret-free release evidence (H).

### 13. Secure rollback / forward fix

No safe rollback to the original vulnerable conditional. If legitimate login regresses, stop promotion and forward-fix the query/typing/success path while retaining nonblank/type/user gates. Emergency containment may deploy a reviewed code-only patch that makes the **master fallback** always false while retaining normal password and SMS authentication; leave the environment variable unchanged. Support “view as” and master-dependent Cypress runs are temporarily unavailable in that containment mode. Prefer immediate forward repair over disabling the fallback unless required to preserve secure normal authentication. Never compensate with a fallback constant, broader query, or relaxed guard.

### 14. Acceptance criteria

All guard matrix cases pass; normal customer/admin/photographer and SMS/call flows retain semantics; eligible master login still succeeds; missing users never mint tokens; failures never establish sessions; no credential/secret-loader/dependency/schema change; every active deployment receives the corrected code; recovery retains the guard. No claim that the shared-password architecture is now fully secure.

### 15. Estimated implementation effort

4–7 engineering hours, plus 1–2 hours per initial coordinated release/verification window. Additional deployment targets and test-isolation setup can extend the estimate; no historical incident investigation is included.

## D. S0-A.2 — Sensitive authentication logging

### 1. Verified current behavior

[V] Public signup calls `create_public_account_params`, which calls the marketing-source converter before account validation. Its first log therefore runs even without a marketing-source field; two later options dumps run when the source resolves (`api:app/controllers/accounts_controller.rb:72–78,152–175`). `Account.create_public` creates an account and first user/resources in a transaction, or returns validation errors (`api:app/models/account.rb:383–441`). Preserve this behavior and marketing attribution.

[V] `Auth#request_verify` logs a Twilio verification object and its status, or an inspected provider exception. `create_factor_uri` also inspects exceptions (`api:lib/auth.rb:22–65`). Rails parameter inspection directly interpolates its internal hash (`gems:actionpack-8.1.4.1/lib/action_controller/metal/strong_parameters.rb:1063–1065`). Twilio inspection serializes all stored properties, including destination, lookup and send attempts (`gems:twilio-ruby-5.76.0/lib/twilio-ruby/rest/verify/v2/service/verification.rb:221–237,370–372`). [Twilio 5.76.0 source](https://github.com/twilio/twilio-ruby/blob/5.76.0/lib/twilio-ruby/rest/verify/v2/service/verification.rb).

[V] Adjacent exception paths matter: `Auth#check_verify` does not rescue provider failures; Twilio errors build their messages from provider message/details/more-info, so Rails/error monitoring can receive those strings (`api:lib/auth.rb:47–55,132–138`; `gems:twilio-ruby-5.76.0/lib/twilio-ruby/framework/rest/error.rb:16–23,39–44`). Password-mail construction retries and then interpolates `e.inspect` into a new exception (`api:app/mailers/notifier.rb:20–48`). These are source-confirmed diagnostic sinks; whether particular production exceptions contained credentials is [U].

### 2. Root cause

Application code serializes unrestricted objects into messages before Rails filtering could help. Third-party exception messages and nested causes are another output channel. Lograge and parameter filters do not redact arbitrary message strings after interpolation. Provider logging/retention is a separate operational surface.

### 3. Exact files and methods affected

`app/controllers/accounts_controller.rb#convert_market_source_public_id_to_id`; `lib/auth.rb#request_verify`, `#check_verify`, `#create_factor_uri` and a small local sanitized exception type; `app/mailers/notifier.rb#send_reset_password_email` terminal rescue only; `config/initializers/filter_parameter_logging.rb`. Add dedicated specs, without changing existing tests or touching session authentication logic.

### 4. Proposed minimal correction

Delete the four registration logs. Replace Twilio dumps with fixed operation/outcome messages only where operationally useful. Remove the TOTP exception dump. At the two public verification helper boundaries, ensure unexpected propagated errors contain a fixed message and no raw original cause. Sanitize the password-mail construction failure's final exception without changing retry count or delivery logic. Add exact-key filtering for `username` and `scheduler`: password login can put an email/phone in `username`, and public registration's `scheduler` is an email (`sessions_controller.rb:141–145`; `api:app/models/account.rb:416–419`).

No new logger/framework, telemetry service, user identifier, phone hash, or Twilio SID is needed. Request IDs and fixed operation/outcome labels support correlation without retaining provider identifiers.

### 5. Current/proposed diagnostics and behavior matrix

| File and line | Current diagnostic | Sensitive information risk | Proposed replacement or removal | Justification |
|---|---|---|---|---|
| `api:app/controllers/accounts_controller.rb:163` | Raw `params.require(:account).inspect` | Password, confirmation, email, phone, all extra input | Delete | Unnecessary debug dump before validation |
| Same file `:167` | `marketing_source.inspect` | Model object; production ID-only inspection limits current contents | Delete | No required operational signal; removes the adjacent dump |
| Same file `:171` | Permitted `options.inspect` | Strong parameters still contain password/email/phone | Delete | Permitting fields does not redact them |
| Same file `:175` | Options after attribution | Same credentials plus attribution free text | Delete | Preserve attribution assignment, remove output only |
| `api:lib/auth.rb:34` | `check.inspect` | Destination, provider metadata, lookup, attempts | Delete | No raw Twilio objects |
| Same file `:35` | Unrestricted `check.status` | Provider-controlled string; SID absent here and unnecessary | Fixed `auth.request_verify` + `accepted` or `canceled` derived from current boolean result | Useful outcome without serializing status |
| Same file `:38` | `e.inspect` for `RestError` | Provider message/details can include submitted data | Fixed `auth.request_verify` + `provider_error` | Preserve rescue's false result; no raw exception/code/SID |
| Same file `:65` | `e.inspect` for factor creation failure | Exception/provider data; no external caller found in current source | Fixed `auth.create_factor_uri` + `failed`, or delete if redundant | Directly adjacent unsafe sink; keep nil return |
| Same file `:47–55,132–138` | Provider exception escapes check | Framework exception logs/notices can serialize its message/cause | Local fixed-message `Auth::VerificationError`, `cause: nil` | Keep unexpected failure as 500, remove diagnostic payload |
| Same file `:22–39` non-`RestError` failure | Unexpected exception escapes send helper | Same exception-message/cause risk | Same fixed-message boundary after existing `RestError` rescue | Do not turn unexpected failures into success/false |
| `api:app/mailers/notifier.rb:42–48` | Final retry failure includes `e.inspect` | Password-mail construction exception can include recipient/request details | Fixed RuntimeError message plus internal retry count, `cause: nil` | Preserve retry/error behavior without chained raw cause |
| `api:config/initializers/filter_parameter_logging.rb:4–8` | Standard structured request filtering | `username` and email-valued `scheduler` are not covered | Add an exact leaf-key regex for `username`/`scheduler` | Small adjacent gap; avoid masking unrelated `scheduler_id` fields |

| Workflow/outcome | Expected application behavior after patch | Diagnostic behavior |
|---|---|---|
| Valid public signup | Existing 200 account response and persisted associations/attribution | Existing request/status summary; no parameter dump |
| Existing validation/duplicate rejection | Existing 422 `errors` response and transaction behavior | Summary only; no input serialization |
| Missing required account envelope | Existing Rails 400 behavior | Filtered request metadata, no new raw logging |
| SMS/call send accepted/canceled | Existing true/false result; controller 200/400 respectively | Fixed accepted/canceled label |
| SMS send `Twilio::REST::RestError` | Existing false result and 400 response | Fixed provider-error label |
| Check approved / not approved | Existing JWT success / 400 rejection | No added credential-bearing output |
| Unexpected send/check exception | Existing server-failure semantics, not converted to successful verification | Fixed safe exception; no sensitive cause chain |
| Factor-URI failure | Existing nil result | Fixed outcome only |
| Password-mail construction retry exhaustion | Existing RuntimeError failure and retry count | Fixed message; no inspected exception/cause |

### 6. Proposed method/conditional changes

- Delete the four `Rails.logger.info` calls in the converter, leaving its query, early returns, and option assignments unchanged.
- In `request_verify`, derive the fixed result label from the **existing** `check.status != 'canceled'` predicate; do not change the handling of unusual provider statuses. Retain the current `RestError` rescue returning false. A subsequent `StandardError` rescue should re-raise a local `Auth::VerificationError` with a static operation-specific message and `cause: nil`, retaining unexpected-failure status semantics.
- At `check_verify`'s public boundary, convert propagated `StandardError` to the same safe exception class with a fixed check-failure message and no cause. Do not rescue it in the controller as a successful or expected-code failure. This covers both the currently used sms/call helper and the existing internal TOTP branch without enabling a new endpoint.
- In `create_factor_uri`'s existing rescue, replace/remove the inspected output; keep nil return. No changes to factor creation/selection logic.
- In the password-mail method's terminal raise, preserve RuntimeError and internal attempt count but remove `e.inspect` and explicitly suppress the original cause. Do not change the broad existing rescue, retry timing, account lookup, recipients, reset tokens, or SMTP settings in this slice.
- Append an exact case-insensitive leaf-key filter for `username` and `scheduler` to the existing list. Keep existing filters and Honeybadger defaults. Check camelCase/snake_case and nested request payloads; existing substring filters already cover password confirmation and phone variants.

Do not log `check.sid`, service/account SIDs, destinations, code values, TOTP material, headers, cookies, JWTs, API credentials, request bodies, or provider error details. Fixed outcomes are sufficient; no arbitrary sanitized-looking provider string is forwarded. Never retain a raw exception as the `cause` of the newly sanitized error.

### 7. Alternatives considered

Deleting all Twilio logs would be safe but loses the existing send outcome; retain only fixed outcomes. Serializing then redacting objects is rejected because nested/new provider fields are difficult to bound. Adding filters alone is insufficient. Changing provider failures from 500 to 400 would change error semantics and hide outages; keep their existing distinction. No broader exception framework or global logger interception is proposed.

### 8. Regression risks

Support loses free-form provider detail and verification SIDs; use the existing Twilio console under appropriate operational access when investigation is authorized. Unexpected errors acquire a new safe class/message in monitoring, so account for changed grouping. Catching exceptions must never return true or mint a JWT. Registration attribution, validation, and password-mail retries must be tested for unchanged behavior. Exact-key filtering reduces request diagnostic detail only for the two sensitive identifier fields.

The scope is the named application diagnostics and reachable authentication boundaries. It is not a claim that debug-level SQL/ActionMailer output, platform access logging, every mail transport exception, or provider-managed telemetry is universally sanitized. Keep production debug dumps disabled; audit those other surfaces separately if operational evidence requires it.

### 9. Exact proposed tests

- New `spec/requests/accounts_auth_logging_spec.rb`: successful signup with no marketing source, valid source, and “other” attribution; duplicate email/phone, invalid phone, validation rejection, missing envelope; correct response/persistence/attribution with no sensitive log sentinels. Use synthetic factories and deterministic stubs for unrelated external callbacks.
- New `spec/lib/auth_logging_spec.rb`: exercise real `Auth` methods with an injected/stubbed Twilio client chain. Success, canceled/other status, `RestError`, transport/internal exceptions, approved/rejected check, absent phone, and factor-URI exception. Provider objects/errors contain distinct sentinels in message/details/lookup/attempts; assert outputs are safe and original returns/errors retained.
- New `spec/requests/sessions_logging_spec.rb`: send/check route behavior with the real helper and mocked provider; failure logging/exception handling, successful verification, no password/code/phone/username sentinel in captured request diagnostics. Independent of S0-A.1; do not edit `sessions_controller.rb` here.
- New `spec/mailers/notifier_auth_logging_spec.rb`: exhaust the existing construction retries with a synthetic sensitive exception, stub sleeps and mail delivery, assert safe terminal message/no cause and unchanged retry count. Keep normal reset-email construction behavior; no real deliveries.
- New `spec/config/auth_parameter_filtering_spec.rb`: apply the effective filter list to nested snake_case/camelCase synthetic signup/session payloads; passwords, confirmations, email, phone, code, username and scheduler-email are absent; non-sensitive routing/operation fields remain.

Use unique per-case synthetic password, confirmation, email, reserved-range phone, verification-code and provider-metadata sentinels. For a successful signup, confirmation must equal the synthetic password; use the distinct confirmation sentinel in a failed-confirmation case, so success tests do not accidentally exercise only validation rejection. Capture `Rails.logger`/controller logs with a temporary tagged logger writing to `StringIO`, restore all references in `ensure`, and capture stdout/stderr for direct output. Match production INFO request logging; separately capture the changed helper's emitted messages at all severities. Exclude unrelated SQL debug instrumentation by selecting the logger/level under test, not by removing sentinel matches from captured output. Assert absence by sentinel inclusion checks, not complete log-format snapshots.

For error-report integration, build a Honeybadger notice locally with the null backend and a safe application backtrace, then assert sentinels are absent from message/cause fields as well as request metadata. Do not transmit a notice. A test that merely greps source is not sufficient. At least one regression should fail against the old signup dump and one against the old Twilio/exception output, using only offline synthetic input.

### 10. Proposed local verification commands

After G's isolation prerequisites, from the isolated API checkout:

```bash
bundle exec rspec spec/requests/accounts_auth_logging_spec.rb spec/lib/auth_logging_spec.rb spec/requests/sessions_logging_spec.rb spec/mailers/notifier_auth_logging_spec.rb spec/config/auth_parameter_filtering_spec.rb spec/requests/sessions_verify_spec.rb spec/requests/password_rate_limit_spec.rb spec/config/honeybadger_spec.rb
ruby -c app/controllers/accounts_controller.rb
ruby -c lib/auth.rb
ruby -c app/mailers/notifier.rb
ruby -c config/initializers/filter_parameter_logging.rb
git diff --check
```

Run affected existing account/user creation and primary-email/phone specs listed in G after the same isolation gate. None of these commands ran during planning.

### 11. Deployment procedure

Separate API release/PR, no reliance on S0-A.1. Deploy to every active API environment; allow the initializer change to take effect through process replacement. No credential rotation, drain configuration, or retention change accompanies the code release. Record the time each old process stopped emitting logs; rolling deployment overlap remains potentially exposed until the last old instance drains.

### 12. Post-deployment verification

Verify release SHA and absence of old instances. Use an approved synthetic signup in an appropriate environment only after outbound behavior is controlled, and check its request ID/status against the fixed diagnostic format. Do not insert real credentials into diagnostic tests or broaden log access. Prefer aggregate registration/SMS status/exception counts and ordinary successful workflow observation. Prove provider failures locally; do not induce live Twilio errors or send SMS/email to test this release. Historical log inspection belongs solely to I.

### 13. Secure rollback / forward fix

If support loses necessary visibility, add only an explicitly reviewed fixed category or safe numeric metric; do not restore dumps, provider messages, SIDs by default, or original exception causes. If filtering masks a necessary unrelated key, narrow the exact-key filter while preserving username/scheduler-email masking. If the safe exception wrapper changes a legitimate return path, forward-fix its rescue placement while keeping messages/causes safe. A safe recovery artifact can remove all affected diagnostics while preserving business logic. A full old-release rollback is not acceptable without reapplying the redaction patch.

### 14. Acceptance criteria

Sentinels are absent from every affected diagnostic sink in success, rejection, validation and exception tests; provider calls are mocked and external requests blocked; registrations, attribution and verification outcomes remain unchanged; safe outcome/request correlation remains; no new logging dependency, credential change or production investigation occurs. Future exposure remediation and historical incident response remain separate.

### 15. Estimated implementation effort

6–10 engineering hours plus 1–2 hours initial release verification. The estimate includes adjacent exception-boundary and filter tests; it excludes historic-log investigation and broader unrelated logging remediation.

## E. S0-A.3 — Lambda error email credential exposure

### 1. Verified current behavior

[V] `zip` parses the JSON body, fetches an API file manifest, reuses an existing versioned ZIP or streams files through Sharp/Archiver into S3, and returns a signed URL (`archiver:handler.js:33–150,158–174,214–409`). The signed-URL expiry is 604800 seconds (`:173`); successful response shape is 200 `{url}` with the existing CORS header. These business behaviors stay unchanged.

[V] Exposure paths are broader than a single event serialization:

| Path | Current behavior/evidence | Security consequence |
|---|---|---|
| Manifest API failure | `handler.js:200–206` takes response/error messages, concatenates caller fields and `JSON.stringify(event)`, sends email, then throws | Headers, bodies, query strings and caller data enter text and HTML; Axios metadata may enter messages |
| Outer catch | `:137–147` sends error name/message/stack and reflects message in a 500 response; development also returns stack | Second notification attempt; exception data in email/HTTP diagnostics |
| Upload/archive failure | `:95–105,125–134` builds detailed exception text and sends message/stack; 400 response includes error message | File paths, signed links or nested provider details can enter diagnostics |
| SendGrid failure | `:421–449` fetches the key, starts an unawaited async send, logs `error.response.body` | Provider response can echo sensitive submitted content into application CloudWatch logs |
| SSM/notification setup failure | `:421–430`, invoked without await at `:132,140,205` | Rejected promise can escape the intended error handling; runtime may log raw failure |
| Invalid JSON body | `:451–460`, returned through `renderErrorPage` at `:411–418` | Parser message may echo a body fragment into an error response |
| Debug examples | Commented event/params/resources/error logs throughout the handler; active cold-start output at `:2` | Commented logs are not executing; do not re-enable them. Node version alone is safe |

No API Gateway authorizer or rate limiting is declared at the HTTP event (`serverless.yml:79–83`); live gateway controls are [U]. This does not mean the archive succeeds without authorization: downstream access is a separate check.

Caller trace:

- **Ops direct call:** `src/app/orders/raw-photos/order-raw-photos.component.ts:73` calls `RawPhotoService#downloadZipUrl`; that method sends `{orderId}` directly to `env.aws.zipEndpoint` with the current Bearer JWT (`ops:src/app/raw-photos/store/raw-photo.service.ts:53–62`; `shared/api/api.service.ts:154–167`). Its production endpoint matches the order-archiver README (`ops:src/environments/environment.prod.ts:22`; `archiver:README.md:9–12`). The raw-photos naming is not evidence this is the separate raw-archiver function.
- **Customer and standard ops download:** API polling through `orders/:token/download_zip_url` (`app:src/app/orders/store/order.service.ts:42–47`; `ops:src/app/orders/store/services/order.service.ts:37–41`) reaches `OrderZip#zip_file_status`, then `ZipRefreshWorker`, then `refresh_zip_file` (`api:app/controllers/orders_controller.rb:493–496`; `api:app/models/concerns/order_zip.rb:48–67,100–134`; `api:app/workers/zip_refresh_worker.rb:7–17`). Rails forwards the SSM service token. The runtime value of `ZIP_ORDER_ENDPOINT` was not inspected, so its deployment mapping remains [U].
- **Downstream manifest:** Lambda forwards only `Authorization`/`authorization` from `event.headers` (`handler.js:187–195`); Rails excludes `download_files` from normal JWT authentication and checks the configured SSM token with `include?` (`api:app/controllers/orders_controller.rb:6–8,479–487`; `api:app/models/concerns/order_zip.rb:11–22`). Thus user JWTs may be exposed on failed calls even when insufficient for this endpoint. Service-token exposure also matters, independently of JWT verification.
- Other out-of-workspace/internal callers cannot be enumerated from this checkout. No caller authorization/header semantics change is proposed.

### 2. Root cause

Diagnostics are assembled from entire request/exception objects rather than from a safe schema. HTML receives the same unrestricted message as text. Notification failures have another raw-output path, and overlapping catches can notify twice. The handler has no invocation-level notification discipline and no declared distributed notification budget.

### 3. Exact files and methods affected

Production change stays in `archiver:handler.js`: `zip(event, context)`, `getResources`, terminal upload/outer catches, `renderErrorPage`, `getParams`' invalid-JSON error message, `sendErrorNotification`, and small local diagnostic/classification helpers. No changes to resize/bundle selection/filename logic, API authorization, Serverless YAML, environment variables, IAM or downstream Rails source. Add tests, replace only the placeholder npm test script, and document the safe release/recovery commands in README.

### 4. Proposed minimal correction

Create a small diagnostic object by **explicit field selection**. No event, request, response, headers, params, URL, error object, error message/stack/cause or HTTP client config crosses that boundary. Emit the same safe object to application logs and plain-text notification content. Keep the fixed existing email subject and configured recipients. Remove the HTML part rather than trying to escape arbitrary input into it.

Select fixed error categories from the operation/branch and, for downstream failures, a validated integer status. Remove the notification from `getResources`; notify at exactly one terminal handling point. Expected request/4xx failures produce a safe log event and response but no email. Unexpected failures retain a single bounded notification attempt. Never email about an email failure.

### 5. Current/proposed notification fields and response matrix

| Field | Currently included | Proposed inclusion | Security reasoning |
|---|---|---|---|
| Full API Gateway event | Yes on API failure | Never | Includes arbitrary credentials and customer input |
| Authorization, cookies, API keys, headers | Via serialized event | Never | Credential-bearing; case-insensitive redaction is unnecessary when all headers are excluded |
| Request body/query/path parameters | Via event and interpolated order/size/bundle | Never | Caller-controlled, may contain PII, markup or secrets |
| Exception name/message/stack/cause | Yes in several catches | Never | Provider errors can contain request metadata and signed URLs |
| Downstream data/client config/response objects | Messages are used; SendGrid response body is logged | Never | Unbounded shape and echo risk |
| Lambda invocation ID | Not selected deliberately | Yes, from `context.awsRequestId`, UUID-shaped/bounded; omit if invalid/missing | Correlates with runtime logs without a customer identifier |
| API Gateway request ID | Only as part of event | Omit | Not necessary; avoid trusting caller-supplied request identifiers |
| Operation | Embedded in free-form strings | Yes: fixed enumeration such as `get_resources`, `upload_archive`, `handler`, `send_notification` | Identifies failing stage without caller values |
| Error category | Free-form text | Yes: fixed internal enumeration | Cannot inject markup or misleading multiline content |
| HTTP response status | Not consistently selected | Yes: internally chosen numeric 400/500 | Describes existing response contract |
| Downstream HTTP status | Not consistently selected | Optional integer in 100–599 only | Useful for client-vs-service classification; not a response body |
| Provider-specific error code | Can occur in raw errors | Omit initially | No operational requirement for arbitrary provider codes |
| Deployment stage/function name | Possibly in event/stack | Omit initially | Already known from log group and release record; avoids new configuration/input |
| Timestamp | Not deliberately structured | Yes: application-generated ISO UTC timestamp | Useful, not caller-controlled |
| Order ID, size, bundle | Explicitly interpolated | Omit | Not needed to correlate an invocation; order IDs reveal customer linkage |
| Email to/from/subject | Configured destination, fixed sender/subject | Preserve existing routing and constant subject; no event-derived metadata | Prevent recipient/subject manipulation |
| HTML, attachments, custom arguments/categories | HTML duplicates raw message; no explicit extra metadata | Text-only safe object; no extra metadata/attachments | Eliminates arbitrary markup and hidden diagnostic channels |
| AWS/SendGrid credentials | SendGrid key is fetched for delivery, not intentionally a field | Use only for the existing client operation; never serialize/hash/log it | Retain workflow without creating another secret output |

AWS documents `awsRequestId` as the invocation identifier and provides `getRemainingTimeInMillis()` on context. Only these narrow context properties are needed; do not log the context object. [Lambda context documentation](https://docs.aws.amazon.com/lambda/latest/dg/nodejs-context.html).

| Situation | Existing HTTP result | Proposed HTTP result | Proposed email/log behavior |
|---|---|---|---|
| Archive reused/generated | 200 `{url}` | Identical shape, CORS, signing/bundle behavior | No new success dump; URL only in intended response |
| Function disabled | 200 fixed disabled message | Same | No email |
| Missing body/order ID, invalid JSON | 400 `{error}` | Same status/key; fixed safe message, no parser input echo | No email; fixed validation category if logged |
| No files / no confirmed S3 files | 400 `{error}` with fixed messages | Same | No new email |
| Downstream API 400/401/403/404/422/429 or other 4xx | Outer handler currently returns 500 `{error}`; attempts two notifications | Preserve 500 and `error` key; safe fixed message | No email; safe downstream-client-failure log with numeric status |
| Downstream API 5xx / network error | 500 `{error}` | Same status/key; fixed safe message | One safe operational notification attempt and log |
| Upload/stream/archive failure handled by upload catch | 400 `{error}` | Same status/key; fixed safe upload message | One safe operational notification attempt and log |
| Unexpected internal exception | 500 `{error}` | Same status/key; generic fixed message | One safe notification attempt and log |
| Notification/SSM failure or insufficient remaining time | Can escape or fail after handler completion | Preserve original archive-error response | Safe notification-failure/skipped log; no recursive notification |

Do not remap downstream 401/403 into new client HTTP statuses in this hotfix. Dropping raw exception text and the development-only `stack` field is an intentional security change to diagnostic content, not a successful-response contract change.

### 6. Proposed method/conditional changes

1. Accept Lambda `context` as the second handler argument and derive only the bounded invocation ID and remaining-time budget. Missing optional context/event properties must not cause the diagnostic builder to throw.
2. Use fixed operation/category enums and an explicit constructor for the safe fields above. Never spread an event/error or run a generic recursive redactor. Unexpected enum values become a fixed `unknown` category, not their string representation.
3. In `getResources`, preserve the existing endpoint, query params and authorization forwarding. On failure, classify only a numeric HTTP status; throw a **new safe internal error** carrying only the fixed category/status needed by the outer handler. Do not retain the Axios error as a cause/config/response property. Remove its email side effect.
4. In upload and outer catches, build one safe diagnostic and pass it to the notification routine only for operational failures. Stream error callbacks can retain failure state internally but must not construct strings from raw `name/code/message/path/stack` for output. Remove high-risk commented dump examples in the touched error branches so they are not used as recovery instructions; no unrelated formatting cleanup.
5. Make `renderErrorPage` accept only internal fixed messages/categories. Replace JSON parser exception interpolation with a fixed invalid-parameters message. Preserve fixed existing no-files/missing-parameter messages, status codes and JSON shape. Never return raw downstream/exception text or stack.
6. Make `sendErrorNotification` fully awaited by its terminal caller. Wrap SSM lookup, payload validation, SendGrid setup and delivery in one safe local failure boundary. Preserve configured destination/constant subject; set `text` only from the safe diagnostic. Use no event-derived custom fields.
7. Bound notification work: recommended initial budgets are 1000 ms for the SSM call using an abort signal and 1000 ms for SendGrid's supported timeout; skip delivery and emit a safe log when fewer than 2500 ms remain. No application retry. SSM's signal must bound SDK retries as well; the installed HTTP handler options accept `abortSignal` (`archiver:node_modules/@smithy/types/dist-types/http.d.ts:106`). Use the existing SDK cancellation facility and `sgMail.setTimeout`, not an unobserved `Promise.race` leaving a rejection in the background. Treat timeout budgets as operational tuning values, not a claim about guaranteed network timing. Installed SendGrid 7.7.0 implements `setTimeout` (`archiver:node_modules/@sendgrid/mail/src/classes/mail-service.js:50–58`); [versioned SendGrid source](https://github.com/sendgrid/sendgrid-nodejs/blob/7.7.0/packages/mail/src/classes/mail-service.js).
8. Catch every notification failure, emit only a safe `notification_failed` category, and return without changing the archive response. Remove `console.error(error.response.body)`. Keep the safe Node-version cold-start line; never enable raw SDK/HTTP debug logging.

**Amplification boundary:** suppressing expected 4xx emails and eliminating duplicate sends reduces avoidable amplification. It does not bound emails across invocations, and malformed/missing authorization can currently cause downstream 5xx rather than 4xx. Repeated operational failures can still generate one email each. No current dedup store is declared; do not invent one. Gateway throttling, source authorization changes and a cross-invocation notification budget are separate follow-ups. They may affect ops direct callers, Rails jobs, and long archive requests; they must not delay credential exposure remediation.

### 7. Alternatives considered

Removing only `JSON.stringify(event)` leaves exception, HTML, error-response and SendGrid logging exposures. Turning all notification email off is a secure emergency fallback but not the preferred permanent behavior. A generic redaction library is unnecessary and unsafe against new object fields. A distributed limiter/new datastore or authorizer is larger than this independent code hotfix. Keep existing successful archive/authentication semantics while narrowing diagnostics.

### 8. Regression risks

Awaiting notification delivery can extend error-path latency; bound it, preserve the original response, and test timeout handling. Suppressed 4xx emails can hide service-token misconfiguration unless operators watch safe category counts. Packaging Sharp/AWS SDK incorrectly can break normal archives even when JS tests pass. Error categorization must not serialize unknown values. No changes to file mappings, compliance suffixes, watermark behavior, image resizing, version checks, S3 keys or signed-URL lifetime are authorized. Preserve all three allowed bundles and existing size defaults (`handler.js:20–31,250–305,467–477`).

### 9. Exact proposed tests

New `test/handler.test.cjs` using Node's built-in test runner; new `test/helpers/load-handler.cjs` loads the actual CommonJS handler in a fresh `node:vm` context with an explicit allowlist of mocked dependencies. Supply synthetic `process.env`, capture console calls, and fail unknown imports. Stub AWS constructors/commands, SSM, S3, Upload, Axios, signing, Sharp, Archiver and SendGrid before handler evaluation; no ambient credential chain or real network client may initialize. The VM is a dependency-injection technique, not a security boundary; OS/network isolation remains required. Built-in runner reference: [Node test runner](https://nodejs.org/api/test.html); use only APIs supported by the repository's Node 22, not newer documentation-only features.

Cases include:

- Existing ZIP reuse and fresh successful archive, upload metadata, append filenames/order, both sizes, all three bundles and defaults, stream completion, response/CORS/signed-URL contract; mocked image/archive dependencies verify handler orchestration. Add a separate offline package smoke with the real already-locked native Sharp/Archiver against generated synthetic bytes and in-memory S3 upload, to cover native load and valid ZIP output.
- API 400/401/403/404/422/429/500, network errors, Axios error with nested `config.headers`, request, response, cause and signed URL; missing status; one failure log and correct email suppression/cardinality.
- Missing/empty/invalid JSON body, missing order ID, missing headers/query/requestContext/context properties, no files, no confirmed files, unexpected internal throw, upload failure, archive/stream error.
- SendGrid rejection with a sensitive response body, SSM rejection/missing parameter result, timeout and low remaining-time budget. No unhandled rejection, no second notification, original response retained.
- REST API Gateway proxy event (the declared deployment format), lower/upper/mixed-case auth header names, `multiValueHeaders`, cookies, optional fields absent. A v2-shaped defensive case must remain safe, but does not claim this hotfix adds a v2 integration or new authorization forwarding support.

Inject unique synthetic sentinels into Authorization in several casings, cookies, body, query values, signed URLs, response messages, error messages/stacks/causes, and downstream request configuration. Include CR/LF and HTML-like strings in caller fields. Assert none appear in subject, text, HTML (absent), metadata/custom args/attachments (absent), every captured console argument, rejected-promise output, or error responses. Test the **whole outbound message**, not only a sanitizer unit. Legitimate signed URLs are allowed in the successful `{url}` response, never diagnostics.

Mixed-case headers not currently forwarded must not begin forwarding as an incidental fix; test that all casing variants remain excluded from diagnostics. Test repeated invocations to establish one attempt each for unexpected failures and zero for expected failures, without claiming global rate limiting. Prove at least the event-email and SendGrid-log regression tests fail against the original handler, offline.

### 10. Proposed local verification commands

From the isolated archiver checkout with Node 22, no real cloud credentials, no outbound network, and all cloud dependencies mocked:

```bash
node --check handler.js
node --test test/handler.test.cjs
npm test
git diff --check
```

`npm test` will be changed from the placeholder to the same built-in runner. Run the native-package smoke separately in the Linux runtime-compatible packaging environment. Do not run `serverless dev`, `sls invoke`, or an unstubbed `require('./handler')` in the inherited developer environment. No tests, packaging, installs or deployment commands were run during planning.

### 11. Deployment procedure

The documented process uses AWS profile `insight`, Linux x64/glibc Sharp packaging and `sls deploy --stage prod` (`archiver:README.md:21–35`); dev is the default stage in YAML, so stage/region must always be explicit. There is no checked-in CI workflow. Live function identity, architecture and integration/alias routing require release-operator verification; README/source alone do not prove what is deployed.

This change needs **Lambda code only**. Do not modify `serverless.yml` or replace production configuration. Serverless supports `deploy function`, but current documentation says it may also update function configuration, and recommends full deployments for production; it is not a guarantee of a code-only update. [Serverless deploy-function documentation](https://www.serverless.com/framework/docs/providers/aws/cli-reference/deploy-function).

Recommended emergency procedure: prepare a runtime-compatible artifact with unchanged locked dependencies; inspect package contents and native loading; update only function code with AWS's code-update operation, conditional on the recorded revision. This is a proposed narrow alternative to the README's full-stack deploy, not an asserted existing CI procedure. AWS supports ZIP code updates and revision conditions. [AWS update-function-code documentation](https://docs.aws.amazon.com/cli/latest/reference/lambda/update-function-code.html).

Do not follow the README's unpinned `npm install ... sharp` command as a dependency refresh. Package from the reviewed release and existing lockfile in a clean build environment; ensure all required AWS SDK modules (currently declared under devDependencies) are actually included/available, as well as the correct native Sharp binary (`archiver:package.json:11–21`). Inspect that the artifact contains no `.env`, credential files, test output or unrelated local files. Preserve artifact hash and source SHA. If a published alias receives traffic, publishing/routing the reviewed version must be addressed explicitly; updating `$LATEST` alone is insufficient. No alias infrastructure is added by this plan.

### 12. Post-deployment verification

Use code checksum/version and release metadata to verify the serving function/alias, including every stage that receives legitimate traffic. Check successful archive behavior using a pre-approved synthetic order only after release authorization and service-side safety is established; otherwise use ordinary successful operations and aggregate telemetry. Compare safe category counts and notification volume. Do not intentionally submit live credentials to failure paths, trigger real support email/SMS, or print response URLs/tokens for proof. Local synthetic tests and artifact inspection establish redaction; observe the first naturally occurring safe operational notification through existing authorized access without retrieving historical messages.

### 13. Secure rollback / forward fix

No rollback to the raw-event notifier. If notifications break or amplify unexpectedly, deploy a minimal code-only forward fix that disables email while retaining safe structured logs and all redaction. This temporarily removes immediate email alerts; operators must watch existing CloudWatch/API status signals. If archive behavior regresses, prepare the previously working archive logic with the redaction patch retained and re-test the success path before updating code. Do not repoint an alias to a vulnerable old version, re-enable raw debug statements, or change `ENABLED`/`SUPPORT_EMAIL`/credentials as an automatic rollback. Preserve the failure output boundary in every recovery artifact.

### 14. Acceptance criteria

Successful archives and existing API status/key contracts remain intact; no sentinel appears in email/log/error diagnostics; no event/object serialization into diagnostics; at most one awaited notification attempt per unexpected failed invocation, none for expected 4xx/validation failures; send failures are safe and non-recursive; no raw cause escapes; local tests make no external calls; deployed artifact/target is attested before claiming remediation; no infrastructure/dependency version/authorization change is required.

### 15. Estimated implementation effort

8–14 engineering hours plus 1–3 hours release verification. Most uncertainty is the missing test harness, asynchronous failure coverage and native artifact packaging. Production artifact/alias reconciliation can extend the release window without blocking implementation or the Rails fixes.

## F. Proposed file manifest

Estimates count approximate changed/new lines, not a promised diff. Existing tests are retained unchanged unless implementation uncovers a necessary, separately explained adjustment. All source changes below are **proposed**, not made by this planning session.

| Hotfix | Repository | File | Proposed modification / reason | New or existing | Estimated change size |
|---|---|---|---|---|---|
| S0-A.1 | insgt-api | `app/controllers/sessions_controller.rb` | Type/user guard and narrow master predicate; preserve lookup, ordinary/SMS flow and success side effects | Existing | 25–45 lines |
| S0-A.1 | insgt-api | `spec/requests/sessions_create_spec.rb` | Exercise request-level master matrix, eligibility, roles and token/reset semantics | New | 180–280 lines |
| S0-A.1 | insgt-api | `spec/requests/sessions_authentication_compatibility_spec.rb` | Successful SMS/call and existing-session compatibility with mocked provider | New | 70–130 lines |
| S0-A.2 | insgt-api | `app/controllers/accounts_controller.rb` | Remove four registration dumps; retain attribution logic | Existing | 4 deletions |
| S0-A.2 | insgt-api | `lib/auth.rb` | Fixed diagnostics and safe exception boundaries; preserve return/error semantics | Existing | 20–45 lines |
| S0-A.2 | insgt-api | `app/mailers/notifier.rb` | Sanitize final password-mail construction exception/cause; retain retries | Existing | 2–5 lines |
| S0-A.2 | insgt-api | `config/initializers/filter_parameter_logging.rb` | Exact username/scheduler identifier filters | Existing | 2–5 lines |
| S0-A.2 | insgt-api | `spec/requests/accounts_auth_logging_spec.rb` | Registration, attribution and validation log-sentinel regressions | New | 100–180 lines |
| S0-A.2 | insgt-api | `spec/lib/auth_logging_spec.rb` | Real helper with mocked Twilio; output/exception/return assertions | New | 130–220 lines |
| S0-A.2 | insgt-api | `spec/requests/sessions_logging_spec.rb` | Route/error-output regression with mocked external client | New | 70–120 lines |
| S0-A.2 | insgt-api | `spec/mailers/notifier_auth_logging_spec.rb` | Retry exhaustion and sanitized cause/message regression | New | 40–80 lines |
| S0-A.2 | insgt-api | `spec/config/auth_parameter_filtering_spec.rb` | Effective filter behavior, including nested/camelCase payloads | New | 35–70 lines |
| S0-A.3 | insgt-order-archiver | `handler.js` | Safe diagnostic boundary, error responses and notification lifecycle; archive logic unchanged | Existing | 90–160 lines |
| S0-A.3 | insgt-order-archiver | `test/helpers/load-handler.cjs` | Test-only dependency injection with fail-on-unmocked imports | New | 70–120 lines |
| S0-A.3 | insgt-order-archiver | `test/handler.test.cjs` | Sentinel, cardinality, failure and archive orchestration cases | New | 220–350 lines |
| S0-A.3 | insgt-order-archiver | `test/archive-package.test.cjs` | Offline Linux package smoke with actual locked Sharp/Archiver and in-memory cloud substitutes | New | 60–110 lines |
| S0-A.3 | insgt-order-archiver | `package.json` | Replace placeholder `scripts.test` with built-in Node test command; no dependency/version edits | Existing | 1 line |
| S0-A.3 | insgt-order-archiver | `README.md` | Safe code-release, testing, package verification and secure recovery instructions | Existing | 30–60 lines |
| Planning only | insgt-platform | `docs/plans/s0-a-security-hotfixes.md` | This single evidence-based plan | New, created now | This document |

Existing patterns reused: Rails 422 renderer, RSpec/FactoryBot/JWT helper, production tagged logger and filters, current Lambda handler/provider clients, current notification destination and subject. Test injection stays in tests; no new production dependency-injection framework. Each patch's tests carry their own small isolation/log-capture setup rather than requiring another hotfix's helper.

**No dependency additions/upgrades, database/data migrations, new datastore/Redis, secret migration, environment-variable changes, infrastructure configuration changes, AWS resource definitions, frontend changes, or new monitoring platform are required.** Installing the already-locked dependencies into a later clean build environment is packaging, not an authorized action in this planning session. `Gemfile.lock`, `package-lock.json`, Serverless YAML and production configuration are outside the proposed code diff. An unexpected required change to them must be explained/reviewed before expanding scope.

## G. Test and verification matrix

### Mandatory isolation before any application test

1. Use a disposable source-only checkout/archive with the approved patch. Do not copy `.env`, Cypress env files, developer cloud credentials, production/restored customer databases, or credential-bearing generated artifacts. Supply only synthetic process configuration; no real value is inspected or saved for restoration.
2. Explicitly launch Rails in `test` against a dedicated empty synthetic Postgres/PostGIS test database. Confirm the target host/database from the test launcher configuration before boot; an after-boot `Rails.env.production?` check is insufficient. Schema setup is confined to that disposable database. No production migrations are part of S0-A.
3. Deny external egress at the test-container/process boundary, allowing only the dedicated local test database. Disable WebMock network access after all existing support files load and before examples run, since `spec/support/stripe.rb:14` currently re-enables it. Assert attempted provider HTTP fails the test; do not rely on a missing real API key as isolation.
4. Stub Twilio/AWS/SendGrid and unrelated external callbacks. Use ActionMailer test delivery, Sidekiq fake mode, the test MemoryStore, and Honeybadger's null backend; confirm these locally without printing configuration values. No real email/SMS/cloud/production API requests, including at boot.
5. Run ENV/logger-global cases serially within each worker, restoring mocks/loggers in teardown/`ensure`. Parallelize by separate processes and per-worker synthetic databases only. The two API patches must run successfully from their own base plus their own changes.
6. Capture diagnostics in memory and report only pass/fail plus synthetic test identifiers. Do not commit logs or snapshots containing real data. If an existing spec requires real S3, do not run it; report it as excluded for isolation and use the relevant offline coverage. A whole-suite “green” claim must not conceal live-service exclusions.

The existing suite is not confirmed isolated, so **none was executed in this session**. These prerequisites are test-execution gates for implementation, not unresolved credential-presence questions.

Proposed fixture examples are synthetic and may be generated per test case: password `S0A_PASSWORD_01!`, mismatching confirmation `S0A_CONFIRMATION_01!`, email `s0a-registration-01@example.invalid`, phone `+1 202 555 0147`, verification code `846291`, and provider metadata `S0A_PROVIDER_METADATA_01`. For Lambda tests use distinct markers such as `Bearer S0A_AUTH_01`, `S0A_COOKIE_01`, `S0A_BODY_01`, `S0A_QUERY_01`, `S0A_ERROR_01` and `S0A_CONFIG_01`, with signed-URL fixtures under `https://example.invalid/`. These are not real credentials or destinations. Approved verification is provided by a mock, never a real SMS; valid JWT fixtures are generated only with synthetic per-user secrets in the isolated test process.

| Hotfix | Test case | Expected result | Test type | Proposed test location |
|---|---|---|---|---|
| 1 | Missing/null password + missing master | 422, no JWT/session/reset mutation | Automated request | `api:spec/requests/sessions_create_spec.rb` |
| 1 | Empty and whitespace master/password combinations | Master path rejects every blank combination | Automated request | Same |
| 1 | Missing/empty/whitespace master + correct ordinary password | 200, same token/user response and ordinary reset semantics | Automated request | Same |
| 1 | Array/object/number/boolean password, including numeric-string match candidate | 422 before BCrypt; no coercion or exception leak | Automated request | Same |
| 1 | Incorrect, valid master, leading/trailing space, unequal lengths, Unicode | Exact-byte behavior; nonblank valid master preserved | Automated request | Same |
| 1 | Legacy whitespace-only ordinary hash | Ordinary success preserved, master comparison not used | Automated request | Same |
| 1 | Ineligible/absent user, inactive email/phone, role fixtures | No lookup relaxation; ineligible 422; eligible roles unchanged | Automated request | Same |
| 1 | Failed authentication/JWT encode spy, current response keys/signature | No token creation or session on failure; valid JWT on success | Automated request | Same |
| 1 | Approved/rejected SMS/call, missing phone, absent password, varying master | Existing 200/400/401/422 behavior retained | Automated request | `api:spec/requests/sessions_authentication_compatibility_spec.rb` |
| 1 | Existing request-rate limits | 429 threshold and independent counters unchanged | Existing automated request | `api:spec/requests/password_rate_limit_spec.rb`, `sessions_verify_spec.rb` |
| 1 | Serving revision/all active instances and designated safe normal-login smoke | Correct revision everywhere; ordinary/support workflow retained | Manual release verification | H release record, no production negative-config probe |
| 2 | Successful registration, source absent/known/other | No sentinels; attribution and persistence unchanged | Automated request/log capture | `api:spec/requests/accounts_auth_logging_spec.rb` |
| 2 | Duplicate/invalid/validation/missing-envelope registration | Existing 422/400 semantics; no sentinels | Automated request/log capture | Same |
| 2 | Twilio initiation accepted/canceled/unusual status | Existing result preserved; safe fixed diagnostic only | Automated helper/log capture | `api:spec/lib/auth_logging_spec.rb` |
| 2 | Provider RestError/transport/internal failure and factor URI failure | Existing false/nil/server-error behavior; no raw message or cause | Automated helper/exception | Same |
| 2 | Successful/rejected verification and provider exception through route | JWT only on success; safe error logs/notices on failure | Automated request/log capture | `api:spec/requests/sessions_logging_spec.rb` |
| 2 | Password-mail retry exhaustion | Same attempts/RuntimeError; safe message, nil cause, no real delivery | Automated mailer | `api:spec/mailers/notifier_auth_logging_spec.rb` |
| 2 | Password/confirmation/email/phone/code/username/scheduler sentinels | Effective filtering; harmless fields remain readable | Automated configuration | `api:spec/config/auth_parameter_filtering_spec.rb` |
| 2 | Existing Honeybadger filtering, null test backend | Credential fields absent; no network reporting | Existing automated configuration | `api:spec/config/honeybadger_spec.rb` |
| 2 | Current account/user creation and primary contact behavior | Existing workflow regressions remain green | Existing automated request/model | `api:spec/requests/users_create_spec.rb`, `accounts_account_type_spec.rb`; `spec/models/user_primary_email_spec.rb`, `user_primary_phone_spec.rb` |
| 2 | Release identity, safe diagnostic shape and aggregate signup/SMS rates | No old instances; normal behavior; no raw diagnostics | Manual release verification | H; no historical-log access implied |
| 3 | Existing ZIP reuse + fresh archive, sizes/bundles/defaults | Same metadata/files/signing/CORS/200 response | Automated handler | `archiver:test/handler.test.cjs` |
| 3 | Native package produces a ZIP from generated image bytes | Real locked native code loads and archive output is valid offline | Automated package smoke | `archiver:test/archive-package.test.cjs` |
| 3 | API failures 4xx vs 5xx/network | Existing HTTP status/key; 0 vs 1 email attempts | Automated handler | `archiver:test/handler.test.cjs` |
| 3 | Invalid/missing input, absent optional event fields | Fixed safe validation/response; no exception data exposure | Automated handler | Same |
| 3 | Authentication/authorization failure, mixed-case/multivalue headers | No credential in any diagnostic; forwarding contract unchanged | Automated handler | Same |
| 3 | Upload/archive/stream/internal error | Correct existing status, one safe notification maximum | Automated handler | Same |
| 3 | SSM/SendGrid failure, timeout, insufficient time | No unhandled rejection or recursive mail; original response retained | Automated handler | Same |
| 3 | Sentinels in nested Axios config/errors, cookies, signed URLs, body/query/HTML | Absent from whole mail payload, logs and error responses | Automated output capture | Same |
| 3 | REST-v1 event and defensive v2-shaped input | Safe diagnostics; no claim of a new v2 integration | Automated handler | Same |
| 3 | Code hash/version/alias + safe successful archive observation | Intended serving revision; archive success without sensitive test output | Manual release verification | H; use approved synthetic data only |

For the package smoke, keep cloud clients mocked but load the real already-locked Sharp and Archiver from the build artifact. Generate a tiny image in memory, collect the upload stream, inspect ZIP entries/decompress the synthetic payload with existing/built-in tooling, and check expected filenames and image validity. No new ZIP library or provider access is required. Proposed command in the Linux build environment: `node --test test/archive-package.test.cjs`.

Required checks are the targeted patch tests, relevant existing regressions above, syntax and diff checks, and artifact verification. A broader isolated suite is useful if available but is not a reason to run known live-S3-dependent tests or change unrelated factories. Do not add dependency upgrades or general test-harness remediation to S0-A.

## H. Deployment sequence

**No deployment command below was executed.** This plan authorizes no release by itself. Implementation approval and the team's normal release authorization are separate from this planning session.

1. **Establish non-secret release facts.** The release owner records active API app/service names, live code SHA/release, and archiver stack/function/stage/region/serving-version mapping. Resolve whether Las Vegas/`insgtnvapi` is active; record inactive targets as retired, not silently omitted. Record the existing [O] credential-presence attestation without another check. Identify the pre-change artifact and a secure recovery artifact strategy. Production revision, fleet replacement and Lambda mapping are deployment gates, not reasons to defer writing the fixes.
2. **Create separate work only after approval.** Proposed API branches `fix/s0-a-1-master-password-guard` and `fix/s0-a-2-auth-logging` start from the same attested release base. Do not assume the current API `master` is that base: it is ahead of its local remote-tracking ref. Each branch/PR contains only its own manifest and tests and must pass independently. Use separate worktrees after authorization if useful. Archiver gets `fix/s0-a-3-safe-error-notifications` from its attested release base. The platform plan has its own repository/history.
3. **Reconcile base differences explicitly.** If the deployed base differs from discovery, compare the exact affected methods and rerun discovery for those differences before applying the small patch. Do not import unrelated local commits to make a release convenient. Resolve merge conflicts by preserving both security invariants; no blanket “ours/theirs” resolution. Neither API patch needs to modify the other's production files or test setup.
4. **Review/test/package each patch.** Execute G's isolated targeted tests, relevant existing regressions, syntax/diff checks, and archive package smoke. No checked-in automated CI was found; run equivalent checks on the approved build host and attach sanitized pass/fail evidence to each PR. Use existing CI if the team has external automation, without claiming it is verified here. Record source SHA, diff manifest, dependency-lock hashes and artifact checksum. No production credential is a test input.
5. **Release S0-A.2.** Merge only its reviewed change into the approved API release line. The established command from the host is `git push heroku master`, followed by `heroku releases -n 1 -a insgtapi` (`platform:docs/runbooks/deploy-rails-upgrade-5b.md:383–384`). Use it only when `master` and the remote are the intended reviewed release; never push today's unverified tip by habit. Repeat the approved equivalent for each identified deployment. No `db:migrate`, config command, or maintenance-mode command is required.
6. **Verify S0-A.2 and release S0-A.1 promptly.** Confirm replacement of old processes and watch request/error outcomes. Merge/rebase the independently tested guard onto the release line containing the accepted logging patch, and rerun guard compatibility plus overlapping authentication diagnostics. Its release may include the already-deployed logging patch by ancestry; it remains separately reviewable/recoverable. If S0-A.2 is blocked, S0-A.1 may ship from its own reviewed base without it, and vice versa.
7. **Release S0-A.3 whenever ready.** No Rails deployment dependency. Use E's reviewed Linux artifact and non-secret revision metadata. The following is a proposed code-only command template, conditional on a verified unqualified function target; substitute the approved artifact/target, not speculative values:

   ```bash
   aws lambda update-function-code \
     --function-name <verified-serving-function-name> \
     --zip-file fileb://<reviewed-artifact.zip> \
     --revision-id <recorded-revision-id> \
     --region us-west-1 --profile insight \
     --query '{CodeSha256:CodeSha256,RevisionId:RevisionId,LastUpdateStatus:LastUpdateStatus}' \
     --output json --no-cli-pager
   ```

   Do not use debug output or dump full function configuration. The command updates code; it does not itself prove an alias serves that code. If traffic uses a published version/alias, follow the existing approved publish/routing process and verify the serving target. If there is no verified procedure, stop **that deployment** until the release owner resolves it; do not improvise infrastructure changes. If a full `sls deploy --stage prod --region us-west-1` is selected instead, review the infrastructure/config diff first and permit no incidental drift/config change. The mandatory hotfix remains a code-only source change.
8. **Verify serving artifacts and safe behavior.** Record API release SHA and Lambda code checksum/version/alias, then verify normal customer/admin/photographer login, registration, verification and archive workflows with the safe procedures in C–E. No config-removal experiment, live security probe, historical log tail, real test email/SMS, or customer-account access is part of this plan's execution. Any later smoke requiring such side effects needs its own authorized test arrangement.
9. **Observe and record.** Recommended immediate window: 30–60 minutes covering representative traffic, then a 24-hour review of aggregate behavior. These are observation recommendations, not hard prerequisites for another independent emergency release. Record each release time so regressions can be attributed when windows overlap. Continue monitoring normal order management and media delivery.
10. **Recover securely on regression.** A reproducible legitimate-login failure, registration/verification regression, archive failure, secret-bearing diagnostic, unhandled notification rejection, or notification storm triggers containment and a forward fix. Do not automatically restore a vulnerable older release. Keep every already-deployed security invariant when building a recovery artifact. Confirm each hotfix's acceptance independently; one incomplete environment is not a fleet-wide completion claim.

### Monitoring: existing signals versus proposed additions

| Signal | Source / availability | Use and limitation |
|---|---|---|
| API controller/action HTTP statuses and request IDs | [V] Tagged logger/Lograge source in B; [U] accessible retention/dashboard | Compare login, signup, verify/check, 4xx/5xx and exception rates using aggregate fields only; no raw params |
| Dedicated per-authentication-method success/failure counters | Not found in inspected source | Do not claim existing metrics distinguish ordinary vs master login; no new platform/counter store required |
| Fixed Twilio operation/outcome counts | Added by S0-A.2 where current output existed | Derive from safe log fields; query/dashboard setup is optional operational work |
| Honeybadger error counts/groups | [V] Production config; [U] live project/access | Watch new safe verification-error group, boot/request failures; existing log breadcrumbs remain disabled |
| Heroku router/service health | [V] `/up` route (`api:config/routes.rb:2–4`); [U] active dashboards/alerts | Health alone does not prove login or archive correctness |
| Lambda Invocations, Errors, Duration, Throttles | Vendor-provided CloudWatch metrics; [U] target traffic/alarms | Catch runtime/packaging/timeouts; a handler returning HTTP 500 normally does not throw a Lambda function error, so `Errors` alone misses handled failures |
| API Gateway Count, 4XXError, 5XXError, Latency | Vendor-provided stage metrics; [U] actual stage/dashboard | Observe archive responses; do not enable request-body execution logging. Per-method detailed metrics require optional configuration/cost |
| Safe archiver operation/category/notification-failure counts | Proposed application logs in S0-A.3 | Distinguish suppressed expected failures from operational issues; not distributed rate limiting |
| Support notification volume | Existing notification mechanism; [U] retained provider/mailbox counters | Compare volume through aggregate records; disappearance of emails alone is not proof errors disappeared |
| Archive-generation success / pending-job behavior | [V] existing response/status code in B/E; no dedicated business success metric found | Use stage HTTP counts and normal safe completion observation; 200 alone can also mean function disabled |

AWS documents the runtime metric meanings and API Gateway stage metrics; detailed dashboards/alarms were not inspected. [Lambda metrics](https://docs.aws.amazon.com/lambda/latest/dg/monitoring-metrics-types.html), [API Gateway metrics](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-metrics-and-dimensions.html).

### Recovery decision matrix

| Hotfix | Regression / detection | Immediate containment | Secure recovery / forward fix | Remaining operational risk |
|---|---|---|---|---|
| 1 | Legitimate password/master login fails; request specs/safe smoke or aggregate failures | Stop promotion; preserve ordinary/SMS paths and current configuration | Fix predicate/call placement retaining guards; only if necessary, reviewed temporary master-branch disable in code | Support impersonation and master-dependent tests may be temporarily unavailable; no safe raw-code rollback |
| 2 | Lost support detail or changed verification exception handling | Keep unsafe diagnostics removed; observe safe operation/status fields | Restore only explicit safe fields or correct rescue placement; retain cause suppression and identifier filtering | Less granular diagnostics; monitoring group names may change |
| 3 | Archive regression, failed mail, excess mail or error latency | Stop promotion; if required deploy safe log-only notification behavior | Restore known-working archive logic with safe boundary retained; fix bounded notification code; retain 4xx suppression | Temporary email-alert gap; old warm/in-flight invocations may complete until drained |

## I. Historical exposure investigation

These are **two independent, separately authorized operational investigations**. They were not performed. Fixing future output does not establish the extent of past exposure, erase existing copies, or prove unauthorized access. Do not automatically reset passwords, revoke sessions, rotate secrets, notify customers, or delete evidence.

### 1. SEC-04 — Historical credential logging

**Access required:** a named incident owner with least-privilege access to app release metadata, log-provider/drain configuration, access audit records, retention policies, and restricted evidence storage. Body/content inspection requires explicit incident-investigation authorization; an implementation approval alone is insufficient.

- [ ] **Stop future exposure first:** record S0-A.2 release SHA/time and the last old-process drain time in each environment. Do not assert all logs are clean while old code still runs.
- [ ] **Inventory evidence sources:** Heroku/Render application logs and drains, Papertrail if actually configured (historically referenced in `platform:docs/runbooks/deploy-rails-upgrade-5b.md:79`), exports/archives/backups, CI artifacts, application error-monitoring notices, and Sidekiq/job monitoring. Source defines mechanisms, not the current inventory.
- [ ] **Establish retention and access:** retention/deletion windows per store and archive; personnel, service accounts, API tokens, shared access, exports, former collaborators and third-party processors; provider audit logs showing access/export activity where available.
- [ ] **Estimate the vulnerable time window:** use relevant source introduction/removal history and actual deployment records, logger thresholds and retained event counts. A code commit is not a deployment date. Do not fetch historical source revisions known to contain credentials merely to date a logger.
- [ ] **Estimate populations without dumping passwords:** begin with safe event markers such as the converter/Twilio diagnostic prefixes, timestamps, environment/release and aggregate counts. Repeated converter messages are not unique registrations. Under restricted approved access, correlate request IDs with signup/user-creation metadata and report counts/internal identifiers only. Do not export password/email/phone-bearing log lines to spreadsheets, tickets, chat or model prompts.
- [ ] **Preserve necessary evidence:** restricted immutable copy or provider preservation hold, access log, provenance/time range and checksums; minimize content copies and redact working summaries. Preserve before any retention reduction/purge; follow the incident owner's evidence policy.
- [ ] **Assess exposure versus misuse:** determine who could read/export the data and whether access records indicate misuse. Exposure to an authorized logging system is established by data, not automatically an account-compromise finding. Absence of access audit records is a limitation, not proof of safety.
- [ ] **Decide containment:** restrict log readership/exports, revoke unnecessary log-service access, preserve required access for response. These are separate operational changes, not actions taken here.
- [ ] **Consider credential remediation:** affected-user password resets if plaintext exposure is substantiated, possible shared-master exposure if evidence shows it was submitted to a logged workflow, provider credential rotation only for identified exposure, and per-user session invalidation where warranted. Coordinate with existing support/Cypress/service dependencies; no blanket reset by default and no change to `ACCOUNT_PASSWORD` in S0-A.
- [ ] **Escalate appropriately:** incident owner decides security/legal/privacy review and customer communication based on evidence and applicable obligations. No unauthorized-access assertion or automatic notification. Record which facts remain unknown.
- [ ] **Close investigation separately:** document affected window/population, confidence, access findings, remediation approval/completion and evidence retention/disposal decision. Code deployment completion must not mark this checklist complete.

### 2. SEC-07 — Historical credential email exposure

**Access required:** a named incident owner with restricted support-mailbox/admin audit access, SendGrid retention/activity settings, forwarding/archive records, CloudWatch access/retention metadata, and controlled application-side token/account analysis capability. Do not retrieve or redistribute historical messages during S0-A planning or normal code verification.

- [ ] **Stop future exposure first:** record corrected Lambda code hash/serving version and rollout time; account for in-flight invocations and any still-serving old versions/stages.
- [ ] **Inventory copies:** support mailbox, shared/delegated access, group expansion, forwarding/routing rules, personal mail-client downloads, email archives/backups, retention/holds, and relevant SendGrid message/activity/content retention. Do not assume SendGrid retains full content or that deleting one mailbox copy removes forwarded copies.
- [ ] **Inventory access:** mailbox users/services, admin/delegate permissions, third-party integrations, forwarding destinations, audit/export/download records and cloud log access. Do not forward sensitive messages to more investigators; grant narrow access to a restricted evidence location instead.
- [ ] **Locate/quantify safely:** start with constant subject, sender, dates, message IDs and aggregate counts; determine which exception branch generated each class without copying bodies. Under explicit restricted authorization, classify whether an event/header/service token appears and count distinct affected identities without redistributing credentials.
- [ ] **Include CloudWatch and gateway surfaces:** SendGrid error bodies at `handler.js:445`, unhandled notification rejection records, historical debug periods, and any provider-managed request logging. Determine deployed code/logging history from release records before attributing a window.
- [ ] **Preserve evidence:** original-message provenance/headers and relevant audit logs under restricted retention, message IDs/checksums in working reports, minimum necessary copies; no raw bearer tokens in PRs, tickets or this plan.
- [ ] **Classify tokens correctly:** distinguish user/admin JWTs from the service token used by `OrderZip`; do not infer privilege from an unverified JWT payload. If account identification is necessary, perform local, controlled signature/identity validation with the approved response tooling and output only internal affected-user IDs; never paste a token into an online decoder.
- [ ] **Review lifetime/revocation:** normal session issuers omit `exp` (`api:app/controllers/sessions_controller.rb:129–135`; `users_controller.rb:193–198`). The installed JWT expiration checker skips absent `exp` (`gems:jwt-2.10.3/lib/jwt/claims/expiration.rb:20–24`). Do not assume a mailbox token is stale just because the email is old.
- [ ] **Choose narrowly scoped invalidation:** existing `User#jwt_secret` depends on `private_api_key`, creation time and `version`; incrementing a specific user's version through a controlled, audited operation invalidates all tokens signed with that user's prior secret (`api:app/models/user.rb:272–273`; schema `db/schema.rb:1233–1238`). `clear_password_reset!` does increment by default but also clears reset state and saves with system attribution (`user.rb:118–124`); do not run it casually as a no-side-effect revocation command. Use an approved runbook with correct actor/audit handling and verify locally against synthetic old/new tokens first.
- [ ] **Understand per-user versus account-wide impact:** a user can belong to multiple customer accounts, so invalidating that user's tokens logs them out everywhere; “an account's tokens” must be translated to the intended user set. Broader per-user-secret/version rotation logs out more staff/customers and can interrupt integrations. Changing a single Rails global secret is not the demonstrated revocation mechanism for these JWTs. No global rotation is authorized by this plan.
- [ ] **Handle service tokens separately:** the manifest check directly compares the request to the token value retrieved from SSM (`api:app/models/concerns/order_zip.rb:17–21`). Incrementing a user's JWT version alone does **not** invalidate that literal-token comparison. If that credential was exposed, a separately approved coordinated replacement of the stored/expected token and all consumers is required, with archive/integration availability checks. Do not retrieve or rotate it here.
- [ ] **Consider reissuance:** revoking a JWT does not disable a compromised password or the shared-master workflow. Scope any password/reset/credential action to the evidence and separately approved incident response; preserve `ACCOUNT_PASSWORD` during S0-A as instructed.
- [ ] **Make response decisions:** individual vs broader revocation, credential changes, customer notice, access restriction and retention/disposal require incident-owner approval after scope assessment. Record evidence for any suspected unauthorized access; do not infer it from email existence alone.

Neither checklist requires withholding the three source fixes. Future-output remediation, historical investigation, and remediation of confirmed historical exposure are separate workstreams with separate completion criteria.

## J. Residual risks

- **Shared master password remains:** it can still authenticate as an eligible privileged or customer user and issues an ordinary target-user token without actor attribution. S0-A.1 fixes missing/blank/type safety, not that architecture. The impersonation project must replace support access and Cypress dependence before retirement (`api:app/controllers/sessions_controller.rb:63–71,133–135`; `platform:docs/plans/impersonation.md:203–214`).
- **Historical passwords/JWTs remain exposed wherever copies persist:** deploying code does not remove logs, mail, exports or backups and does not revoke credentials. I is a separate incident-assessment process; no misuse is asserted.
- **Ordinary JWTs still lack expiration:** absent `exp` remains accepted; explicit future expiry/refresh/session redesign is outside S0-A. Per-user version revocation exists but is not performed. The service-token substring check has its own invalidation requirements.
- **Authentication policy is otherwise unchanged:** username parsing still assumes a string (`api:app/controllers/sessions_controller.rb:142–145`); login has no account-membership gate beyond its existing user/email/phone eligibility; SMS remains single stored-phone verification with existing limits. Do not mistake preservation for a general authorization audit or an authentication-policy endorsement.
- **Additional analogous credential guard, separately recorded:** `OrdersController#gallery` accepts the token when `params[:token] == ENV['GALLERY_REQUEST_TOKEN']`, with no nonblank guard, and excludes `gallery` from normal JWT authentication (`api:app/controllers/orders_controller.rb:6–8,530–538`). [V] Unsafe conditional; [I] a missing/matching-empty configuration/input can bypass this gallery gate. No configuration was inspected. Open a separate prioritized media-access issue; it does not prevent independently completing S0-A and is not an authorization to expand S0-A.1.
- **Other diagnostic sinks remain outside these authentication/Lambda boundaries:** examples include archive-caller exception inspection in `api:app/models/concerns/order_zip.rb:128–134`, payment diagnostics in `api:app/models/account.rb:811–838,905`, and order-request failure email construction in `api:app/controllers/orders_controller.rb:549–550`. These are separately recorded source sinks, not proven incidents or automatically part of S0-A. Provider-managed logs and debug-level framework/SMTP behavior require separate operational assessment.
- **Lambda abuse remains possible:** no new endpoint authorization/throttling or cross-invocation notification budget is installed. Requests yielding downstream 5xx can still generate one safe email each; work/S3/API costs and unbounded repeated invocations remain. Missing authorization can produce a Rails exception rather than a suppressible 4xx because `download_files_authorized?` calls `include?` on the header (`order_zip.rb:21`). Notification rate limiting/endpoint authorization needs a follow-up scoped to actual callers.
- **Existing media defects remain:** SEC-01 downloader authorization, SEC-06 raw-photo/object authorization and SEC-08 ZIP regeneration behavior from the original review are not remedied by diagnostic redaction. The current manifest's substring-token comparison and direct ops caller mismatch are preserved pending separate authorization work. Do not represent S0-A.3 as an access-control fix.
- **Deployment drift and old instances matter:** unpatched environment/alias/rollback image retains the vulnerability. The owner confirmation establishes credential presence, not deployed source parity. Migration/recovery releases must carry the fixes.

Explicitly excluded: full impersonation or master removal; environment/secrets/Heroku-to-Render migration; JWT-expiry/refresh redesign or global revocation; customer-wide password resets; SEC-03 password-reset endpoint remediation; SEC-01/SEC-06 access-control work; general authorization/CSP/CORS remediation; broad rate limiting, Rack::Attack, honeypots/decoys/IP bans; new security tables/dashboards/Redis. No newly found issue above blocks the narrow source fixes; a separately confirmed active incident may change operational priority, not silently enlarge the implementation manifest.

## K. Decision register

Rows marked engineering are recommendations resolved by this plan, not questions the owner needs to adjudicate individually. Operational release gates are distinguished from implementation approval.

| Decision ID | Question | Recommended answer | Alternatives | Security implications | Blocks implementation? |
|---|---|---|---|---|---|
| O-1 — owner fact, resolved | Is `ACCOUNT_PASSWORD` present in current deployment environments? | Accept the owner's all-environment confirmation; no further check or question | None needed in S0-A | Resolves configuration uncertainty; guard still required; variable preserved | **No — resolved** |
| B-1 — business/authorization | Authorize the three scoped implementations? | Approve S0-A.1, S0-A.2 and S0-A.3 as separate PRs/releases with F's boundaries | Approve an explicit subset and leave others pending | Remaining unapproved patches leave their source vulnerabilities unresolved | **Yes — explicit approval required for each** |
| E-1 — engineering | How should password guard/status behavior work? | Typed ordinary input; preserve eligible-user query; nonblank master predicate; fixed-length digest `secure_compare`; 422 failures; SMS unchanged | Direct guarded `secure_compare` acceptable if explicitly reviewed; no broad callback wiring | Prevents blank/type bypass while preserving legitimate exact-string credentials | No additional owner decision |
| E-2 — engineering | How much authentication diagnostic detail should remain? | Delete dumps, fixed outcomes only, safe exception causes, exact sensitive-identifier filters; omit SIDs | Delete all affected messages; add a justified safe enum later | Less support detail, no raw provider/credential output | No additional owner decision |
| E-3 — engineering | How should Lambda errors notify? | Safe text-only diagnostic; no expected-4xx email; one bounded attempt for unexpected failure | Log-only secure emergency recovery | Stops credential leakage/duplicate sends; cross-invocation amplification remains | No additional owner decision |
| E-4 — engineering/release | Code-only Lambda update or full Serverless deployment? | Verified artifact + revision-conditioned code update; attest actual serving version | Existing full deploy only with reviewed no-drift infrastructure/config diff | Avoid accidental config/resource change; never assume deploy-function means code-only | No; unresolved target/artifact identity blocks **deployment** only |
| O-2 — operational | Which live apps/stages/aliases must receive each fix? | Release owner completes non-secret inventory, including Las Vegas disposition, before promotion | Record verified retirement for historical targets | Prevents a forgotten environment or alias retaining vulnerable code | No; missing inventory blocks declaring full deployment complete |
| B-2 — incident authorization | Authorize restricted historical-log/mail exposure assessment? | Name an incident owner and authorize the two independent checklists in I | Defer with documented residual exposure risk | Determines actual retained exposure without spreading credentials | No — independent of code fixes |
| B-3 — incident response | Reset passwords, revoke tokens, rotate exposed credentials, notify customers, or dispose of evidence? | Decide after scoped evidence assessment; prefer targeted, coordinated actions and preserve required evidence | Broader action only if evidence/incident urgency warrants it | Can disrupt support, customer sessions and service integrations; deletion can destroy evidence | No; any such actions require **separate explicit approval** |

Resolution paths: B-1 is the owner's explicit implementation response. The release owner resolves E-4/O-2 using non-secret deployment metadata and package checks in H. The incident owner resolves B-2/B-3 through the restricted evidence workflow in I. No routine code-design choice or repeated credential-presence confirmation is left as an artificial blocker.

## L. Final implementation readiness

| Hotfix | Readiness | Why |
|---|---|---|
| S0-A.1 | **READY FOR APPROVAL** | Vulnerable source independently verified; owner configuration fact accepted; minimal guard, compatibility matrix, isolated tests and secure recovery specified |
| S0-A.2 | **READY FOR APPROVAL** | Confirmed dumps plus directly adjacent diagnostic boundaries identified; source-level removals/filtering, output tests and historical-response separation specified |
| S0-A.3 | **READY FOR APPROVAL** | Correct repo and all relevant error/notification paths traced; safe-field design, output/cardinality/package tests and independent recovery specified. Live revision/target mapping remains a deployment prerequisite, not a reason to postpone implementation |

**Exact decision before implementation:** explicitly approve all three hotfix implementations, or identify which individual hotfixes are approved. No additional confirmation or inspection of `ACCOUNT_PASSWORD` is needed. Historical investigation and credential remediation approvals are separate and do not block these patches. Deployment authorization is not inferred from completion of this document.

### Planning self-review

- [x] All three findings independently verified against current source; live-production claims kept separate.
- [x] API matches review revision; Lambda line/caller/notification differences and documentation drift recorded.
- [x] Every proposed source change has a reason, bounded behavior, test location and unchanged workflow constraints.
- [x] Three independent PRs/releases/tests/recovery paths; no shared-hotfix prerequisite.
- [x] No unnecessary dependency, migration, infrastructure, broad refactor or unrelated API-contract change proposed.
- [x] Ordinary/customer/admin/photographer authentication, eligible master workflow and SMS/call behavior preserved.
- [x] Sensitive logging addressed at source, including directly adjacent exception/cause boundaries.
- [x] Lambda notifications/logs/error diagnostics use explicit safe fields; no generic object redactor or raw exception fallback.
- [x] Historical investigations and any credential remediation remain separate, restricted and unperformed.
- [x] Automated sentinel/behavior regressions and manual deployment verification specified; existing unsafe test setup acknowledged.
- [x] Production verification requires no secret disclosure or configuration-removal probe.
- [x] Recovery does not automatically restore vulnerable code, raw logs or raw-event emails.
- [x] Impersonation, secrets migration, Render and concurrent frontend work sequencing documented.
- [x] Owner-confirmed presence is settled; other production assumptions labeled unverified.
- [x] No actual credential, token or customer information included in this plan.
- [x] No application source/existing test/configuration/infrastructure changes made; only this planning document created.

**STOP: await explicit owner approval. No implementation begins from this planning assignment.**

## M. Version 2 amendments — S0-A.2 as implemented

The slice plan is `docs/plans/s0-a-2-auth-logging.md`; its decision numbers (D1–D15) and boundary cases (B1–B44) are cited here. The `file:line` map is `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`. The text of sections D, G and H above is version 1 and is left as written; where this section disagrees with it, this section is what was built.

### M.1 Scope (amends §D.3, §F)

§D.3 limits the mailer change to `send_reset_password_email`'s terminal rescue. The owner extended it three times. The rule that decided each: **this hotfix closes sinks that leave the application (the Rails log, including the exception log, and Honeybadger). The order event log is ops-only application data and is a follow-up.**

- `Notifier#send_notification_email` and `#send_invoice_email`: the same `e.inspect` raise, given the same treatment (plan gate, 2026-12-17).
- The message of those two raises is persisted by `Notification#send_to_email` into the order's event log, so it ends with the rescued exception's class name (verification gate, 2026-12-17).
- Delivery failures. The mailer rescues wrap building the message only; `deliver_now` sends it afterwards. Sanitized at two call sites: `User#reset_password_and_send_notification` and `Order#send_prepay_notification` (review round 1, 2026-12-18). The two `deliver_now` calls in `Notification#send_to_email` are not changed, because the order event log is their only sink.

§F's manifest of nine paths became sixteen: six production files modified (`accounts_controller.rb`, `auth.rb`, `notifier.rb`, `filter_parameter_logging.rb`, `user.rb`, `order.rb`) and ten files added under `spec/`, two of them shared support.

### M.2 Messages and diagnostics (amends §D.5, §D.6)

| Where | Version 1 | As built |
|---|---|---|
| `Auth` log lines | fixed operation and outcome | `auth.request_verify outcome=accepted`, `outcome=canceled`, `outcome=provider_error`; `auth.create_factor_uri outcome=failed` |
| `Auth::VerificationError` | fixed message, `cause: nil` | `auth.request_verify failed`, `auth.check_verify failed` |
| Reset mail, build failure | fixed message with the retry count | `Notifier.send_reset_password_email error (attempts: N)`, unchanged from the plan |
| Notification and invoice mail, build failure | not in scope | `Notifier.send_notification_email error (attempts: N): <ExceptionClass>` and the `send_invoice_email` twin |
| Reset mail, delivery failure | not in scope | `User#reset_password_and_send_notification delivery failed: <ExceptionClass>` |
| Prepay notification, delivery failure | not in scope | `Order#send_prepay_notification delivery failed: <ExceptionClass>`, raised into the existing rescue (M.6) |
| Parameter filter | exact leaf-key regex for `username` and `scheduler` | the same keys, also in their query-string spellings: `account[scheduler]`, percent-encoded brackets, an array suffix or a child key after the name |

- **The original error class is not in the `Auth` messages** (plan gate decision 4). Messages stay static per §D.6. The class name is used only where the message is persisted or where it tells a build failure from a delivery failure.
- **The backtrace is passed as `backtrace_locations`.** §D.6 says to retain no raw cause and is silent on the trace. The first implementation passed the backtrace strings; Rails builds the trace it logs from the locations, so a sanitized 500 was logged with no trace. Found on a development sign-in, corrected in `b18c702e`.
- **§D.5's "Existing validation/duplicate rejection: existing 422" is wrong for one case.** A signup whose confirmation differs from its password returns 200 and leaves an account with no user (`Account#create_first_users` uses the non-bang `save` and ignores false). Measured on `2fcf30ec`; characterized by a spec, not fixed (M.6).
- **Lograge is not a route for an exception's message.** §D.1 implies the request summary can carry it; Rails sets the status on a raising action, and Lograge logs only `status=500`. The routes are `ActionDispatch::DebugExceptions` and Honeybadger.

### M.3 Test isolation (amends §G; items 1–3 were not met)

§G items 1–3 ask for a disposable checkout without `.env`, a dedicated empty database, and egress denied at the container. **None of the three was done.** The specs ran in the working tree, as every earlier slice's have, with the real `.env` loaded by dotenv. What was substituted, accepted at the plan gate on two conditions:

- Every new spec file is tagged `:offline`. The hook blocks every host, localhost included, for the example and then restores the four WebMock settings it found, so no existing example changes behavior.
- Every Twilio stub matches only synthetic credentials: a synthetic service SID in the path and `basic_auth` of a synthetic account SID and token. A request built from the real `.env` values matches no stub and fails. One example proves it with a second synthetic credential, never the real one.
- One example shows an unstubbed request raising; one is enough, since the block is the shared hook and not per-file code.

Why: the sinks are inside `Auth`, so mocking `Auth` whole would test nothing, and the full §G isolation is a change to the whole suite, not to this slice. Items 4–6 were met. The before-handoff suite was run whole, S3 examples included. Suite-wide isolation is a follow-up (M.6).

### M.4 Base and release (amends §H.2, §H.5)

- The branch was cut from `master` at `2fcf30ec`, not from the deployed revision, which was not known from the checkout. The release record therefore lists every commit between the deployed revision and the merge commit; that list holds at least `e97523d3` and `2fcf30ec` (the `users:list_without_active_team` rake task).
- `insgtapi` is the production API app. The slice plan's §9 commands take the app as a variable; the release owner fills in the target list before promotion (O-2 stands).

### M.5 What a reader sees change (adds to §D.12)

Beyond §D.12: Honeybadger regroups verification 500s under `Auth::VerificationError`; the reset mail has two distinct failures (build, delivery); and one value inside the apps moves. The notes of an order event written when a notification mail could not be built now end with the exception's class name in place of the inspected exception. Admins and schedulers read those notes in insgt-ops; nothing else serializes them and nothing matches on the text. **The order event log is mixed after this release:** a build failure records the fixed message, a delivery failure still records the mail server's raw error, and rows written before the release keep the old text. No backfill.

### M.6 Follow-ups recorded by S0-A.2

None is done. Each is a candidate for its own decision.

| Follow-up | What | Where |
|---|---|---|
| Orphan-account signup | A confirmation mismatch on public signup returns 200 and leaves an account with no user. insgt-app copies the password into the confirmation, so the app does not trigger it. | `app/models/account.rb:519–527` |
| What a failed notification records on the order | One design for the entry: the recipient and both bodies (`email.inspect`), the raw Twilio error on the SMS path, the raw mail delivery error, a staff-readable reason, and the broken rescue in `send_prepay_notification` that raises `NameError`. | `app/models/notification.rb:213`, `:230`; `app/models/order.rb:1117–1121` |
| Malformed JSON bodies | A parse error quotes the bad token and is logged as a `Caused by:` line. App-wide; exposes only the sender's own input. The log line is gated by `log_rescued_responses`, and Rails also writes the whole raw body at DEBUG (`log_parse_error_once`). | `config/initializers/json_param_key_transform.rb:3` |
| Marketing mail delivery failures | Delivered with no rescue; a mail server's refusal reaches the exception log and Honeybadger. The same shape as the reset mail. | `app/models/notification.rb:62` |
| DEBUG log level in production | `RAILS_LOG_LEVEL=debug` writes SQL binds, every mail in full, and Action Mailer's failed-delivery line with the server's reply. Nothing in this hotfix covers DEBUG. | `config/environments/production.rb:61` |
| `PUT /sessions/reset_password` | Raises `NoMethodError` for any matching email (`Email` has no `user_id`), before the token is set. S0-A.1 owns the file. | `app/controllers/sessions_controller.rb:181` |
| Suite-wide test isolation | §G items 1–3 for the whole suite: the suite boots with the real `.env`, untagged examples are unrestricted, and four examples reach real S3. | `spec/support/stripe.rb:5–14` |
| Integer provider status | The HTTP status of a provider error on the `provider_error` line, to tell a 401 from a 404. Changes §D.6 and E-2. | `lib/auth.rb:70` |
| Existing order log rows | Rows written before the release hold the inspected exception. | `order_logs.notes` |

## M (continued). Version 3 amendments — S0-A.1 as implemented

The slice plan is `docs/plans/s0-a-1-master-password-guard.md`; its decision numbers (D1–D14), probes (P, Q, R, T) and boundary cases (B1–B43) are cited here. The `file:line` map is `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`. The text of sections C, F, G and H above is version 1 and is left as written; where this section disagrees with it, this section is what was built.

### M.7 The correction as built (amends §C.4, §C.6)

`SessionsController#create` runs in this order, and the order is the security property:

1. `params[:password]` is read once. Anything but a `String` is refused with 422 before the query and before `create_params` (D1).
2. **A string holding a NUL is refused with 422, before the query.** §C.4 says strings reach BCrypt unchanged; this is the one exception (D7, decided at the plan gate and kept after the plan review's second round). BCrypt raises on a NUL in the first 72 bytes it reads, so the request was a 500 for an identifier an eligible user has and a 422 for one nobody has, which told an unauthenticated caller which identifiers exist. Strings otherwise reach BCrypt unchanged, its 72-byte truncation included.
3. The eligibility query, unchanged. No user is a 422, whatever the password.
4. The user's own password.
5. `master_password_authenticated?`: both values `String`, both `valid_encoding?`, neither `blank?`, then `ActiveSupport::SecurityUtils.secure_compare` over `Digest::SHA256.digest` of each (D2–D4). `ENV['ACCOUNT_PASSWORD']` is read there and nowhere else, once per call (D5). The encoding check comes before `blank?`, which raises on a string invalid in its encoding.

"Blank" is `String#blank?`: U+00A0 and U+3000 are blank, U+200B is not (D2). Every refusal renders through `render_not_authenticated`, the same status and body as before (D14). `user_not_authenticated?` takes the captured password as a second argument and has one caller. `require_params` stays defined and unwired.

### M.8 The matrix, measured (amends §C.5)

§C.5's "Before" column is marked inferred. It was measured at `f22cdfc2` (plan §1.3). Where the measurement differs from or adds to §C.5:

| Request | Measured before | After |
|---|---|---|
| password missing or null, variable unset | 200 with the user's token | 422 |
| `""` against `""`, JSON or form-encoded; the same whitespace on both sides, U+00A0 included | 200 with the user's token | 422 |
| every other non-string shape, variable unset or `""` (20 combinations) | 422 | 422, now before BCrypt. No further bypass shape was found. |
| a JSON number that spells the user's password | 200 | 422 |
| the master value with an identifier no eligible user has | `NoMethodError` (500), every time, where §C.1 says "can raise" | 422 |
| a string password holding a NUL in its first 72 bytes, eligible user | `ArgumentError` (500) | 422 |
| the same, no user | 422 | 422 |
| a 72-byte password followed by a tail that holds a NUL | 200 | 422 |
| a 72-byte password followed by a tail with no NUL | 200 | 200 |
| neither `username` nor a string password | `NoMethodError` (500) | 422 |
| `username` missing or a number, with a string password | `NoMethodError` (500) | unchanged (M.6) |

A digit anywhere in the identifier selects the phone branch of the query. That applies to §G's own sentinel addresses (`s0a-registration-01@…`), which therefore cannot be used as sign-in identifiers in a fixture unless the user has a phone row (D11).

### M.9 Accepted changes to requests that succeed today (amends §C.8)

Two, both to values that are not the user's password as typed:

- A JSON number whose string form is the user's password (§C.8 already accepts this).
- A user's 72-byte password followed by a tail that holds a NUL. BCrypt never compared that tail. Accepted by the owner on 2026-12-18; the plan had first claimed the NUL guard refused no working sign-in, and the plan review's second round showed that false.

### M.10 Test isolation (amends §C.9, §G; items 1–3 were not met)

As M.3: the specs ran in the working tree with the real `.env` loaded. §G items 1–3 were not met for this slice either. What stands in:

- `spec/support/master_password_configuration.rb` stubs `ENV['ACCOUNT_PASSWORD']` in every example of both spec files, with synthetic values, and makes `ENV.fetch` raise for that key. No example ran against the real value, and whether `.env` holds the variable was deliberately not probed.
- **The absent variable is the stub returning nil, not §C.9's child process.** `ENV[]` returns nil for an absent key, the controller reads the variable no other way, and a child process would load `.env` again through dotenv.
- Both files carry `:offline`.

### M.11 Release verification (amends §C.12, §H)

- **Owner's statement, 2026-12-18, about `insgtapi`:** release v692 changed a value that was already set and nonblank. The variable was never unset or blank on production, so the two bypass conditions were not reachable there.
- No command reads whether the variable is set and nonblank; §C.11 rules out fetching the value.
- The master-workflow smoke uses an account whose own password the owner knows differs from the master value. An account whose own password is the master value signs in by the ordinary path and proves nothing about the fallback. A failure is inconclusive.
- **No negative check with the master value is run in production.** Nothing shows a chosen identifier is absent there, and a match would sign in as that user. The request spec proves the refusal; the release SHA proves the code is deployed; Honeybadger shows the 500 stopping.
- Tokens carry no `exp`, and a sign-in does not retire one already issued. Nothing in this slice triggers §I.2.

### M.12 Follow-ups recorded by S0-A.1

The `username` row is fixed; the others are open. They join M.6's table.

| Follow-up | What | Where |
|---|---|---|
| `username` is not type-checked | A missing or non-string `username` with a string password raises `NoMethodError` on `gsub`, whether or not the user exists. Pinned by a spec that a fix has to change. **Fixed 2026-12-23** in insgt-api, `e1b7ee41`: a `username` that is not a string gets the same 422 as any refused sign-in, before the lookup, and the spec now asserts that. | `app/controllers/sessions_controller.rb:193` (insgt-api) |
| A digit in the only email, no active phone | Such a user cannot sign in by password: the digit selects the phone branch, which needs an active phone row. | `app/controllers/sessions_controller.rb:81–91` |
| Response time tells no-user from wrong-password | BCrypt runs only when a user was found. True before and after. | `app/controllers/sessions_controller.rb:95` |
| Cypress keeps the master value in its command log | insgt-ops types it without `log: false` at `cypress/e2e/sign-in-email.cy.ts:44`, `marketing-sources/marketing-sources-list.cy.ts:12`, `sales-person.cy.ts:16` and `cypress/support/commands.ts:127`. The value comes from the environment (`cypress.config.ts:10`, `:101`), never a committed literal. Video and screenshots are off, nothing is recorded to Cypress Cloud, there is no CI, and no artifact directory is tracked. Whether insgt-app and insgt-photographers type the same value was not established. The facts are in the slice plan §10. | insgt-ops `cypress/` |

## M (continued). Version 4 amendments — S0-A.3 as implemented

The slice plan is `docs/plans/s0-a-3-safe-error-notifications.md`; its decision numbers (D1–D18), probe lines (P01–P23) and boundary cases (B1–B51) are cited here. The `file:line` map is `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`. The text of sections E, F, G and H above is version 1 and is left as written; where this section disagrees with it, this section is what was built. Nothing here is merged or released: the release checks are the plan's §9 and are the owner's.

### M.13 Current behavior, measured (amends §E.1)

§E.1's table was read from source. It was measured at `98167ec0` with an offline probe (plan §1.3). What the measurement adds or corrects:

| Request | Measured before | After |
|---|---|---|
| Manifest API answers 400, 401, 403, 404, 422 or 429 | 500 with the upstream's status text; **two mails**, the first holding the caller's `Authorization` value, cookie, body and query, the second a stack | 500 `Could not get resources`; no mail; one `downstream_client_error` log line |
| Manifest API answers 5xx with a message | 500 with **the API's message in the body**; two mails | 500 `Could not get resources`; one mail of six fields at most |
| Network error | 500 with the resolver's message, hostname included; two mails | the same 500; one mail |
| Body is not JSON | 400 `Invalid params: <parser message>`, **the body echoed** | 400 `Invalid params` |
| Body is JSON `null`; `event` undefined | 400 with a `TypeError`'s text | 400 `Missing order id parameter`; 400 `Missing required parameters` |
| `Upload#done` rejects | 400 `Error uploading to S3: <message>`, a signed URL included when the message holds one; one mail holding it | 400 `Error uploading to S3`; one mail |
| SendGrid rejects | the provider's response body on the console, once per mail | one `notification_failed` line |
| The SSM read rejects | **two unhandled rejections** per failure | one `notification_failed` line; none |
| A source object fails to read; an unsupported file type | **the handler never returns** | unchanged (M.14, M.19) |

**What the unhandled rejection can cost.** Lambda's Node runtime treats an unhandled rejection as fatal, and because the base's sends were not awaited it can surface in the next invocation on the same environment (AWS sources, per the owner; not tested on `nodejs22.x`). The plan's §9 row 6 counts `UnhandledPromiseRejection` before and after the release.

**The ops caller.** §E.1's "Ops direct call" is two screens, the raw-photos page and the daily-tasks dashboard, both through `RawPhotoService#downloadZipUrl`. They send a user's JWT where the manifest endpoint wants the service token, so by source the call is always refused (M.19).

### M.14 The stream-failure row (amends §E.5)

§E.5 has a row "Upload/stream/archive failure handled by upload catch: 400, one notification". That holds only for a failure the upload catch can see: a rejected `Upload#done`, or a listener that fired while the upload still settled. **A failed source read or an unsupported file type does not reach the catch at all**: nothing ends the stream the upload is reading, and the handler never returns (measured with the real `archiver` and a stub upload; with the real `Upload` it is inferred). The hotfix does not change this (plan D12). An invocation that hangs mails nobody, before and after.

A related case the hotfix also leaves: when a listener fires and the upload still settles, the caller gets the 400, but the object is already stored under the manifest's version, so the next request for it is answered 200 with that archive.

### M.15 The diagnostic and the responses as built (amends §E.5, §E.6)

- **The diagnostic** has these keys, in this order, each named and checked in `buildDiagnostic`: `operation`, `category`, `httpStatus` (only the number 400 or 500; any other value is omitted), `downstreamStatus` (only an integer 100–599), `invocationId` (only a UUID-shaped string), `timestamp`. An operation or category outside the lists is written as `unknown` (D2, D3).
- **Operations:** `parse_request`, `get_resources`, `select_files`, `upload_archive`, `handler`, `send_notification`. **Categories:** `invalid_request`, `no_files`, `no_confirmed_files`, `downstream_client_error`, `downstream_server_error`, `downstream_unreachable`, `upload_failed`, `internal_error`, `notification_failed`, `notification_skipped`.
- **Never mailed:** `invalid_request`, `no_files`, `no_confirmed_files`, `downstream_client_error`. Everything else mails once (D4). The 400 of an upload failure is operational and mails.
- **Classification** is by `instanceof` a module-private error class that `getResources` and the upload path throw; any other thrown value is `handler` / `internal_error`, whatever properties it carries (D5).
- **Response literals:** 500 `Could not get resources`, 500 `Internal server error`, 400 `Error uploading to S3`, 400 `Invalid params`, and the four messages that already were fixed. **A seventh, `Unknown error`,** is what `renderErrorPage` answers for any message outside its list of six. No request reaches it; it is the second layer that holds if a later edit passes an error's text (D6). The `stack` key is gone in every environment.
- **Parsing:** a body that is not a nonempty string is refused; a body that parses to anything but an object with an `orderId` is `Missing order id parameter`; `getParams` returns a new object holding only `orderId`, `size` and `bundle` (D7).
- **Log lines.** One JSON line per failed invocation, written before the notification: `console.log` for an expected failure, `console.error` otherwise. A second `console.error` line only when the notification failed or was skipped. Validation failures and the two no-files answers gained a line they did not have (D8).
- **The mail** has exactly `to`, `from`, `subject`, `text`; `text` is the diagnostic as indented JSON (D9).
- **`archive.finalize()`'s promise is observed.** It rejects with the archive module's own error, which the base left as an unhandled rejection; the handler now catches it and keeps only the fact (D12).

### M.16 Notification budgets as built (amends §E.6 step 7)

- **`AbortSignal.timeout` is not used.** Its timer does not keep the event loop alive. The owner's measurement on Node 22.23.5, with a wait that holds nothing open: the process exited at 2 ms with the abort never fired; an `AbortController` on its own timer fired at 1,004 ms. The handler uses its own timer, cleared in a `finally` (D10).
- **The SSM client is built with `maxAttempts: 1`.** §E.6 says the signal "must bound SDK retries as well"; it does not, because the SDK's wait between retries ignores the signal (3,763 ms to settle after one throttled answer, measured by the plan review). The client has no other user.
- **The SendGrid timeout bounds only the time to response headers.** `setTimeout(1000)` is kept, and the send also has an abort deadline of its own, 1000 ms, set as a request default of the SendGrid client before every send. Without it a response body that trickled in held the invocation for 3.2 s and more, and one that never arrived was never settled (found by the adversarial review; plan B51). This is a mechanism §E.6 does not name.
- Skipped under 2500 ms remaining; attempted when the context cannot say how much remains.

### M.17 Tests and isolation (amends §E.9, §G; items 1–3 were not met)

- **The loader is `vm.compileFunction` in the test process's own context**, not §E.9's fresh `node:vm` context: a new context has its own `Error`, `Promise` and `Buffer`, and streams and `instanceof` then need shims. It is dependency injection, as §E.9 already says of the VM (D1).
- **§G items 1–3 were not met**, as for S0-A.1 and S0-A.2. What stands in: the repo has no `.env` and loads none; the handler sees a synthetic `process.env`; the loader throws on any import it was not given; `net.Socket.prototype.connect`, `dns.lookup` and `dns.promises.lookup` throw for the whole test process, and examples show `fetch` and `https.request` stopped by it (D13). One example swaps the socket guard for a connect that opens nothing; two more show the guard is back afterwards.
- **The only real egress denial** is the release smoke of plan §9: both test files run in the Lambda image against the unpacked artifact with `--network none`. It ran once before the merge on the owner's Mac (9 of 9, 140 of 140) and runs again from the merge commit; it is a release gate.
- **Real timers** throughout; three real-client examples (the locked SSM client over a synthetic transport, the locked SendGrid client against a connect that never opens and against a synthetic socket) wait about a second each (D17).
- **`buildDiagnostic` and `renderErrorPage` are exported** beside `zip`, for the tests only: their fallbacks cannot be reached through the handler. A fallback is tested or it goes (D18).
- **§E.9's two red outputs**, the event-mail and SendGrid-log tests failing against the original behavior, were captured as B15's red before U1 and B36's red before U5 (paths in the slice's handoff).
- `npm test` runs `test/handler.test.cjs`; the package smoke is its own command because it needs the native binding of the machine it runs on (D15).

### M.18 Packaging and release (amends §E.11, §F, §H)

- **Production runs the AWS SDK the `nodejs22.x` runtime provides**, not the 3.957.0 of `node_modules`: the four SDK packages are dev dependencies and the 2026-10-27 artifact holds none. `abortSignal` and `maxAttempts: 1` were read and tested against 3.957.0, and the pre-merge release smoke ran the same examples against the runtime's copy, 3.1105.0.
- **The test files ship in the artifact**, as `README.md` already does: `serverless.yml` has no `package` key and the hotfix does not touch that file. They hold only synthetic sentinels and nothing loads them (D14). The release smoke runs from the unpacked artifact because of it.
- **As released (version 5): a full `serverless deploy --package` of the checked artifact, the owner's choice at release time, so the stack records this package and the rest of this bullet did not come into play.** As planned: the release is code-only (`update-function-code`), decided by the owner. The CloudFormation stack still records the 2026-10-27 artifact, so the next full `sls deploy` must be from a commit that contains this fix, and the checksum is read again after any stack operation. Serverless is pinned at 4.45.0 for the package step; it is not in the lockfile.
- **The release install keeps `SHARP_IGNORE_GLOBAL_LIBVIPS=1`.**
- **Whether a dev stage exists is not known from the workspace.** If one does, it gets the release first, for the checksum and bad-request checks only.
- **§I.2** is not performed by this slice. What the measurement adds: on the Rails path the mailed `Authorization` value is the service token; on the ops path it is an admin's JWT. Any rotation follows the release's bad-request check, since a token rotated while the old code is live is mailed again on the next failed manifest call.

### M.19 Follow-ups recorded by S0-A.3

None is done. They join M.6's and M.12's tables.

| Follow-up | What | Where |
|---|---|---|
| The stream-failure hang | A failed source read or an unsupported file type leaves the handler waiting until the Lambda times out. First step: reproduce plan probes P22 and P23 against the real `@aws-sdk/lib-storage` `Upload` over a synthetic transport. Priority: the 90-day `Task timed out` count of plan §9 row 6. It carries the stored-then-served archive of M.14. | insgt-order-archiver `handler.js`, the archive and upload block |
| A metric filter and alarm on `downstream_client_error` | §H's monitoring table lists the archiver's category counts as proposed logs and nothing reads them. After this slice that line is the only signal of a wrong service token: a 4xx mails nobody and Rails ignores the Lambda's answer. | CloudWatch, the function's log group |
| The ops ZIP buttons | Two screens post to this Lambda with a user's JWT and by source can never succeed, while the raw archiver has no caller. Rewire or remove, decided once the owner's listing shows whether the raw archiver is deployed. | insgt-ops `raw-photo.service.ts`, `order-raw-photos.component.ts`, `daily-tasks.component.ts` |
| An unused dev stage | `dev` uses prod's source and ZIP buckets and takes its manifest from a tunnel hostname, and the manifest decides both the objects read and the key written. A deployed dev stage is a public endpoint that reads and writes prod's buckets as directed by whoever answers at that hostname. If one exists and is not in use, remove or disable it. | insgt-order-archiver `serverless.yml`, stage `dev` |
| `orderId` is interpolated into the manifest URL | Unescaped and untyped: a caller can point the forwarded request at another API path with their own header. | `getResources` |
| Sibling functions mail or log raw errors | `insgt-import` and `insgt-photographer-uploader` mail error text and stacks; `insgt-resource-downloader` (HTTP) logs a provider response body. | `functions/` |
| `insgt-raw-archiver` reflects error text | HTTP, no authorizer, `nodejs14.x`; answers 400 with `error.message` and forwards `Authorization`. No mail leaves it. Whether it is deployed is not known. | `functions/insgt-raw-archiver/handler.js` |
| Two READMEs name one dev endpoint | The order archiver's and the raw archiver's READMEs give the same dev API id; ops' dev environment names a third. | the two READMEs, insgt-ops `environment.ts` |
| `npm audit` on the archiver lockfile | 37 reported (2 critical, 29 high) by the owner's release install; the lockfile is `main`'s, which the hotfix does not change (§E.3). Not triaged: which are in the shipped dependencies and which in the dev-only AWS SDK is not established. | insgt-order-archiver `package-lock.json` |
| Test files in the Lambda artifact | Harmless, and removable with a `package.patterns` entry the next time `serverless.yml` is deployed in full. | insgt-order-archiver `serverless.yml` |

## N. Change log

| Version | Date | Change |
|---|---|---|
| 1 | 2026-12-17 | Planning document for S0-A.1, S0-A.2 and S0-A.3. |
| 2 | 2026-12-18 | S0-A.2 implemented. Section M added: scope beyond §D.3 (two more mailer raises, the order-log message, delivery failures at two call sites), the messages as built, §G items 1–3 not met and what was substituted, the base departing from §H.2, §D.5's 422 corrected, and nine follow-ups. Sections A–L are unchanged. |
| 3 | 2026-12-18 | S0-A.1 implemented. M.7–M.12 added: the guard order as built, with a NUL in the password refused before the query (amends §C.4); §C.5's matrix measured; a second accepted change to a succeeding request (§C.8); the absent variable tested as a stub returning nil (§C.9, §G); the owner's statement on v692 and the release checks as run (§C.12, §H); four follow-ups. |
| 4 | 2026-12-18 | S0-A.3 implemented, not released. M.13–M.19 added: §E.1's table measured, with the cost of the unhandled rejection; §E.5's stream-failure row corrected (a stream failure never reaches the upload catch); the diagnostic, the response literals and the log lines as built, a seventh literal included (§E.6); the notification budgets, where `AbortSignal.timeout` and the SDK's retries did not do what §E.6 step 7 assumes and the SendGrid timeout needed a second deadline; the loader and §G items 1–3 not met (§E.9, §G); the runtime's SDK, the tests in the artifact and the code-only release (§E.11, §F, §H); nine follow-ups. |
| 5 | 2026-12-18 | S0-A.3 released to prod as `3ebaee1`, by a full `serverless deploy` of the checked package where M.18 planned a code-only update. The record is §17 of the slice plan. A dev stage of the order archiver exists and was not touched. |
