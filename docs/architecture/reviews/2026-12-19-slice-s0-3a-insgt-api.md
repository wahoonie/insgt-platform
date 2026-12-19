# Review record — S0.3a the reset sender's lookup, and users with no account, insgt-api

**Date:** 2026-12-19
**Branch:** `fix/s0-3a-reset-sender-lookup`, base `a9bc3a2c` (`master`, the S0.3 merge). Round 1 read `f57e82be`, which is the final HEAD.
**Plan:** `docs/plans/s0-3a-reset-sender-lookup.md` (also the design).
**Skill:** `predeploy-review-rails`, with the Codex step
**Rounds:** one. Neither reviewer returned a finding, so nothing was changed and a second round had nothing new to read.

## What the diff does

`git diff --stat a9bc3a2c...f57e82be`: 6 files. Four production files (`app/controllers/users_controller.rb`, `app/mailers/notifier.rb`, the two `send_reset_password_email` templates) and two spec files.

- **U1** `14d20eae`: the sender chooses only an active email row of an active user, lowest email id. The filter is at the call site; `Email.user_address` is unchanged.
- **U2** `2111033f`: the mailer no longer raises for an active user with no active account.
- **U3** `6e81ee4e`: the templates no longer raise for a scheduler with no active primary email.
- **U4** `f57e82be`: the link's lookup requires an active user and an active row of the address.

Existing specs changed, as the plan names: in `spec/requests/users_update_password_spec.rb` the S0.3 example B28 ("a deleted user with a valid link gets a token that no JWT-protected route accepts") is replaced by B13 (the link is refused) and B16 (a token issued at sign-in is refused once the user is deleted). The engineer approved the split. No other existing example was changed, skipped or deleted; 14 examples were added.

No migration, no Sidekiq change, no new environment variable, no serializer, route or parameter change, no Anthropic call, nothing in a listing-copy or altered-media path. `app/models/email.rb`, `app/models/user.rb`, `sessions_controller.rb` and `lib/app_jwt.rb` are unchanged.

Deploy target, read from the repo: remotes `heroku` and `origin`; `git log --oneline origin/master..master` prints nothing, so only this branch's commits ship with the merge.

## Run configuration

| | Round 1 |
| :-- | :-- |
| Reviewed | `a9bc3a2c...f57e82be` |
| Claude | §2–§4 of the skill, finished before Codex's output was read |
| Model, effort | `gpt-6-astra`, `max`, as the session header printed it (`codex exec` 0.178.0); session `01a28ba4-0c40-7d91-9250-ae1f4b0ddf24`; 125,091 tokens; 00:11:53–00:17:42 UTC |
| Sandbox | `danger-full-access` in a detached worktree at the reviewed SHA (the `codex sandbox true` probe fails in this container) |
| After | Worktree clean at `f57e82be`, then removed; real tree's HEAD and status unchanged |

The brief listed what is already decided and asked that it not be reported: the sender's 500 on an SMTP failure and its timing, which of two active users sharing an address is mailed, overlapping requests on one link, a blank or malformed password with a valid link, `lib/app_jwt.rb`'s argument order, the session payload listing a deleted account, and `User#scheduler` reading deleted accounts.

## Findings

**Codex:** "No actionable findings survived this review." It ran the 38 examples of the two changed spec files and six request probes of its own; all passed. It did not run the full suite.

**Claude:** no finding against the diff.
- The sender's query is one statement; the user is then loaded from the chosen row as before. No N+1.
- The chosen row can be a non-primary active row; the mail still goes to the user's primary, as before.
- For all 4346 active users with a primary in the restore, their own address selects an active row of theirs, so U4 refuses no active user's link. Both kinds of link carry that address (plan §11a).
- One cosmetic leftover, by the engineer's instruction to guard the address only: in the HTML part a ` |` stays after the scheduler's phone when there is no address.
- `rubocop` on `app/mailers/notifier.rb`: 16 to 17. The `&.` adds a `Metrics/PerceivedComplexity` offense to a method already over the limits. Accepted and recorded in the plan.

## Left as found

Listed in the plan (§9, §11a) and in the codebase notes: two active users sharing one address (S1); a token rotated with no mail for a user with only a non-primary active row (S1); the admin link for a user with no primary; `User#scheduler` and the session query reading deleted accounts; the 25 users with no account.

## Pre-deploy checklist

- No migration, no environment variable, no ordering. Rollback is a revert of the merge.
- After release: plan §9 steps 1–5.
