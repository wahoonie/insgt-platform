# Review record — dependency-upgrade-photographers slice PH, insgt-photographers

**Design:** [dependency-upgrade-photographers.md](../dependency-upgrade-photographers.md) v22 (§3 PH, §4 A14, §5 G13–G16). **Plan:** [dependency-upgrade-photographers-slice-ph.md](../../plans/dependency-upgrade-photographers-slice-ph.md).
**Branch:** `feat/honeybadger-error-reporting`, base `043cc9c` (`main`).
**Review:** `predeploy-review-angular`, two rounds. Codex `codex-cli 0.178.0` (`gpt-6-astra`) ran each round in a detached worktree at the reviewed SHA (`-s danger-full-access`). Each time, the read-only verification passed: the worktree was clean at the SHA, and the real repo's HEAD and `git status --porcelain` (empty) were unchanged. The worktree was then removed.

| Round | Reviewed SHA | Commits then |
|---|---|---|
| 1 | `890979d1fa32a41c3561a7089a73fe1f312f4026` | `2d5aa94 7e5aecd 28782fa 131e358 890979d` |
| 2 | `b396ccd8bfad10c5f8b59d0ed0414ef096a8708b` | `2d5aa94 69d436b 5f408b9 0682d71 b396ccd` |
| final | `3ef1c76` | `2d5aa94 990ca58 190768b 78f7db5 3ef1c76` |

Each fix was amended into the commit it belongs to (the branch is unpushed), so the five commits keep their subjects. The rules module and its tests are in commit 2; the reporter's notes in commit 3; the app's CLAUDE.md in commit 5.

## Diff

- `package.json`, `package-lock.json`: `@honeybadger-io/js` pinned at `6.17.4` (17 packages); `test` runs `node --experimental-strip-types --test test/*.test.ts`; `check:built-file-names`; `build:prod` stamps `--define BUILD_COMMIT`.
- `angular.json`: `@honeybadger-io/js` in `allowedCommonJsDependencies`.
- `src/app/core/errors/honeybadger-report.ts` (new): every rule that decides what leaves the browser, with no runtime imports.
- `src/app/core/errors/error-reporter.ts`, `honeybadger-error-handler.ts` (new); `src/app/app.config.ts`: the providers at root.
- `src/environments/environment.prod.ts`: the public browser key; `environment.ts`: an empty key.
- `test/honeybadger-report.test.ts` (new): 35 tests. `tools/check-built-file-names.ts` (new).
- `CLAUDE.md`: the commands and Non-Obvious item 12.

## Findings

### Round 1

**Blockers:**

| # | Source | File:line (at round 1) | Finding | Disposition |
|---|---|---|---|---|
| R1-1 | codex | `honeybadger-report.ts:66` | The text pattern ended a URL at `(`: `…/orders?filter=(active)&token=<token>` kept `(active)&token=<token>`. A path after `:` or after a host with no scheme was never matched | **Fixed.** Every whitespace-delimited word holding `/` is a URL or a path. B20, B21 |
| R1-2 | codex | `honeybadger-report.ts:155` | Free text passes: an email, a phone number or `token=` with no `/`; `Error.name` copied as written | **Partly fixed.** The class name goes through the message's rule (B25). Text with no `/` is what plan decision 6 accepts: **open for the engineer** |
| R1-3 | codex | `honeybadger-report.ts:186` | 6.17.4 generates and parses a backtrace for a notice with no stack, before any `beforeNotify` handler (`honeybadger.js:1879–1886`, `:2064`); `scrubNotice` never touched it | **Fixed.** Frames rebuilt from `file` (path rule), `method` (text), `number`, `column`; `notice.stack` redacted; `cause` and `details` deleted. B22 |

**Should-fix:**

| # | Source | File:line | Finding | Disposition |
|---|---|---|---|---|
| R1-4 | codex | `honeybadger-report.ts:196` | `cgiData` spread kept any other key | **Fixed.** Replaced whole, referrer and cookie explicitly undefined. B23 |

**Nits:**

| # | Source | File:line | Finding | Disposition |
|---|---|---|---|---|
| R1-5 | codex | `honeybadger-report.ts:25` | Sub-actions missing from the list: `contractors`, `order_event`, `sort`, `sort.json`, `update_password`, `reset_password_url`, `reset_password` | **Fixed**, with `not-found`; endpoint fixtures. Plan decision 4 was wrong (20 → 28). B24 |
| R1-6 | claude | `honeybadger-report.ts` (`redactSegment`) | A known segment that carries a frame position (`/sessions/sign-in:1:2`, an inline-script frame) becomes `:id` and loses its position | **Kept.** Fail-closed; loses detail only |

**Found re-reading the round-1 fix (claude), before round 2:**

| # | Finding | Disposition |
|---|---|---|
| R1-7 | Every text pattern backtracked over long input: 40,000 characters took about 0.8 s with the approved rules and 1.6 s with the first fix, inside `ErrorHandler` | **Fixed.** Words found with `\S+`, then tested for `/`; trailing punctuation and text before a URL found by a scan from the end. B26 |
| R1-8 | Checked: zone.js 0.15.1 might wrap a rejected object in an `Error` whose message holds it as JSON | **No finding.** `DISABLE_WRAPPING_UNCAUGHT_PROMISE_REJECTION` defaults to true (`zone.js:2305`, `:2325–2326`), so the original value is thrown. Recorded for P2 in the codebase notes |
| R1-9 | The plan's Mac block said `npm ci`, against design §3 | **Fixed in the plan**: `npm install` with no flag, as P1 |

### Round 2

Codex confirmed every round-1 fix against the installed client.

**Should-fix:**

| # | Source | File:line (at round 2) | Finding | Disposition |
|---|---|---|---|---|
| R2-1 | codex | `honeybadger-report.ts:267` | `redactUrl` kept any scheme as written: `<token>://api.insightphotos.net/orders` survived in a request URL, a fingerprint and a frame's file | **Fixed.** Only `http` and `https` are URLs; anything else is a path. B27 |
| R2-2 | codex | `error-reporter.ts:46` | The client's own stack parse is quadratic in a line's length (one line of 80,000 characters: 2.3 s), before `beforeNotify`; B26 measured only `noticeFor` | **Fixed.** `noticeFor` cuts the redacted stack to 30 lines of 500 characters. Worst case (100 lines of 80,000 `(`): `noticeFor` 5.6 ms, the client's `makeBacktrace` 21.8 ms. B28 |

**Nits:**

| # | Source | File:line | Finding | Disposition |
|---|---|---|---|---|
| R2-3 | codex | `tools/check-built-file-names.ts:26` | The HTML pattern is quadratic on malformed input (`<script ` repeated) | **Rejected.** It reads only the build's own `index.html`, offline |
| R2-4 | codex | `honeybadger-error-handler.ts:20` | A plain `ng build` is a production build (`angular.json:82`) and reports; the comment and the app's CLAUDE.md said it builds no client | **Fixed** in both. The scratch run's development build passes `--configuration development` (an earlier rerun that did not is void) |

Round 2's fixes were not reviewed by a third round, which is the engineer's call.

## Specs added after review

All in `test/honeybadger-report.test.ts`, each seen red before its fix and under deliberate breaks (44 breaks at the final state, all red on the expected tests): B20–B28. Changed in this slice's own tests, not pre-existing: B7's Firefox frame now expects `:id@…` (text joined to a URL), B17's `cgiData` expects the replaced object, and the known-segment count is 28.

## Checked and clean

- No NgRx, OnPush, subscription, timer, lazy-route provider or `ngsw-config.json` change. The providers are root-level, by G13 (no `AppModule`).
- **API contract.** Unchanged; the reporter reads no response body (a rethrown API body is sent by its type only, B15).
- **AB 723 / Fair Housing.** No display code touched.
- **The payload.** A local production build with Honeybadger stubbed, at `3ef1c76`: the two console lines and a rejected object each sent one notice of 31 fields, none outside the field tree read from 6.17.4 before the first run; no `?`, `555`, `phone` or cookie; the `Referer` header is the origin only.
- **The development build** (`--configuration development`) loads the sign-in page with no uncaught error and no notice.
- **The stylesheet** is unchanged from commit 2's: 27 DaisyUI rules added by commit 2's words, listed in the handoff.
