# Review record — S0-A.3 safe archiver error notifications, insgt-order-archiver

**Date:** 2026-12-18
**Branch:** `fix/s0-a-3-safe-error-notifications`, base `98167ec0` (`main`). Round 1 read `ac283c5c`. Round 2 read `57495f87`. Final HEAD `2a93260a`, the owner's comment-only commit after round 2.
**Skill:** none covers a Lambda repo (plan D16). The review is Claude's pass against the plan's §8 trap list and a `codex-review` run over the diff.
**Rounds:** two, the skill's limit. Round 1: two should-fix findings, both fixed. Round 2: none. **The owner's commit after round 2 (`2a93260`) has not been read by a reviewer**; it removes 18 comment lines and adds one blank line, and the code is identical (below). A third round is the owner's call.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `main...ac283c5c`, 6 files | `main...57495f87`, with `ac283c5c..57495f87` (the two fix commits) first |
| Claude | The §8 trap list, finished before Codex's output was read | The two fixes, through the loop: red, green, three breaks |
| Model, effort | `gpt-6-astra`, `max`, as the run header printed it (`codex exec` 0.178.0); 38 commands, 151,613 tokens; 13:36:02Z–13:43:04Z, exit 0 | `gpt-6-astra`, `max`; 35 commands, 132,935 tokens; 13:46:48Z–13:52:20Z, exit 0 |
| Sandbox | `danger-full-access` in a detached worktree at the reviewed SHA, tracked files only (the `codex sandbox true` probe fails in this container) | the same |
| After | Worktree clean at `ac283c5c`, then removed; real tree's HEAD and status unchanged | Worktree clean at `57495f87`, then removed; real tree unchanged |

The brief was `codex-review`'s, with the contract and plan passed by path and six points named: the notification lifecycle of U5 (the timer and its `finally`, the module-level SendGrid state, `maxAttempts: 1`, the total budget); the three decisions made in implementation (`httpStatus` only 400 or 500, `Unknown error`, the new params object); any remaining path from the event, context, an error or a credential to an output; any change in the archive code; tests that cannot fail and the socket guard; the README's commands. Outputs: `/tmp/slice-s0-a-3-safe-error-notifications/codex-review-round1.md` and `-round2.md`, with their logs.

No migration, no dependency or lockfile change, no `serverless.yml` change, no serializer or route, no model call, nothing in an alteration-labeling path.

## What the owner asked the review to check

1. **The break count.** The plan listed 24 before the verification gate; 25 ran. The earlier report's "23" was a miscount. The extra run is `u4-allowlist` (the parser's message restored with the list intact: the response was `Unknown error`, not the echo). One planned break ran in another form: U3's "restore `:99` and mail it" ran as "drop the archive listener's flag", because restoring `:99` alone needs the base's mail code that U1 removed. With five breaks after the gate and three for the review fix, 33 in all.
2. **B49 and the socket guard.** `withSocketConnect` restores the throwing guard in a `.finally` (`test/helpers/load-handler.cjs:39–44`). Two examples after B49 assert that `net.connect` throws the guard's error again, one of them when the swapped example itself fails. Emptying the `finally` turns both red; restoring only on success turns the second red.
3. **B29, B30: does the object stay?** Yes, from source. The upload has settled, so the object is in the ZIP bucket under the manifest's key with the manifest's version (`handler.js:133–134`); the next request finds the version current (`:507–514`) and answers 200, and Rails serves it the same way (`apps/insgt-api/app/models/concerns/order_zip.rb:33–46`). The same at the base. It joins the stream-failure follow-up (S0-A M.14, M.19); no fix here.
4. **U5 and the three decisions**, by Codex: finding 1 below came from U5. Nothing was raised against the three decisions in either round.

## Round 1 — findings and dispositions

Blockers: none.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | should-fix `[codex]` | **SendGrid's timeout does not bound the whole send.** The client's nested axios 0.26.1 stops its elapsed timer when response headers arrive; after that only socket inactivity counts. Codex measured 3.24 s against a synthetic socket with 2500 ms remaining. Verified here: 3,642 ms for a body of nine bytes at 400 ms each, and a body that never arrives is never settled. | Agree. Fixed, `c93abe4`: the send has its own 1000 ms abort deadline, its signal set as a request default of the SendGrid client before every send, cleared in the `finally`. B51: a stub example, two real-client examples (trickling body, absent body) and one that a sent notification leaves no timer running. Breaks: drop the signal; share the parameter read's signal; leave the timer. Each red. Plan D10 and S0-A M.16 record it as a mechanism §E.6 step 7 does not name. |
| 2 | should-fix `[codex]` | **The release install lost `SHARP_IGNORE_GLOBAL_LIBVIPS=1`.** The base README set it; U7's `npm ci` line did not. Verified: `node_modules/sharp/install/check.js` exits 1 when a global libvips is found, which runs a source build that needs `node-addon-api`, and the lockfile has none. | Agree. Fixed, `57495f8`, and in the plan's §9 build block. Not run: the session cannot run the Mac install. |

Claude's own pass found nothing further. Checked: the only `JSON.stringify` calls that reach an output take the diagnostic or a literal object (`handler.js:91`, `:201`, `:253`, `:256`, `:274`, `:293`, `:562`); the only template literal with a request value is the manifest URL (`:317`, as at the base); no `html`, `cause` or `Promise.race`; `sendErrorNotification` has one call site, awaited (`:257`); the archive functions are unchanged from the base; the diff names six paths and one `package.json` line. Before the review, at the verification gate, Claude added three things the owner or the plan's own rule required: B50 for `Unknown error`, the B49 guard examples, and an example for D2's `httpStatus` rule, which had been pinned without one.

## Round 2

Codex: "No actionable findings survived this review of `main...HEAD`, including the two round-two fixes." Its brief asked first about the fix: how `mergeData` treats the signal, a stale or aborted signal left in the client's defaults on a warm invocation, an abort rejecting outside the `try`, and whether B51 can pass without the behavior.

## After round 2

- **`2a93260` chore: remove old commented console lines** (the owner, 2026-12-18). Checked here: every removed line is a `//` comment and the one added line is blank; `handler.js` with comment and blank lines stripped is identical at `57495f87` and `2a93260`, and `getFilePassThroughStream` and `getWatermarkBuffer` stripped are identical to the base. It goes beyond plan D11 ("every other comment stays") by the owner's decision. S4's grep now prints nothing. At `2a93260`: `npm test` 140 pass, the package file 9 pass, `node --check` and `git diff --check` exit 0, the diff names the same six paths.
- **The x64 smoke, before the merge, on the owner's Mac** at `2a93260`: `SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci --os=linux --cpu=x64 --libc=glibc` and `npx serverless@4.45.0 package --stage prod` in a detached worktree; both test files in `public.ecr.aws/lambda/nodejs:22` (`linux/amd64`, `--network none`, digest `sha256:18cfc842…`) against the unpacked artifact: 9 of 9 and 140 of 140. This is the run where §G item 3 is met. Then the listing checks (no `@aws-sdk` or `.env` entry; four `@img/sharp-linux-x64/` entries) and the runtime's SDK versions: 3.1105.0 for all four packages. The artifact holds no SDK of its own and B45 resolves `@aws-sdk/client-ssm` through `NODE_PATH`, so B45 passed against 3.1105.0, not the 3.957.0 of `node_modules`. The real SendGrid client printed `API key does not start with "SG."` for the synthetic key; the message does not include the key.

Line numbers above are of the SHA each round read.

## Not covered by any review

- Nothing has run in Lambda. The runtime's own AWS SDK and the x64 `sharp` binding are first exercised by the release smoke of the plan's §9.
- The `aws` commands of the plan's §9 have not been run. The build and the two `smoke` test lines ran on the owner's Mac before the merge (above); after the merge, row 2 is run again from the merge commit.
