# Review record — S0-A.1 master password authentication guard, insgt-api

**Date:** 2026-12-18
**Branch:** `fix/s0-a-1-master-password-guard`, base `f22cdfc2` (`master`). Round 1 read `38bebce6`. Round 2 read `5384fe68`. Final HEAD `2442aa0f`.
**Skill:** `predeploy-review-rails`, with the Codex step
**Rounds:** two, the skill's limit. No production finding in either. Three spec fixes followed, all in `spec/requests/sessions_create_spec.rb`. **The fix made after round 2 (`2442aa0f`) has not been read by a reviewer.** A third round is the owner's call.

Nothing under `app/` changed after `38bebce6`: `git diff --stat 38bebce6..2442aa0f` names the one spec file.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `f22cdfc2...38bebce6`, 4 files | `38bebce6...5384fe68`, the two fix commits, and the spec file as it stood |
| Claude | §1–§4 of the skill, finished before Codex's output was read | The split checked variant by variant against the grouped examples |
| Model, effort | `gpt-6-astra`, `max`, as the run header printed it (`codex exec` 0.178.0); 46 commands, 124,270 tokens; 10:32:26Z–10:39:37Z | `gpt-6-astra`, `max`; 21 commands, 84,934 tokens; 10:44:39Z–10:48:34Z |
| Sandbox | `danger-full-access` in a detached worktree at the reviewed SHA, tracked files only (the `codex sandbox true` probe fails in this container) | the same |
| After | Worktree clean at `38bebce6`, then removed; real tree's HEAD and status unchanged | Worktree clean at `5384fe68`, then removed; real tree unchanged |

Codex booted no Rails process and ran no request spec in either round: a normal boot loads `.env`. It ran in-memory probes with synthetic credentials. It read no `.env` file and did not look up `ACCOUNT_PASSWORD`.

Deploy target, read from the repo: `git remote -v` names `heroku` (`insgtapi`) and `origin`. `git log --oneline origin/master..master` prints nothing: `master`, `origin/master` and `heroku/master` are all `f22cdfc2`, so only this branch's commits ship with the merge.

No migration, no Sidekiq change, no new environment variable, no serializer, route or strong-parameter change, no Anthropic call, nothing in a listing-copy or altered-media path. Both reviewers agree.

## The two confirmations the owner asked for by name

1. **No other caller of `user_not_authenticated?` survives its change of arguments.** `git grep -n "user_not_authenticated?"` prints the definition (`app/controllers/sessions_controller.rb:167`) and one call (`:97`), which passes both arguments. `[claude+codex]`
2. **The predicate checks encoding before `blank?`.** `:182` requires `valid_encoding?` of both strings before `:183` calls `blank?` on either. `[claude+codex]` Codex added that `include?("\0")` at `:75` can raise `Encoding::CompatibilityError` on an invalid UTF-16 string, and that such a request fails earlier, in Rack, on both revisions; it found no newly reachable exception. Not a finding.

## Round 1 — findings and dispositions

Blockers: none. Production findings: none.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | should-fix `[codex]` | Reset-preservation assertions were vacuous for five refusals. The users in the deleted-phone, digit-email, contact-ownership and spaced-password examples never had their reset fields seeded, so "unchanged" compared nil with nil. Verified at the cited lines. It implements the plan's D11, which the spec had applied to the main fixture only. | Fixed, `f9f754d5`. `seeded_row_state` seeds the fields and asserts them present before every refusal snapshot. Shown both ways with one break (`User.update_all(reset_token: nil, reset_at: nil)` at the top of `create`): the five examples stayed green before the fix and went red after it. |
| 2 | nit `[claude+codex]` | Grouped regression variants stop at the first failure, so a red run showed one variant per group. The owner raised the same point at the verification gate. | Fixed, `5384fe68`. One example per variant for B1–B4, B9, B21, B24, B31 (a) and (b), B39, B40 and B42: 60 examples became 92. Run against the base controller, 54 are red, each on its own. |

Claude's own pass (§2–§4) found nothing further: the early returns render once and return false as the inline render did; `create` falls through to the same implicit `create.json.jbuilder` render; nothing reads `ENV['ACCOUNT_PASSWORD']` but the predicate and `lib/tasks/cypress_users.rake:12`.

## Round 2 — findings and dispositions

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | — | Round 1 finding 1: resolved. Every refusal snapshot uses `seeded_row_state`. | — |
| 2 | — | Split audit: all 43 requests of the 11 split examples are present; no example became vacuous; every example stubs the master password before its request. | — |
| 3 | nit `[codex]` | B41 still grouped requests: two that assert the new `secure_compare` call, and five that assert no call, two of which change outcome (200 to 422). | Fixed, `2442aa0f`: seven examples. Against the base controller four are red (the two calls, and the two that used to return 200); with the comparison replaced by `==`, the two call examples are red and nothing else. **Not read by a reviewer.** |

Production reread: no additional finding.

## Examples that still share variants

Not findings: each is a characterization that is green on the base and after, so no red run depends on a later variant. An example of this kind stops at its first failing variant.

B6 (four blank passwords), B7 (three settings), B11 (three shapes), B13 (three), B14–B17 (two each), B18 (four settings), B19 (two), B20 (two settings), B25 and B26 (ordinary then master, per identifier and per role), B27's body example (two passwords), B29 (two), B34 (two channels), B36 (four refusals).

## Not counted

One run in the implementation loop was void and is not evidence: U3's deliberate break first failed to apply, because its text matched two lines (`sessions_controller.rb:95`, the new guard in `create`, and `:122`, the existing guard in `check_verify`). The spec stayed green on an unchanged controller. The rerun, on `:95` alone, was red (8 failures).

## Out of scope, recorded as follow-ups (S0-A §M.12)

`username` type check; a digit in the only email with no active phone; the response-time difference between no user and a wrong password; Cypress typing the master value into its command log (insgt-ops). `PUT /sessions/reset_password` at `:230` is already in §M.6.

## Checks at the final HEAD, `2442aa0f`

| Check | Base `f22cdfc2` | HEAD |
|---|---|---|
| `bundle exec rspec` | 2382 examples, 0 failures | 2492 examples, 0 failures |
| `rails_best_practices -e "db/migrate,vendor" .` | 342 warnings | 342 warnings |
| rubocop, defaults (the repo has no config), controller | 9 offenses | 8 offenses |
| `git diff --name-status f22cdfc2..HEAD` | — | 1 modified, 3 added; under `spec`, three `A` lines only |
