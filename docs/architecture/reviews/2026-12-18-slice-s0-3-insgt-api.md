# Review record — S0.3 update_password oracle and the reset routes, insgt-api

**Date:** 2026-12-18
**Branch:** `fix/s0-3-update-password-oracle`, base `f1ff654e` (`master`). Round 1 read `98e9f8c0`. Round 2 read `0edd3b52`, which is the final HEAD.
**Plan:** `docs/plans/s0-3-update-password-oracle.md` (also the design). Contract: SEC-03 in `docs/architecture/reviews/2026-12-17-security-architecture-proposal-review.md`.
**Skill:** `predeploy-review-rails`, with the Codex step
**Rounds:** two, the skill's limit. Round 1's in-scope findings are fixed. Five findings are recorded as left, all in behavior the base already had; two of them are questions for the owner (findings 2 and 6 below).

## What was not built, and why

**The address-keyed rate limit on `update_password` that the SEC-03 correction and §G D6 of the proposal review ask for was not built** (plan D5, confirmed by the owner as Q1). After this change a wrong guess at `update_password` sends nothing and changes nothing, so a per-address counter would protect nothing, and it would let anyone who knows an address keep its owner from completing a reset. The route has a per-IP limit of 10 per 10 minutes.

No contract spec under `spec/architecture` was added (plan D9, confirmed as P8).

## What the diff does

`git diff --stat f1ff654e...0edd3b52`: 10 files, 743 insertions, 87 deletions. Four production files (`app/models/email.rb`, `app/controllers/users_controller.rb`, `app/controllers/sessions_controller.rb`, `config/routes.rb`) and six spec files.

- `update_password` refuses every wrong, expired or malformed link with one 422 and one text, sends no mail and writes nothing; it is limited per IP.
- `reset_password` matches an address exactly (`Email.user_address`), not by `ILIKE`.
- **`PUT /sessions/reset_password` and its action are removed** (U5). The path answers 404 for every input.
- A `user` parameter that is not an object answers 400 on both remaining routes (round 1, finding 5).

Existing specs changed, each named in the plan: `spec/requests/password_rate_limit_spec.rb` (the example that counted both `reset_password` routes together is replaced by one that seeds the literal `password-reset` key; four examples added for the `update-password` limit) and `spec/requests/reset_mail_delivery_failure_spec.rb` (the `update_password` expired-link example now asserts that delivery is not reached; a comment about the sessions route removed). No other existing example was changed, skipped or deleted.

No migration, no Sidekiq change, no new environment variable, no serializer change, no Anthropic call, nothing in a listing-copy or altered-media path. `lib/app_jwt.rb` is unchanged.

Deploy target, read from the repo: remotes `heroku` and `origin`; `git log --oneline origin/master..master` prints nothing, so only this branch's commits ship with the merge. The owner confirms production runs `f1ff654e` before release.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `f1ff654e...98e9f8c0` | `f1ff654e...0edd3b52`, with the three fix commits named in the brief |
| Claude | §2–§4 of the skill, finished before Codex's output was read | The three fix commits reread; Codex's finding verified at the cited line and measured |
| Model, effort | `gpt-6-astra`, `max`, as the session header printed it (`codex exec` 0.178.0); session `01a28a76-13f6-7362-a8e5-a13c7e9b6695`; 136,936 tokens; 18:42–18:49 UTC | `gpt-6-astra`, `max`; session `01a28a80-18e1-7cd2-a244-128e7a382ff2`; 143,085 tokens; 18:53:00–18:59:24 UTC |
| Sandbox | `danger-full-access` in a detached worktree at the reviewed SHA (the `codex sandbox true` probe fails in this container) | the same |
| After | Worktree clean at `98e9f8c0`, then removed; real tree's HEAD and status unchanged | Worktree clean at `0edd3b52`, then removed; real tree unchanged |

Round 2's brief listed the four findings already decided in round 1 and asked that they not be reported again unless the diff made them worse.

## Round 1 — findings and dispositions

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | blocker as Codex graded it; re-graded, not a finding against this diff `[codex]` | `reset_password` answers 500 when SMTP delivery fails and 200 for an unknown address, and its duration depends on the address. | Left. Base behavior. S0-A.2 B41 pins the 500 on purpose; the timing went to S1 with the owner's answer to Q4 (plan §1.6 item 2, §17.2 item 2). |
| 2 | should-fix `[codex]` | A deleted email row with a lower id shadows an active row of the same address in the sender's `.first`. | Left; **the owner's decision**. Measured on the production restore: 12 addresses, and in none is the deleted row's owner still active, so 12 active users get a 200 and no mail. Base behavior (the `ILIKE` lookup did the same). A status filter in this lookup is outside what the owner allowed in this slice (plan §17.2 item 1). |
| 3 | should-fix `[codex]` | Two overlapping requests with one valid link can both succeed; lookup and save are not one transaction. | Left. Base behavior, reachable only with a valid link. Read, not run by Claude. For S1 with the signed-token evaluation (plan §17.2 item 3). |
| 4 | should-fix `[codex]` | With a valid link, an omitted, blank, array or hash password answers 200 with a JWT and uses the link up; a number or NUL raises. | Left. Base behavior after the before-action, reachable only with a valid link. Read, not run by Claude. A follow-up of its own (plan §17.2 item 4). |
| 5 | should-fix `[codex]` | `user` sent as a string, array or number raised in `.permit`: an anonymous 500 on both remaining routes. | Fixed, `3247b353`: `params.expect`, 400 as for a missing `user`. B36 and B37, seen red (`NoMethodError`) and red again with `require.permit` restored. |
| 6 | should-fix `[claude]` | B24 stubbed the mailer with `and_call_original`, which replaced the group's expectation that no mail is sent. | Fixed, `0edd3b52`. |
| 7 | should-fix `[claude]` | Nothing failed if a status filter was added to `Email.user_address`, which the scope's comment and plan D9 say is deliberate. | Fixed, `091b835c`: B38, seen red with `.active` added. |
| 8 | note `[claude]` | The NUL case on `reset_password` (B19) was never seen red alone over HTTP; the scope's NUL guard was, in the model spec. | Recorded as unverified. |

Claude's pass otherwise: one query per request on each route, no N+1; strong parameters explicit; the three Angular apps call only `users/reset_password` and `users/self/update_password`, and read the refusal's `errors` as before; the limit keys were checked against Rails 8.1's `rate_limit` source.

## Round 2 — findings and dispositions

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | — | The three fix commits: no finding. | — |
| 2 | should-fix `[codex]` | `app/mailers/notifier.rb:34`, `user.accounts.first.scheduler`: an active user with a primary address and no account raises while the mail is built, after the token is rotated. `PUT /users/reset_password` answers 500 for that address against 200 for an unknown one, and that user cannot get a reset mail. | Left; **the owner's decision**. Verified by reading; measured on the production restore: 25 of 4346 active users with an active primary address, 1 holding a reset token. Base behavior in a file outside the diff; the slice's examples all build a user with an account. Proposed as its own fix: `accounts.first&.scheduler` and a request example without an account (plan §17.2 item 5). |

Nothing was changed after round 2, so the final HEAD is the SHA round 2 read.

## Open questions for the owner

1. Round 1 finding 2: filter the sender's lookup to active email rows of active users, as its own change?
2. Round 2 finding 2: fix `notifier.rb:34` for users without an account, as its own change, before or after this release?

## Pre-deploy checklist

- No migration, no environment variable.
- Before release: search production's logs for `controller=SessionsController action=reset_password` (plan §16.6); confirm production runs `f1ff654e`.
- After release: plan §9 steps 1–8.
