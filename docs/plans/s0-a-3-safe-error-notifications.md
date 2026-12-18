# S0-A.3 / SEC-07 — Safe archiver error notifications — slice plan

**Date:** 2026-12-18. **Status:** approved at the plan gate on 2026-12-18 with the changes recorded in §12; reviewed once (§14); brought to the code as built after the verification gate of 2026-12-18 (§15). **Released to prod on 2026-12-18 (§17).**
**Repo:** `insgt-order-archiver` (`functions/insgt-order-archiver`; single repo, no caller change). **Branch:** `fix/s0-a-3-safe-error-notifications`, cut from `main` at `98167ec0`.
**Platform branch:** `docs/s0-a-3-safe-error-notifications` in insgt-platform, for this plan and the write-back.
**Contract:** `docs/plans/s0-a-security-hotfixes.md` v3, §E (the hotfix), §F (manifest rows for S0-A.3), §G (test rows "3" and the isolation list), §H steps 1, 7–10 (release), §K rows E-3, E-4, O-2. Cited below as "S0-A §…".
**Skill:** `slice-implementation`. There is no slice prompt; Scope is S0-A §E.6 steps 1–8 and Acceptance is §E.14, one line per clause, numbered here.

**Classification.** Visible-values row by content (it changes what the support mailbox, CloudWatch and a failed caller see, and no shared predicate, serializer or enum). S0-A is an unreviewed plan standing in as the design, so the plan review applies whatever the row. Gates: all. The request asked for the survey and the plan in one run, so the survey is §1 and the first pause is the plan gate; the next is after verification.

**Where this file lives.** insgt-platform, as the S0-A.1 and S0-A.2 plans do. Uncommitted until the plan gate passes.

**Approval.** Dan's plan-gate reply of 2026-12-18 is the S0-A §K row B-1 approval for S0-A.3. It authorizes no deployment.

Paths below are relative to `functions/insgt-order-archiver` unless prefixed. Every "current behavior" statement was read at `98167ec0` (`main`, clean, equal to `origin/main`). "Pnn" is a line of the survey probe (§1.3).

---

## 1. Survey

### 1.1 Prerequisites

- S0-A.3 depends on no other hotfix (S0-A §A, §H.7). S0-A.1 and S0-A.2 are released; neither touched this repo.
- `handler.js` is unchanged since S0-A was written: S0-A §B records the archiver at `98167ec0`, which is still `HEAD`, `main` and `origin/main` (`git rev-parse HEAD origin/main`). S0-A §E's line numbers hold; each one cited below was read again.
- Codebase notes exist; their S0-A.3 section says "Not implemented. No entries." It is written at write-back.
- The repo has no tests, no lint configuration, no CI and no `CLAUDE.md` (`git ls-files` prints seven paths: `.gitignore`, `.tool-versions`, `README.md`, `handler.js`, `package-lock.json`, `package.json`, `serverless.yml`). `scripts.test` is the npm placeholder (`package.json:7`).
- **What is deployed is not known from the checkout** (S0-A §E.11). One thing is: `.serverless/insight-order-archiver.zip` (untracked, built 2026-10-27 15:24 for stage `prod`, function `insight-order-archiver-prod-zip`, per `.serverless/serverless-state.json`) holds a `handler.js` byte-identical to `HEAD`'s (sha256 `6bc7c946…` both). If that package is what was deployed, the live `CodeSha256` is `hbwhrdgx24eEo+vylsuJYR6uqj8vW5CSt+/wwTVSfAA=`. §9 row 1 is Dan's check of that. It gates the release, not the implementation (S0-A §L).

### 1.2 The code as it is

| # | Location | What is there |
|---|---|---|
| 1 | `handler.js:33` | `module.exports.zip = async event =>`. The Lambda `context` is not taken. |
| 2 | `handler.js:35–41` | `ENABLED === 'false'` answers 200 `{message: 'Function is disabled'}`. |
| 3 | `handler.js:47–54`, `:451–480` | `getParams`. Fixed messages for a missing body and a missing order id; `'Invalid params: ' + error.message` for a parse failure (`:460`). Any other throw inside it is rendered by `renderErrorPage` with its own message. |
| 4 | `handler.js:184–208` | `getResources`. Forwards `event.headers?.Authorization || event.headers?.authorization` (`:192`). On failure takes `error.response?.data?.message || error.message` (`:204`), mails it with the order id, size, bundle and `JSON.stringify(event)` (`:205`), then throws `Could not get resources: <that message>` (`:206`). |
| 5 | `handler.js:137–149` | The outer catch. Mails name, message and stack (`:140`); answers 500 with `error.message` and, when `NODE_ENV` is `development`, the stack (`:145–146`). |
| 6 | `handler.js:96–106`, `:113–116`, `:125–134` | Archive, stream and file-stream `error` listeners set `archiveError`; `:99` builds it from the error's name, code, message, path and stack. After `s3Upload.done()` the catch mails name, message and stack (`:132`) and answers 400 with `Error uploading to S3: <message>` (`:133`). |
| 7 | `handler.js:411–419` | `renderErrorPage`: 400, `{error: <message>}`, the CORS header. |
| 8 | `handler.js:421–449` | `sendErrorNotification`. Not awaited by any of its three callers. Awaits the SSM read with no rescue; sets `text` and `html` to the same string (`:436–437`); sends inside a detached `async` function; logs `error.response.body` on a failed send (`:445`). |
| 9 | `handler.js:2` | The cold-start line, `NODE VERSION <version>`. Kept (S0-A §E.6 step 8). |
| 10 | `serverless.yml:79–83` | One REST (v1) `http` event, `POST /zip`, `cors: true`, no authorizer. Function timeout 240 s (`:77`). No `architecture` key, so x86_64. No `package` key, so everything that is not a dev dependency or ignored is packaged. |
| 11 | `package.json:17–22` | The four AWS SDK packages are dev dependencies. The 2026-10-27 artifact holds none of them (`unzip -l` lists `@img/sharp-linux-x64`, `@sendgrid/*`, `archiver`, `axios`, `sharp`, and no `@aws-sdk`), so **production runs the SDK the `nodejs22.x` runtime provides**, not the 3.957.0 in `node_modules`. The same artifact holds `README.md`, `package.json`, `package-lock.json` and `.tool-versions`. |
| 12 | `node_modules/@sendgrid/mail/src/classes/mail-service.js:52–58` | `setTimeout(timeout)` sets the client's default request `timeout` (7.7.0, the locked version). |
| 13 | `node_modules/@smithy/node-http-handler/dist-cjs/index.js:264`, `:282`, `:349` | The HTTP handler takes `abortSignal` from the options of `client.send(command, options)` and rejects when it fires. |
| 15 | `handler.js:123`, `node_modules/archiver/lib/core.js:790–804` | `archive.finalize()` returns a promise that rejects with the archive module's own error. The handler ignores the promise, so that failure is an unhandled rejection today, beside the `error` event (plan review, P3). |
| 16 | `node_modules/@smithy/middleware-retry/dist-cjs/index.js:279–281` | Between attempts the SDK's retry middleware waits on a bare `setTimeout`, which no abort signal interrupts. `ssmClient` (`handler.js:12`) keeps the default retries, and `sendErrorNotification` is its only user (`:426`). |
| 17 | `.serverless/cloudformation-template-update-stack.json`, `ApiGatewayMethodZipPost` | In the 2026-10-27 package the gateway's `POST` integrates with the function's unqualified ARN, so `$LATEST`; no alias resource exists. This is the local template, not the live stage. |
| 14 | `apps/insgt-api/app/controllers/orders_controller.rb:477–488`, `application_controller.rb:312–315` (at `f1ff654e`) | `download_files` answers 401 `{errors: 'Not authenticated'}` for an unknown order or a failed token check. A request with no `Authorization` header raises instead (`order_zip.rb:21`, `include?` on nil), which is a 500 (S0-A §J). |

### 1.3 Current behavior, measured

S0-A §E.1's table is read from source and marked [V] or [I]. It was measured for this plan with a throwaway probe kept outside the repo: the real `handler.js` at `98167ec0`, loaded with `vm.compileFunction` and every import replaced, a synthetic `process.env`, a captured console. P20–P23 load the real locked `sharp` 0.34.5 and `archiver` 7.0.1 (the container's arm64 binding). Probe and output: `/tmp/slice-s0-a-3-safe-error-notifications/survey/probe.cjs` (sha256 `b786a4ce…`) and `probe-base-98167ec.txt` (sha256 `464cd347…`), copied to `~/.claude/slice-backups/s0-a-3-safe-error-notifications/`. Node 22.23.4 (`.tool-versions`), exit 0, `git status --porcelain` empty before and after. No network call was made and none could be: no cloud client was constructed.

The event carries `Bearer S0A_AUTH_01` in `headers` and `multiValueHeaders`, a cookie, a query value and a body field, each a distinct sentinel.

| Probe | Request | Measured at `98167ec0` |
|---|---|---|
| P01 (six lines) | manifest API answers 400, 401, 403, 404, 422, 429 | 500 `{error: "Could not get resources: Request failed with status code <n>"}`. **Two mails, two SSM reads.** The first mail holds the Authorization value, the cookie, the body field and the query value; the second holds the stack. `text` equals `html` in both. |
| P02 | API answers 500 with `data.message` | 500, and **the API's message is in the response body**. Two mails; both hold it. |
| P03 | network error | 500 with the resolver's message, hostname included. Two mails. |
| P04 | body is not JSON | 400 `Invalid params: Unexpected token 'S', "S0A_BODY_01 {" is not valid JSON`. **The body is echoed.** No mail. |
| P05, P05a, P06 | no body; empty body; no order id | 400 `Missing required parameters`; the same; 400 `Missing order id parameter`. No mail. |
| P07, P07a | body is JSON `null`; a JSON string | 400 `Cannot read properties of null (reading 'orderId')`; 400 `Missing order id parameter` |
| P16 | `event` undefined | 400 `Cannot read properties of undefined (reading 'body')` |
| P08 | `ENABLED=false` | 200 `{message: "Function is disabled"}` |
| P09, P09a, P11 | no files; manifest without `data`; no file confirmed in S3 | 400 `No files`; the same; 400 `No confirmed files found in S3`. No mail. |
| P10 | ZIP with the same version exists | 200 `{url}`; one signing; no upload |
| P12 | SendGrid rejects with a response body | the response is unchanged; **the provider's body is written to the console, once per mail** |
| P13, P13a | SSM rejects; SSM answers with no `Parameter` | the response is unchanged; no mail; **two unhandled rejections**, the first with the provider's message |
| P14, P14a | the header named `AUTHORIZATION`; `authorization` | forwarded as `undefined`; forwarded. The mail holds the value either way. |
| P15 | no headers, query or `requestContext`; no context | no throw; 500; two mails |
| P17 | `orderId` is `../users?x=1#` | requested URL `…/orders/../users?x=1#/download_files`, unescaped |
| P17a | `size: "huge"`, `bundle: "nope"` | forwarded as `web`, `standard` |
| P20 | two files, real `sharp` and `archiver` | 200 `{url}`; one upload, key `order.zip`, `application/zip`, `Metadata.version`; the ZIP lists `First.jpg`, `Second.jpg` in manifest order |
| P21 | `Upload#done` rejects with a signed URL in its message | 400 `Error uploading to S3: <message>`, **the signed URL in the response**; one mail holding it |
| P22, P23 | one source object fails to read; a file with an unsupported extension | **the handler never returns** (3 s probe limit). No mail, no upload result. |

The mail counts are what the stubs allow: every stub resolves at once. In Lambda the sends are not awaited, so delivery is not guaranteed (S0-A §B, SEC-07 row).

Four things the measurement adds to S0-A §E:

1. **Every failed manifest call mails twice, 4xx included, and the first mail carries the caller's credential.** S0-A §E.1 says "attempts"; with stubs that resolve, both arrive.
2. **Three responses carry text the Lambda did not write**: the API's own message (P02), the network error (P03) and the upload error (P21). S0-A §E.1 lists these as message reflection; they are confirmed, the signed URL included.
3. **A failed SSM read is an unhandled rejection** (P13). What the Lambda runtime does with one was not measured.
4. **A stream failure does not reach the upload catch at all** (P22, P23). S0-A §E.5 has a row "Upload/stream/archive failure handled by upload catch: 400, one notification". For a failed source read or an unsupported file type, nothing ends the stream the upload is reading, so `s3Upload.done()` does not settle. Measured with the real `archiver` and a stub upload that reads its body to the end; with the real `Upload` it is inferred. See D12 and §12, item 1.

### 1.4 Callers and collisions

- **insgt-ops production does call this Lambda.** `apps/insgt-ops/src/environments/environment.prod.ts:22` sets `zipEndpoint` to `kagyfmwcia…/prod/zip`, and `kagyfmwcia` is this service's prod API: `README.md:11`, and the stack outputs in `.serverless/meta.json` of the 2026-10-27 prod package. The raw-photos ZIP button (`RawPhotoService#downloadZipUrl`) posts `{orderId}` there with the user's JWT. It does not call `functions/insgt-raw-archiver`, whose prod API is `0uv4shjx5j` by its own `README.md:8`; nothing in the workspace names that id (`git grep -n -F 0uv4shjx5j` in every repo prints only that README line). So the button asks this Lambda for the order's processed-photo ZIP, not its raw photos, and by source is refused (§9 row 5).
- **Nobody reads the error text.** insgt-ops shows a fixed snackbar and ignores the body (`apps/insgt-ops/src/app/orders/raw-photos/order-raw-photos.component.ts:73–78`, `processing/dashboard/daily-tasks.component.ts:204–209`). Rails ignores the response entirely (`apps/insgt-api/app/models/concerns/order_zip.rb:126–134`). insgt-app reaches the Lambda only through Rails (S0-A §E.1). So fixed messages change nothing a caller acts on. Callers outside the workspace are not known (S0-A §E.1).
- `test/` does not exist in the repo; no file is named `load-handler` or `*.test.cjs` (`git ls-files`, above). The names S0-A §F introduces are free.
- No serializer, route, enum or permitted param changes. The success response and every status code are unchanged.

### 1.5 Patterns to copy

None in the repo: it has no tests. The pattern is the survey probe itself (`probe.cjs`), which is the loader S0-A §E.9 describes and has run against the real handler. `functions/insgt-site-sls/test/` is the nearest tested function and uses plain Node scripts, not `node:test`; nothing is copied from it.

### 1.6 Found and left out of scope

- **The stream-failure hang** (P22, P23). Archive logic; a follow-up (§12, item 1).
- **A failed archive can be stored and then served.** When an archive or file-stream listener fires and the upload still settles (B29, B30), the caller gets the 400, but the object is already in the ZIP bucket under the manifest's key with `Metadata.version` set to the manifest's version (`handler.js:133–134` at the branch head). The next request for the same order, size and bundle finds that version current (`zipAlreadyExists`, `:505–514`) and answers 200 with a link to it (P10); Rails serves it the same way (`apps/insgt-api/app/models/concerns/order_zip.rb:33–46`). So a ZIP with a missing or truncated entry is served until a photo changes. The same at the base. It joins the stream-failure follow-up; no fix here (D12).
- **`orderId` is interpolated into the manifest URL unescaped** (P17). A caller can point the forwarded request at another API path with their own header. Request validation, not diagnostics. Follow-up.
- **A missing `Authorization` header is a Rails 500**, so it still produces one mail per request after this slice (S0-A §E.6 "Amplification boundary", §J).
- **Sibling functions have the same notifier shape.** `functions/insgt-import/handler.js:82–109` and `functions/insgt-photographer-uploader/handler.js:30–132` mail error text and stacks; `functions/insgt-resource-downloader/handler.js:216` logs `error.response.body`. The first two are bucket-triggered; the resource downloader is HTTP (`GET /download`, its `serverless.yml:77–80`). S0-A names none of them. Follow-up; not read further here.
- **`functions/insgt-raw-archiver`** (added at the plan gate). HTTP, `POST /zip`, no authorizer (`serverless.yml:45–48`), `nodejs14.x`, Serverless 3. It has no notifier and no SendGrid: no mail leaves it. It forwards `event.headers.Authorization` to `raw_download_files` (`handler.js:91–101`) and answers 400 with `error.message` (`:82–84`), so it reflects the same kind of text this slice removes here. No caller in the workspace (§1.4) and no `.serverless` state in its checkout. Whether it is deployed is §9 row 0. Its tree has uncommitted changes to `README.md` and `package-lock.json` that predate this work and are untouched.
- **The three API ids.** `kagyfmwcia`: this service, prod (above). `4qz0unbu37`: named as the dev endpoint by this repo's `README.md:17` and by the raw archiver's `README.md:14`, the same id for two services, so one README is wrong; no state file holds it. `jpw4vmyxxi`: only `apps/insgt-ops/src/environments/environment.ts:28`; no README and no state file. The only `.serverless` state for this service is the prod package. Which dev stage exists is §9 row 0.
- **The `dev` stage is not isolated** (`serverless.yml:6–15`). `BUCKET` is `insgt-zip` and `SOURCE_BUCKET` is `insgt`, the same as prod. `SUPPORT_EMAIL` is the same address as prod. `API_ENDPOINT` is an ngrok tunnel hostname, `0b233b50dc39.ngrok-free.app`, which reaches a developer's machine only while that tunnel runs. So a request to the dev stage never reaches a Rails 500 on its own: with the tunnel down the manifest call gets whatever ngrok answers. See §9's dev row.
- **The ops ZIP buttons are a defect of their own.** Two screens call `RawPhotoService#downloadZipUrl` (`apps/insgt-ops/src/app/raw-photos/store/raw-photo.service.ts:56–58`): the raw-photos page (`orders/raw-photos/order-raw-photos.component.ts:73–78`) and the daily-tasks dashboard (`processing/dashboard/daily-tasks.component.ts:204–209`). Both post the same `{orderId: order.token}` with the user's JWT to this Lambda's prod endpoint, so they share one fate: by source the manifest call is refused and the user sees the snackbar (§9 row 5a), while the raw archiver they were presumably written for has no caller. Follow-up: rewire them to the raw archiver or remove them, decided after §9 row 0 shows whether the raw archiver is deployed.
- **What a deployed `dev` stage would be.** The manifest decides both sides of the archive: each source object is read from `file.s3Bucket` and `file.s3Key` (`handler.js:350`, `:536` at the branch head; the function's role may read `SOURCE_BUCKET`), and the ZIP is written to `BUCKET` under `resources.data.filename` with `resources.data.version` (`:133–134`). On `dev` both buckets are prod's and the manifest comes from whatever answers at the tunnel hostname. So a deployed dev stage is a public, unauthenticated endpoint that reads the prod source bucket and writes the prod ZIP bucket as directed by whoever holds that hostname. Follow-up: if §9 row 0 finds a dev stage Dan is not using, he removes or disables it.
- The commented dumps in `getFilePassThroughStream` and `getWatermarkBuffer` (`:224–265`, `:351`). Not in a touched branch (D11).

---

## 2. Decisions this plan pins

Each is a gap S0-A §E leaves open, or a point where the measurement disagrees with it.

| # | Decision | Rejected, and why |
|---|---|---|
| D1 | **The loader uses `vm.compileFunction` in the test process's own context**, passing `require`, `module`, `exports`, `process` and `console` as parameters. | S0-A §E.9's "fresh `node:vm` context". A new context has its own `Error`, `Promise` and `Buffer`, so streams and `instanceof` across the boundary need shims. S0-A calls the VM a dependency-injection technique, not a security boundary; this is the same technique, and it is what the probe ran. Amended in the write-back. |
| D2 | **The diagnostic has exactly these keys, in this order:** `operation`, `category`, `httpStatus` (only the number 400 or 500, the two statuses a failure answers with; for any other value the key is omitted, not written as `unknown`: B47's second example passes `200`, `404`, `502`, `'500'`, `500.5`, `NaN`, a sentinel string, an object, an array, `null` and `undefined`, and finds no `httpStatus` key each time), `downstreamStatus` (only an integer 100–599), `invocationId` (only when it matches `/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`), `timestamp` (`new Date().toISOString()`). Built by naming each field; nothing is spread or copied. | A `service` or stage field: S0-A §E.5 omits both. |
| D3 | **Operations:** `parse_request`, `get_resources`, `select_files`, `upload_archive`, `handler`, `send_notification`. **Categories:** `invalid_request`, `no_files`, `no_confirmed_files`, `downstream_client_error` (status 400–499), `downstream_server_error` (500–599), `downstream_unreachable` (no usable status), `upload_failed`, `internal_error`, `notification_failed`, `notification_skipped`. A value outside either list is written as `unknown` (B47). | Free-form strings (S0-A §E.6 step 2). |
| D4 | **Expected failures, which never mail:** `invalid_request`, `no_files`, `no_confirmed_files`, `downstream_client_error`. Everything else mails once. | Suppressing by HTTP status alone: the 400 of an upload failure is operational. |
| D5 | **`getResources` throws an instance of one module-private class** holding the operation, the category and the validated status, with a literal message. The outer catch recognizes it by `instanceof`; any other thrown value is `handler` / `internal_error`, whatever properties it has. | Reading `error.category` off whatever was thrown: an upstream error object could then choose its own category. |
| D6 | **Response bodies, all `{error: <literal>}`:** API failure 500 `Could not get resources`; upload failure 400 `Error uploading to S3`; anything else 500 `Internal server error`; parse failure 400 `Invalid params`. The `stack` key is gone in every environment. The four existing fixed messages keep their text. **`renderErrorPage` holds the six 400 messages in a list and answers 400 `Unknown error` for anything else**, a seventh literal. No request reaches it: every caller passes one of the six. It is kept because it is a second layer that works: with the parser's message restored in `getParams` and the list intact, the response was `Unknown error` and not the echo (the `u4-allowlist` run of §4). B50 pins it through the exported function (D18); passing the argument through instead turns B50 red. | Keeping the message suffixes: they are the reflection (P02, P03, P04, P21). Removing the list: `renderErrorPage` would again print whatever a later caller hands it. |
| D7 | **A body that parses to something other than an object with an `orderId` is 400 `Missing order id parameter`**; an `event` that is not an object, or a body that is not a nonempty string, is 400 `Missing required parameters`; a Buffer or object body is refused, not coerced (B33). **`getParams` returns a new object holding only `orderId`, `size` and `bundle`**, so no other field of the parsed body travels further. Nothing downstream reads another field, so this has no example of its own; B4, B5 and B6 pin the three values that do travel. | Leaving P07 and P16 as they are: they answer with a `TypeError`'s text. |
| D8 | **Log lines.** One line per failed invocation, `JSON.stringify(diagnostic)`: `console.log` for an expected failure, `console.error` for the rest. It is written before the notification is attempted. A second line, `console.error`, only when the notification failed or was skipped: `operation: send_notification`, the category, `invocationId`, `timestamp`. Validation failures and the two no-files answers gain a line they do not have today. | One line written after the notification: lost if the invocation dies while mailing. No line for validation failures: S0-A §H's monitoring table wants the category counts. |
| D9 | **The mail** has exactly `to`, `from`, `subject`, `text`. `text` is `JSON.stringify(diagnostic, null, 2)`, the same object as the log line. `to`, `from` and `subject` are as today. | Keeping `html` with escaping (S0-A §E.4). |
| D10 | **Notification budgets** as S0-A §E.6 step 7: an `AbortController` aborted by the handler's own 1000 ms timer (cleared in a `finally`), its signal passed to `ssmClient.send(command, { abortSignal })`. Changed in U5 from `AbortSignal.timeout(1000)`, whose timer does not keep the event loop alive: a wait that holds nothing else open could then end the process before the abort fires. Observed by Dan outside the repo, on Node 22.23.5 with a wait that holds nothing open: `AbortSignal.timeout(1000)` let the process exit at 2 ms with the abort never fired; an `AbortController` on its own timer fired at 1,004 ms. Not run here. Then `sgMail.setTimeout(1000)`, **and a second deadline of the same kind for the whole send**: 1000 ms, its signal set as a request default of the SendGrid client (`sgMail.client.setDefaultRequest('signal', …)`) before every send, its timer cleared in the same `finally`. The client's timeout stops counting when response headers arrive (the review's round 1 measured 3.24 s against a body that trickled, 3.6 s here), so it alone does not bound the send. The default is set through the client's base options because `mergeData` copies those by reference and would flatten a signal passed any other way (`node_modules/@sendgrid/helpers/helpers/merge-data.js:17–30`). Skipped when `context.getRemainingTimeInMillis()` is below 2500. When the context has no such function, or it throws or returns a non-number, the notification is attempted. **The SSM client is built with `maxAttempts: 1`**: the SDK's wait between retries ignores the signal (row 16 of §1.2), so the abort alone does not bound the read. The client has no other user. No retry of the send either. | `Promise.race` (S0-A §E.6 step 7 rules it out). Skipping when the remaining time is unknown: a local or test invocation would then never mail. |
| D11 | **Commented dumps removed** (Dan's commit 16 then removed the rest, comment-only; §6): `:43`, `:50`, `:52`, `:57`, `:71`, `:98`, `:104`, `:114`, `:131`, `:138–139`, `:186`, `:201–203`, `:413`: the ones in branches this slice edits. Every other comment stays. | Removing all of them: S0-A §E.6 step 4 says no unrelated cleanup. |
| D12 | **`archiveError` becomes a boolean** set by the three listeners. `archive.finalize()` gains a `.catch` that sets the same boolean and keeps nothing of the error (row 15 of §1.2). Nothing else in the archive path changes, and the stream-failure hang stays (§12, item 1). The "archive or stream error" case of S0-A §E.9 is tested where the code can reach it: a listener fires and the upload still settles (B29, B30). | Ending the upload stream on a failure: that is a change to archive behavior, which S0-A §E.3 excludes. |
| D13 | **Test isolation.** S0-A §G items 1–3 (a disposable checkout, a dedicated database, egress denied at the container) are not met, as for S0-A.1 and S0-A.2. What stands in: the repo has no `.env` and loads none; the handler sees a synthetic `process.env` object; the loader throws on any import it was not given; and the test helper replaces `net.Socket.prototype.connect` and `dns.lookup` with functions that throw, for the whole test process. The handler shares the test process's globals (D1), so `globalThis.fetch` is in its reach with no `require`: the socket guard is what stops it. B12 proves each, `fetch` and `https.request` included. Accepted at the plan gate: §G is amended, not met. The one run with egress really denied is §9's `--network none` container. | Egress denial at the container: a change to the dev container, not to this slice. |
| D14 | **Test files ship in the Lambda artifact**, as `README.md` does today (row 10 of §1.2). They hold only synthetic sentinels and nothing loads them. The x64 smoke of §9 runs from the unpacked artifact because of it. | A `package.patterns` exclusion: a `serverless.yml` change, which S0-A §E.3 excludes. Accepted at the gate. |
| D15 | **`npm test` is `node --test test/handler.test.cjs`.** The package smoke is run by its own command (S0-A §E.10), since it needs the native binding of the machine it runs on. | Bare `node --test`: it would run `test/helpers/load-handler.cjs` as a test file. |
| D16 | **Adversarial review.** No predeploy review skill covers a Lambda repo. The review is the session's own pass against §8's trap list and a `codex-review` run over the diff at effort `max` (a credentials boundary). | Skipping the second opinion because no skill names the repo. |
| D17 | **Real timers.** B38 waits the real second for the abort, and B45 and B49 the real clients' own. | `node:test` mock timers. They could drive the handler's own timer now that D10 uses one, but not the timers inside the real SDK and SendGrid clients of B45 and B49, and a mocked second would no longer show that the handler's timer is what holds the invocation open. Three real seconds in all. |
| D18 | **`buildDiagnostic` and `renderErrorPage` are exported** beside `zip`, each for one example: the `unknown` fallback of D3 (B47) and the `Unknown error` fallback of D6 (B50) cannot be reached through the handler. The rule: a fallback is tested or it goes. Both stay, as the layer that holds when a later edit passes something unlisted. | Leaving a fallback untested, or dropping it. |

---

## 3. Approach, per unit

Plain CommonJS in the one file, written like the code around it. No new dependency, no injection framework in production code.

| Unit | Change |
|---|---|
| U0 | `test/helpers/load-handler.cjs` (the probe's loader, with the socket and DNS guards of D13), `test/handler.test.cjs` with the examples that are green at the base, and `scripts.test` (D15). No production change. |
| U0b | `test/archive-package.test.cjs`: the real `sharp` and `archiver`, cloud clients stubbed, ZIP read back with `zlib` and a hand-read central directory. No production change. |
| U1 | The boundary. `zip(event, context)`; `buildDiagnostic`; the private failure class (D5); `getResources` loses its mail and throws the safe failure; the outer catch builds one diagnostic, logs it, mails it as text only (D9) and answers with D6's literals. The mail is still not awaited here. |
| U2 | Expected failures do not mail (D4). |
| U3 | The upload catch: the boolean of D12, the `.catch` on `finalize()`, D6's literal, the diagnostic, one mail. |
| U4 | `getParams` and `renderErrorPage`: D7, the literal for a parse failure, and the log line for each expected failure (D8). `renderErrorPage` takes a literal and a category, never an error. |
| U5 | The notification lifecycle: awaited by its one caller; one `try` around the SSM read, the key check, the SendGrid setup and the send; the budgets of D10, with `maxAttempts: 1` on the SSM client; `:445` removed; the second log line of D8. |
| U6 | The commented dumps of D11. |
| U8 | After the verification gate: `renderErrorPage` exported and B50 (D6, D18). Then, test only: the two B49 guard examples, and B47's `httpStatus` example (D2). |
| U7 | `README.md`: testing, building from the lockfile, the artifact checks, the code-only release, and recovery without the raw notifier (S0-A §E.11, §E.13). The unpinned `npm install … sharp` lines are replaced by `npm ci` with the same platform flags. The release section says two things about a code-only update: the CloudFormation stack still records the 2026-10-27 artifact, so the next full `sls deploy` must be from a commit that contains this fix, and a rollback of a later failed stack update restores the old code, so §9 row 3's checksum is read again after any stack operation. After the verification gate, its own commit: the container smoke is a shell function, as in §9. |

Runtime: an unexpected failure now waits for the notification, at most about two seconds (D10) on a path that is already an error. Success paths gain nothing.

**Contract impact.** None across repos. Status codes and the `error` key are unchanged; the text after the colon goes, and no caller reads it (§1.4). **Model spend.** None: no model call. **Migrations.** None.

---

## 4. Spec plan

Node's built-in runner, `node:test` and `node:assert/strict`, on the repo's Node 22. Every example loads a fresh copy of the handler through the loader. The sentinels are S0-A §G's (`Bearer S0A_AUTH_01`, `S0A_COOKIE_01`, `S0A_BODY_01`, `S0A_QUERY_01`, `S0A_ERROR_01`, `S0A_CONFIG_01`, signed URLs under `https://example.invalid/`), plus a provider-body sentinel and a synthetic SendGrid key. "No sentinel" always means: in no key or value of any mail payload, no argument of any console call, no response body, and no unhandled-rejection reason.

S0-A has no contract spec and this slice adds none: the invariants are the handler's own outputs, and `test/handler.test.cjs` is where they are pinned.

### Boundary cases

"Base" is `98167ec0`. A base value with a P number was measured there; "reasoned" was not, and is run in U0 or as the unit's red.

| # | Case | Expected after the slice | Base | Unit |
|---|---|---|---|---|
| B1 | `ENABLED=false` | 200 `{message: 'Function is disabled'}`; no API call | same (P08) | U0 |
| B2 | ZIP reuse | 200 `{url}`, CORS header; no upload; signed once with `expiresIn: 604800` for `BUCKET` and the manifest's filename | same (P10; the expiry reasoned from `:173`) | U0 |
| B3 | fresh archive, `sharp` and `archiver` stubbed | one upload with `Bucket`, `Key`, `ContentType: application/zip`, `Metadata.version`; one `append` per confirmed file, in manifest order, named by `filename`; `finalize` once; 200 `{url}` | same (P20 for the upload and the order; the stub calls reasoned) | U0 |
| B4 | size absent, `print`, `web`, anything else | forwarded as `web`, `print`, `web`, `web`; resize called with 1800×1200 or 3360×2240, `fit: inside`, no enlargement | same (P17, P17a; dimensions reasoned from `:20–27`, `:286–291`) | U0 |
| B5 | each of the three bundles; absent; unknown | forwarded as itself; `standard`; `standard` | same (P17, P17a) | U0 |
| B6 | manifest request | `GET <API_ENDPOINT>/orders/<orderId>/download_files` with `params {size, bundle}`; `Authorization` taken from `Authorization` or `authorization` only; `AUTHORIZATION`, `multiValueHeaders` and cookies forward nothing | same (P01, P14, P14a) | U0 |
| B7 | no body; empty body; no order id | 400 `Missing required parameters`; the same; 400 `Missing order id parameter` | same (P05, P05a, P06) | U0 |
| B8 | no files; manifest without `data`; none confirmed | 400 `No files`; the same; 400 `No confirmed files found in S3` | same (P09, P09a, P11) | U0 |
| B9 | one of two files is not in S3 | the archive gets the other one only | reasoned from `:399–409` | U0 |
| B10 | status and keys of the two failure answers | API failure: 500, keys exactly `error`; upload rejection: 400, keys exactly `error`; CORS header on both | same (P01, P21) | U0 |
| B11 | every success path | no mail, no SSM read, no console call but the cold-start line | same (P10, P20) | U0 |
| B12 | isolation (D13) | the loader throws on `require('http')`; the handler's `process.env` is the synthetic object and holds no key of the real one; `net.connect`, `fetch` and `https.request` to a literal address are each stopped by the guard in the test process | new | U0 |
| B13 | real `sharp` and `archiver`, two JPEGs, `web` | a ZIP whose entries are the manifest's filenames in order; each inflates to a JPEG no larger than 1800×1200 | P20 for the listing; the decode reasoned | U0b |
| B14 | the same with `print`, and a PNG source | within 3360×2240; the PNG entry is a PNG | reasoned from `:304`, `:358–370` | U0b |
| B15 | API 500, sentinels in headers of three casings, `multiValueHeaders`, cookies, body, query, path parameters, `requestContext`; in the Axios error's message, `response.data`, `config.headers`, `request`, `cause` and a signed URL; CR, LF and markup in the order id | one mail; its keys are exactly `to`, `from`, `subject`, `text`; `to` is `SUPPORT_EMAIL`, `subject` is `Insight Order Archiver Error`; `text` parses to an object whose keys are D2's; no sentinel anywhere in the payload | two mails, four keys plus `html`, sentinels (P02) | U1 |
| B16 | the same request | 500 `{error: 'Could not get resources'}`; one `console.error` line that parses to the same diagnostic; no sentinel in either | body holds the API's message (P02); no line | U1 |
| B17 | network error, no response | 500, the same body; `downstream_unreachable`; no `downstreamStatus` key; one mail | message reflected (P03) | U1 |
| B18 | a status that is `'500'`, 999, 99, `NaN`, 500.5 or an object | no `downstreamStatus` key; `downstream_unreachable`; one mail | reasoned | U1 |
| B19 | `NODE_ENV=development`, any failure | no `stack` key | reasoned from `:146` | U1 |
| B20 | signing rejects with a signed URL in its message | 500 `{error: 'Internal server error'}`; `handler` / `internal_error`; one mail; no sentinel | reasoned: message reflected (`:145`) | U1 |
| B21 | the thrown value is a string, `undefined`, or an object with `category`, `operation`, `message` and `toString` all set to sentinels | `handler` / `internal_error`; none of its properties appears | reasoned | U1 |
| B22 | `awsRequestId` a UUID; absent; not a UUID; 200 characters; a UUID followed by CR LF and text | included; omitted in the other four | no id at all (reasoned from `:33`) | U1 |
| B23 | any failure | `timestamp` matches the ISO UTC form; the log line is one JSON object with no key outside D2 | no line | U1 |
| B24 | a REST v1 event with every optional field; a v2-shaped event (`cookies`, `rawQueryString`, lower-case headers); an event with only a body, and no context | no throw; diagnostics as B15; forwarding as B6 | no throw (P15) | U1 |
| B25 | API answers 400, 401, 403, 404, 418, 422, 429 | 500 `Could not get resources`; **no mail and no SSM read**; one `console.log` line, `downstream_client_error` with the status | two mails each (P01) | U2 |
| B26 | API answers 500, 502, 503 | one mail, one SSM read, `downstream_server_error` with the status | two mails (P02) | U1 |
| B27 | three unexpected failures and three expected ones through one loaded handler | three mails in total | reasoned | U2 |
| B28 | `Upload#done` rejects with a signed URL in its message | 400 `{error: 'Error uploading to S3'}`; `upload_archive` / `upload_failed`; one mail; no sentinel | URL in the body and the mail (P21) | U3 |
| B29 | the archive emits `error` (name, code, message, path and stack all sentinels) and the upload resolves | as B28 | reasoned from `:97–100`, `:127–129` | U3 |
| B30 | a file stream emits `error` and the upload resolves | as B28 | reasoned from `:113–116` | U3 |
| B31 | a body that is not JSON, holding a sentinel, markup and CR LF | 400 `{error: 'Invalid params'}`; no mail | body echoed (P04) | U4 |
| B32 | a body of `null`, `[]`, `1`, `"text"`, `{}` | 400 `Missing order id parameter` | `null` answers with a `TypeError`'s text (P07); a string is already this (P07a); the rest reasoned | U4 |
| B33 | `event` undefined or null; a body that is an object or a Buffer | 400 `Missing required parameters`; no manifest call | undefined answers with a `TypeError`'s text (P16); the rest reasoned | U4 |
| B34 | each expected failure of B7, B8, B31–B33 | one `console.log` line: `parse_request` / `invalid_request`, or `select_files` with `no_files` or `no_confirmed_files`; `httpStatus` 400; no mail | no line | U4 |
| B35 | the send resolves only when the test releases it | the handler's promise is still pending until then | not awaited (`:132`, `:140`, `:205`) | U5 |
| B36 | SendGrid rejects with a sentinel in `response.body` | the archive response is unchanged; one send, no second SSM read; a `send_notification` / `notification_failed` line; no sentinel | the body is logged (P12) | U5 |
| B37 | SSM rejects with a sentinel message; answers with no `Parameter`; with an empty or non-string `Value` | no send; `notification_failed`; the response unchanged | unhandled rejection (P13, P13a) | U5 |
| B38 | SSM never answers | `send` received an `abortSignal`; the stub rejects when it fires; the handler returns in about a second; `notification_failed`; no send | no signal (reasoned from `:426`) | U5 |
| B39 | a notification that is sent | `setTimeout(1000)` and `setApiKey(<the SSM value>)` are called before `send`; the key is in no output | no timeout set (`:430`) | U5 |
| B40 | remaining time 2499; 2500 | 2499: no SSM read, no send, `notification_skipped`, response unchanged. 2500: attempted. | reasoned | U5 |
| B41 | an upload failure whose notification fails | 400 `Error uploading to S3`, unchanged | reasoned | U5 |
| B42 | every example in the file | the process saw no unhandled rejection (a listener installed by the helper, asserted in `after`) | two per failure when SSM rejects (P13) | U5 |
| B43 | a context with no `getRemainingTimeInMillis`; one that throws; one that returns a string | the notification is attempted; no throw | reasoned | U5 |
| B44 | the SSM client's constructor arguments | `region` as today and `maxAttempts: 1` | no `maxAttempts` (`:12`) | U5 |
| B45 | the real locked `@aws-sdk/client-ssm`, built by the handler, with a synthetic transport and synthetic static credentials: the transport answers a throttling error; then it never answers | throttled: exactly one transport call and `notification_failed`. Silent: aborted, and the handler returns within 1500 ms. No send in either. In `test/archive-package.test.cjs`, with the other real-module examples. | reasoned from row 16; the review measured 3,763 ms to settle after a throttled answer with the default retries. Not measured here. | U5 |
| B46 | `archive.finalize()` rejects with an error whose every field is a sentinel, and the upload resolves | as B28; no unhandled rejection | reasoned from row 15: an unhandled rejection carrying the error | U3 |
| B47 | `buildDiagnostic` given an operation and a category outside D3's lists, each a sentinel. Then an `httpStatus` of 400 and 500; of `200`, `404`, `502`, `'500'`, `500.5`, `NaN`, a sentinel string, an object, an array, `null`, `undefined` | both written as `unknown`; no sentinel. 400 and 500 kept; no `httpStatus` key for the rest. | new | U1; the `httpStatus` example U8 |
| B48 | the send rejects with a timeout-shaped error (`code: 'ECONNABORTED'`, a sentinel in its message and `config`) | as B36 | reasoned | U5 |
| B49 | the real locked `@sendgrid/mail` 7.7.0, a synthetic key from the SSM stub, and for this one example the socket guard swapped for a `connect` that returns without opening anything | the send rejects within 1500 ms; the handler logs `notification_failed`; the response is unchanged; no sentinel. In `test/archive-package.test.cjs`. | Dan's measurement outside the repo: `ECONNABORTED` at about 1,025 ms with `setTimeout(1000)` on Node 22. With no `setTimeout` (the base) it does not settle. Not run here. Afterwards, and when the swapped example itself fails, `net.connect` throws the guard's error again: B45 fails closed only while the guard is in place. | U5; the guard examples U8 |
| B51 | the send never settles on its own (stub); the real locked `@sendgrid/mail` over a synthetic socket that answers with headers at once and then delivers the body a byte every 400 ms, or never | the send is aborted by a signal of its own, not the parameter read's; the handler returns within 1500 ms; `notification_failed`; the response unchanged; no sentinel. A notification that is sent leaves no timer running. Real-client examples in `test/archive-package.test.cjs`. | 3.24 s (the review's measurement at `ac283c5`); with a body that never arrives the send does not settle at all (seen in the break run) | review fix |
| B50 | `renderErrorPage` given each of the six messages; then an unlisted string, a string that starts with a listed one, an `Error`, an object with `message`, an array holding a listed message, an object whose `toString` returns one, `undefined`, `null`, `Internal server error` | the six: 400 with that message. Everything else: 400 `{error: 'Unknown error'}` with the CORS header; no sentinel | new (verification gate) | U8 |

### Red, and the deliberate break, per unit

Each "red" is at the state of the commit before the unit.

| Unit | Red before the unit, for this reason | Deliberate break after green |
|---|---|---|
| U0 | none: green at the base by design | `SIZES.web.width` to 1801 → B4 red. `expiresIn` to 3600 → B2 red. Forward `event.headers?.AUTHORIZATION` as well → B6 red. |
| U0b | none | Force `.toFormat('jpeg')` → B14's PNG entry red. Reverse `files` before the loop → B13 red. |
| U1 | B15: two mails, an `html` key, sentinels in `text`. B16: the API's message in the body, no log line. B17–B24 for the reasons in the Base column. | Add `headers: event.headers` to the diagnostic → B15, B16 red. Add `html: text` → B15 red. Put `error.message` back in the 500 body → B16, B20 red. Classify by `error.category` → B21 red. Drop the UUID test → B22 red. Write an unlisted category through → B47 red. |
| U2 | B25: one mail per 4xx (U1 leaves one) | Treat `>= 400` as operational → B25, B27 red. |
| U3 | B28: the URL in the body and the mail. B29, B30: the listener's string reaches the mail. B46: an unhandled rejection. | Interpolate `error.message` into the 400 → B28 red. Drop the archive listener's flag → B29 red (run in this form: restoring `:99` needs the mail of the base as well, which U1 removed). Remove the `.catch` on `finalize()` → B46 red, through B42's listener. |
| U4 | B31: the body echoed. B32, B33: the `TypeError` text. B34: no line. | Restore `'Invalid params: ' + error.message` and pass `renderErrorPage`'s argument through → B31 red with the echo. Restore the message alone → B31 red, answering `Unknown error` (the extra run, `u4-allowlist`: the list of D6 held). Remove the object check → B32 red. |
| U5 | B35: resolves before the send. B36: the provider body on the console. B37, B42: unhandled rejections. B38: no signal, so the example times out at its 3 s limit. B39: no `setTimeout`. B40: attempted at 2499. B44: no `maxAttempts`. B45, B49, as seen: the handler returned before the read or the send had settled (B49 after 7 ms), because nothing awaited the notification; the three transport calls showed in the `maxAttempts` break. | Drop the `await` → B35 red. Restore `:445` → B36 red. Move the SSM read out of the `try` → B37, B42 red. Drop `abortSignal` → B38 red. `2500` to `0` → B40 red. Drop `maxAttempts` → B44, B45 red. Drop `sgMail.setTimeout` → B39, B49 red. |
| U8 | B50: `renderErrorPage is not a function`. The guard examples and B47's `httpStatus` example pin behavior that already existed, so their red is the break. | Pass the argument through → B50 red. Empty the helper's `finally` → both guard examples red. Restore the guard only on success → the failing-example one red. Accept any defined `httpStatus` → B47 red. Accept any integer 100–599 → B47 red. |
| Review fix | B51, handler file: the send was given no signal and the example ran to its limit. B51, package file: `returned after 3642 ms`. B39: no `setDefaultRequest` call. | Drop the signal → B39, B51 red (the body that never arrives then never settles). Give the send the parameter read's signal → B51 red. Leave the send's timer uncleared → B51's timer example red. |
| U6, U7 | no behavior; the suite stays green | — |

33 break runs in all: 24 planned before the gate, `u4-allowlist`, U8's five, and three for the review fix. Each run's output is `evidence/break-<unit>-<name>.txt` in the run record's directory.

S0-A §E.9 asks that the event-mail and SendGrid-log tests be shown failing against the original handler. Those are B15's red in U1 and B36's red in U5; their output goes to the evidence directory.

---

## 5. Coverage table

8 Scope items, 9 Acceptance lines, 51 boundary cases: 68 rows. B44–B48 came from the plan review, B49 from the plan gate, B50 from the verification gate, B51 from the adversarial review. Scope is S0-A §E.6 steps 1–8; Acceptance is §E.14, one line per clause. The repo has no existing test, so the skill's "existing specs unchanged" has nothing to hold.

| Row | Requirement | Proof |
|---|---|---|
| S1 | The handler takes `context` and reads only the invocation id and the remaining time; missing properties do not throw | spec — `test/handler.test.cjs`, B22, B24, B40, B43 |
| S2 | Fixed operation and category lists, an explicit constructor, `unknown` for anything else | spec — B15, B21, B23, B47 |
| S3 | `getResources` keeps its endpoint, params and forwarding; classifies by numeric status; throws a safe internal error; sends no mail | spec — B6, B15, B17, B18, B26 |
| S4 | Upload and outer catches build one safe diagnostic; stream listeners build no output string; the commented dumps of the touched branches are gone | spec — B20, B28–B30, B46; check — `grep -n -F "console.error('!!!" handler.js` prints only lines inside `getFilePassThroughStream` and `getWatermarkBuffer`; after Dan's commit 16 it prints nothing. Rule: a deleted comment has no behavior to test. |
| S5 | `renderErrorPage` takes fixed messages only; the parse failure is a literal; statuses and shape preserved | spec — B7, B8, B10, B31–B33, B50 |
| S6 | The notification is awaited, inside one failure boundary, text only, no event-derived field | spec — B15, B35–B37 |
| S7 | Budgets: 1000 ms SSM abort, 1000 ms SendGrid timeout, skipped under 2500 ms, no retry | spec — B38–B40, B44, B45, B48, B49, B51 |
| S8 | A notification failure logs `notification_failed` and leaves the response alone; `:445` is gone; the cold-start line stays | spec — B11, B36, B37, B41 |
| A1 | Successful archives and the status and key contracts are intact | spec — B1–B11; `test/archive-package.test.cjs`, B13, B14 |
| A2 | No sentinel in mail, log or error response | spec — B15–B17, B20, B28–B31, B36, B37 |
| A3 | No event or object serialization into diagnostics | spec — B15, B21, B23 |
| A4 | At most one awaited attempt per unexpected failure; none for an expected one | spec — B25–B27, B34, B35 |
| A5 | Send failures are safe and do not recurse | spec — B36, B37, B41 |
| A6 | No raw cause escapes | spec — B15, B19, B21, B42, B46 |
| A7 | Local tests make no external call | spec — B12 |
| A8 | The deployed artifact and target are attested before remediation is claimed | check — §9 rows 1–4. Rule: the post-deploy verification. Dan's, on the Mac. |
| A9 | No infrastructure, dependency-version or authorization change | spec — B6, for authorization: the forwarding is asserted at the base and after every unit. check, for the rest — `git diff --name-only <base>..HEAD` prints exactly the six paths of §7; `git diff <base>..HEAD -- package.json` shows the one `scripts.test` line. Rule: a manifest is a diff, not a behavior. |
| B1–B51 | as §4 | spec — `test/handler.test.cjs`, but B13, B14, B45, B49 and B51's real-client examples in `test/archive-package.test.cjs` |

---

## 6. Commit sequence

In insgt-order-archiver, on `fix/s0-a-3-safe-error-notifications`, one unit each, messages per `git-commit-messages`, no trailer. Each commit's own state is green: an example is added in the commit that makes it pass.

1. `test: characterize the zip handler offline` — U0: the loader, B1–B12, `scripts.test`
2. `test: build a real archive with the locked native modules` — U0b: B13, B14
3. `fix: send only allowlisted fields in archiver error mail` — U1: B15–B24, B26, B47
4. `fix: send no mail for an expected archiver failure` — U2: B25, B27
5. `fix: answer an upload failure with a fixed message` — U3: B28–B30, B46
6. `fix: answer invalid archiver input with fixed messages` — U4: B31–B34
7. `fix: await and bound the archiver error notification` — U5: B35–B45, B48, B49
8. `chore: remove commented dumps from archiver error branches` — U6
9. `docs: describe testing, packaging and recovery` — U7

After the verification gate:

10. `test: pin the fallback message of the archiver error page` — U8: B50, the export
11. `test: show the socket guard is back after the SendGrid timeout example` — U8: the B49 guard examples
12. `docs: write the container smoke as a function that runs in zsh` — U7
13. `test: pin which httpStatus values reach an archiver diagnostic` — U8: B47's second example

From the adversarial review, round 1:

14. `fix: bound the whole archiver notification send, not only its start` — B51, D10
15. `docs: keep the libvips override on the release install` — U7

After the review, by Dan:

16. `chore: remove old commented console lines` — the 18 commented `console` lines left by D11, in every function; comment-only, the code identical (review record, "After round 2").

In insgt-platform, on `docs/s0-a-3-safe-error-notifications` cut from `main`: this plan first, then any plan change in its own commit, then the write-back (§10).

## 7. Files

Six paths in insgt-order-archiver, as S0-A §F lists them. Modified: `handler.js`, `package.json`, `README.md`. Added: `test/helpers/load-handler.cjs`, `test/handler.test.cjs`, `test/archive-package.test.cjs`. `serverless.yml` and `package-lock.json` are not touched.

## 8. Checks

- In the loop: `node --check handler.js`, `node --test test/handler.test.cjs`, `git diff --check` (S0-A §E.10). The repo has no linter and none is added.
- Before the handoff, on the final HEAD: `npm test`; `node --test test/archive-package.test.cjs` (in the container: the arm64 binding); `node --check handler.js`; `git diff --check`; the two diffs of row A9. All run under `mise exec --` so that Node is `.tool-versions`' 22.23.4.
- `node_modules` is not reinstalled by the session. It holds the linux-arm64 `sharp` today, which the smoke needs; if Dan's Mac packaging has replaced it by then, the smoke runs against a scratchpad `npm ci` of the lockfile and the report says so.

**Traps for the adversarial review** (D16), beyond the skill's list:

- `JSON.stringify`, a template literal or string concatenation that takes `event`, `context`, an error, or any property of one.
- A recursive or pattern-based redactor; an `html` key; a `cause`; `Promise.race`; a `sendErrorNotification` call that is not awaited, or more than one call site.
- A header newly forwarded; any edit inside `getFilePassThroughStream`, `getResizeStream`, `getWatermarkBuffer`, `parseContentType`, `zipAlreadyExists`, `getConfirmedFiles`, `SIZES` or `ALLOWED_BUNDLES`.
- A test that asserts a sanitizer function instead of the whole outbound mail, console and response.
- Any diff to `serverless.yml`, `package-lock.json`, or a dependency line of `package.json`.

## 9. Verification, release and post-deploy

Dan's, on the Mac. The session's permissions deny `aws`, and no command below prints a credential, a function's environment or a log line's text. No failure is provoked in production with a real credential, and no support mail is triggered on purpose (S0-A §E.12).

**Before the merge.** The checks of §8 and the two red outputs S0-A §E.9 asks for. There is no local end-to-end run: S0-A §E.10 rules out `serverless dev` in a developer environment.

**Build**, from a clean export of the merge commit, never the working tree (the tree's `node_modules` is shared with the dev container):

```bash
RELEASE_COMMIT=$(git -C functions/insgt-order-archiver rev-parse main)   # after the merge; run from the platform root
git -C functions/insgt-order-archiver worktree add --detach /tmp/archiver-release "$RELEASE_COMMIT"
cd /tmp/archiver-release
SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci --os=linux --cpu=x64 --libc=glibc
npx serverless@4.45.0 package --stage prod --region us-west-1
unzip -l .serverless/insight-order-archiver.zip | grep -c -E "@aws-sdk|\.env"       # 0
unzip -l .serverless/insight-order-archiver.zip | grep -c "@img/sharp-linux-x64/"   # at least 1
unzip -p .serverless/insight-order-archiver.zip handler.js | shasum -a 256          # equals the next line
git show "$RELEASE_COMMIT":handler.js | shasum -a 256
openssl dgst -sha256 -binary .serverless/insight-order-archiver.zip | base64        # the CodeSha256 to expect in row 3
```

`SHARP_IGNORE_GLOBAL_LIBVIPS=1` is the base README's own flag, dropped by U7 and restored by the review: with a libvips installed on the Mac, `sharp`'s install script builds from source (`node_modules/sharp/install/check.js`), which needs `node-addon-api`, and the lockfile has none.

Serverless is not in the lockfile (`npm ls serverless` is empty; the README installs it globally), so a bare `npx serverless` would resolve to the newest release. `4.45.0` is the version `.serverless/meta.json` records for the 2026-10-27 prod package.

**The x64 smoke**, offline, against the unpacked artifact. It is a release gate (S0-A §E.11, §H.4): if the Mac cannot run it, the release waits for a host that can. Dan's Mac can (§12, item 3). The image is the Lambda runtime's, so the first `smoke` line shows the four AWS packages the artifact leaves out resolving there, and B45 runs against the runtime's SDK and not the 3.957.0 of `node_modules`:

```bash
mkdir /tmp/archiver-unpacked && unzip -q .serverless/insight-order-archiver.zip -d /tmp/archiver-unpacked
smoke() { docker run --rm --network none --platform linux/amd64 -v /tmp/archiver-unpacked:/var/task:ro -e NODE_PATH=/var/runtime/node_modules --entrypoint /var/lang/bin/node public.ecr.aws/lambda/nodejs:22 "$@"; }
smoke -e "for (const name of ['client-s3','client-ssm','lib-storage','s3-request-presigner']) console.log(name, require('@aws-sdk/' + name + '/package.json').version)"
smoke --test /var/task/test/archive-package.test.cjs
smoke --test /var/task/test/handler.test.cjs
```

`smoke` is a function, not a variable holding the command: zsh, the Mac's default shell, does not split an unquoted `$RUN` into words. Replacing the entrypoint means `/var/runtime/bootstrap` never runs, and that script is what puts `/var/runtime/node_modules` on `NODE_PATH`; hence the `-e NODE_PATH`. The last line is the one run of the handler tests with egress denied at the container, the only place S0-A §G item 3 is met.

**Release** is S0-A §H.7's code-only `aws lambda update-function-code`, with the target and revision from row 1 (plan gate, item 3). *As released, Dan chose a full `serverless deploy` of the checked package instead (§17).*

**Dev first, for rows 1–4 only.** If row 0 finds a dev function, it gets the same archive first (the stage is in the function's configuration, not in the zip; reasoned, not run), and rows 1, 1a, 3 and 4 are run for it with its function name and API id. Row 4 on dev shows the new package loading in Lambda before prod sees it, and needs no tunnel. Dev is not redeployed, and nothing about it is changed, to make a mail arrive.

Every command below was written to run as it stands in zsh or bash: a query is double-quoted with its literals in single quotes, and nothing relies on word splitting. None has been run (§13, item 7).

**Row 0 — what is deployed. Before anything.**

```bash
aws lambda list-functions --region us-west-1 --profile insight --no-cli-pager --output table \
  --query "Functions[?contains(FunctionName, 'archiver')].[FunctionName,LastModified,Runtime]"
aws apigateway get-rest-apis --region us-west-1 --profile insight --no-cli-pager --output table \
  --query "items[].[id,name]"
```

Expected: `insight-order-archiver-prod-zip` and the `kagyfmwcia` API. A `insight-order-archiver-dev-zip` function and its API id, if one is deployed: the id settles which of `4qz0unbu37` and `jpw4vmyxxi` is real (§1.6), and a dev stage Dan is not using is removed or disabled (§1.6). The filter is on `archiver`, so the same listing shows whether any `insight-raw-archiver-*` function is deployed, which decides the ops buttons' follow-up (§1.6).

**Row 1 — the revision that is live. Before.**

```bash
aws lambda get-function-configuration --function-name insight-order-archiver-prod-zip \
  --region us-west-1 --profile insight --no-cli-pager --output json \
  --query "{CodeSha256:CodeSha256,RevisionId:RevisionId,LastModified:LastModified,Runtime:Runtime,Architectures:Architectures}"
aws lambda list-aliases --function-name insight-order-archiver-prod-zip \
  --region us-west-1 --profile insight --no-cli-pager --output json \
  --query "Aliases[].[Name,FunctionVersion]"
```

Expected: `CodeSha256` is `hbwhrdgx24eEo+vylsuJYR6uqj8vW5CSt+/wwTVSfAA=`, `LastModified` on 2026-10-27, `nodejs22.x`, `x86_64`, and `[]` for the aliases. Then `$LATEST` holds `98167ec0`'s handler. Anything else: the deployed handler is compared with the base before promoting (S0-A §H.3).

**Row 1a — what the gateway invokes. Before, per live stage.** `kagyfmwcia` is prod (`README.md:11`); for dev, the id row 0 found.

```bash
API_ID=kagyfmwcia
RESOURCE_ID=$(aws apigateway get-resources --rest-api-id "$API_ID" --region us-west-1 --profile insight \
  --no-cli-pager --output text --query "items[?path=='/zip'].id")
aws apigateway get-integration --rest-api-id "$API_ID" --resource-id "$RESOURCE_ID" --http-method POST \
  --region us-west-1 --profile insight --no-cli-pager --output text --query "uri"
```

Expected: the URI ends `function:insight-order-archiver-prod-zip/invocations`, with no `:<version>` or `:<alias>` after the function name (row 17 of §1.2). Then the gateway serves `$LATEST` and row 3's checksum is the serving code. A qualifier means the release must publish and route that version, and row 3 is read for it (S0-A §H.7).

**Row 2 — the build block and the three `smoke` lines.** Expected: the build lines as commented, the two `handler.js` checksums equal; four versions printed; both test files pass, B45 and B49 included. **Run once before the merge** on Dan's Mac at `2a93260`: the install, the package and both test files (9 of 9, 140 of 140, image digest `sha256:18cfc842…`). Then the listing lines (`@aws-sdk` or `.env`: 0; `@img/sharp-linux-x64/`: 4) and the version line: the runtime's `client-s3`, `client-ssm`, `lib-storage` and `s3-request-presigner` are all 3.1105.0. Not run then: the two checksum lines, which belong to the merge commit's build. After the merge, the whole row runs from the merge commit.

**Row 3 — the revision after the release.** Row 1's first command again. Expected: `CodeSha256` equals the build block's last line; `LastModified` is the release time.

**Row 4 — the gateway serves the new code.** No header, no credential.

```bash
curl -s -X POST https://kagyfmwcia.execute-api.us-west-1.amazonaws.com/prod/zip -d 'not json'
```

Expected: `{"error":"Invalid params"}`, status 400. Before the release the same request echoes its body. It sends no mail on either side (P04, B31), so it is safe to run and shows the new code is what the gateway serves.

**Row 5 — a fresh archive through the Rails path.** Pick an order and ask for a ZIP it has not built: the ZIP's key ends `_<size suffix><compliance suffix>_<order token>.zip` (`order_zip.rb:137–140`), one object per order, size and bundle, so the `print` size or an MLS bundle of an order that has only ever been downloaded at `web` is absent. Run the listing, download that size and bundle from the order's download page, and run the listing again.

```bash
ORDER_TOKEN='PASTE-THE-ORDER-TOKEN'
aws s3api list-objects-v2 --bucket insgt-zip --profile insight --no-cli-pager --output table \
  --query "Contents[?ends_with(Key, '_${ORDER_TOKEN}.zip')].[Key,LastModified]"
```

Expected: before, no key for that size and bundle; the page shows pending, then the ZIP arrives and opens; after, a new key whose `LastModified` is later than row 3's release time. That is `sharp`, `archiver` and the upload running in the new package. A ZIP that already exists with a current version is reused (`order_zip.rb:33–46`, P10) and proves nothing; an order with an edited photo also rebuilds, since the version is a digest of filenames and S3 versions (`:84–90`).

**Row 5a — the ops raw-photos ZIP button, pressed once before the release and once after.** Not a success check. It sends the user's JWT, and the manifest endpoint wants the service token inside the header (`order_zip.rb:21`), so by source it is a 401 and the snackbar. Expected: the same result both times, and after the release no mail for it. Dan's mailbox search for pairs of `Insight Order Archiver Error` mails with status 401 answers whether it has been failing, without a press (plan gate, item 7).

**Row 6 — log counts. Counts only, never text.** First the log group's retention, then one count per pattern. The before-counts for `UnhandledPromiseRejection` and `Task timed out` cover 90 days or the retention, whichever is shorter: at this volume one day is almost always 0 and sets no priority.

```bash
LOG_GROUP=/aws/lambda/insight-order-archiver-prod-zip
aws logs describe-log-groups --log-group-name-prefix "$LOG_GROUP" --region us-west-1 --profile insight \
  --no-cli-pager --output text --query "logGroups[].[logGroupName,retentionInDays]"

count() { aws logs filter-log-events --log-group-name "$LOG_GROUP" --region us-west-1 --profile insight \
  --no-cli-pager --output json --start-time "$(( ( $(date +%s) - $1 * 86400 ) * 1000 ))" \
  --filter-pattern "\"$2\"" --query "length(events)"; }

# Before the release. DAYS is 90, or retentionInDays if that is smaller; None means the group never expires, so 90.
DAYS=90
count "$DAYS" "UnhandledPromiseRejection"
count "$DAYS" "Task timed out"
count 1 "Bearer"

# One day after the release.
count 1 "Bearer"
count 1 "notification_failed"
count 1 "downstream_client_error"
count 1 "UnhandledPromiseRejection"
count 1 "Task timed out"
```

`count <days> <text>` prints one number: the events of the last `<days>` days that contain the text. Expected after: `Bearer` 0. `notification_failed` 0, or each one explained. `UnhandledPromiseRejection` 0; before, it counts what P13 has been costing. `downstream_client_error`: the number of refused manifest calls; this line is now the only signal of a wrong service token, because a 4xx mails nobody and Rails ignores this Lambda's answer. More than the ops buttons' presses (row 5a) means the Rails path is being refused. `Task timed out`: no change expected; the 90-day count is the upper bound on the stream-failure hang and sets that follow-up's priority.

**Row 7 — the support mailbox, as mail arrives on its own.** Every `Insight Order Archiver Error` after the release is the JSON of D2 and nothing else; none for a 4xx; never two for one invocation id.

**The mail row on `dev`, only if it costs nothing.** The dev stage is not isolated (§1.6): same buckets, same support address, and its API is a tunnel hostname fixed when the stage was deployed. The notifier's one end-to-end run before a real incident is therefore conditional: only if row 0 finds a dev stage, Dan keeps it, and his dev API is already running behind the hostname that stage names. Then one `POST` with a real dev order id and no `Authorization` header is a Rails 500 (row 14 of §1.2), so one mail in the new format, text only, six fields at most. With the tunnel down the manifest call gets ngrok's own answer; a 4xx from it is `downstream_client_error` and no mail, which shows the suppression and the log line and says nothing about the notifier. Dev is not redeployed for this. Never on prod (S0-A §E.12).

**What S0-A §I.2 requires for S0-A.3.** §I.2 is a separate investigation under §K rows B-2 and B-3, and this slice performs none of it. What the survey adds: P01 measured the caller's `Authorization` value in the first mail of every failed manifest call. On the Rails path that value is `Bearer <the service token>` (`order_zip.rb:124`); on the ops path it is an admin's JWT, which carries no `exp` (S0-A §I.2). So every manifest failure since the notifier existed may have put one or the other in the support mailbox. §I.2's order is: record this release's checksum and time (row 3); count the mails by subject and date without copying bodies; classify which credential each class holds; then decide. It does not order a rotation by itself. If the count finds a Rails-path mail, the service token was exposed, and §I.2's remedy is a "separately approved coordinated replacement of the stored/expected token and all consumers". That step is Dan's, and **it follows row 4**: a token rotated while the old code is live is mailed again on the next failed manifest call. The consumers named in the workspace: Rails reads the parameter on both sides, sending and checking (`order_zip.rb:17–21`, `:113–124`), and `prod-insight-rails-jwt` is named in the `serverless.yml` of insgt-import, insgt-order-archiver, insgt-photographer-uploader, insgt-raw-archiver, insgt-resource-downloader and insgt-site-sls. For a user's JWT the remedy is that user's `version` (§I.2). The mails already in the mailbox are the other half: §I.2's inventory, access and disposal steps.

**What a reader sees change.** No number moves, so there is no shift memo; this table stands in for one.

| Who | Before | After |
|---|---|---|
| The support mailbox | two mails per failed manifest call, 4xx included, with the request, the caller's token and a stack, as text and HTML | one text mail per unexpected failure, six fields at most; none for a 4xx or a bad request |
| CloudWatch | nothing on a failure, or SendGrid's response body | one JSON line per failed invocation; a second if the mail failed or was skipped |
| A caller whose request fails | `Could not get resources: <the API's or the network's message>`; `Error uploading to S3: <message>`; `Invalid params: <parser message>`; a stack in development | `Could not get resources`; `Error uploading to S3`; `Invalid params`; `Internal server error`. Same statuses. |
| A caller whose request fails unexpectedly | an immediate answer | the same answer up to about two seconds later (D10) |
| Anyone pressing a ZIP button in ops (the raw-photos page or the daily-tasks dashboard), if it answers 401 as the source says (row 5a) | two mails per press, the first carrying that admin's JWT | no mail |
| Dan, when the service token in Rails is wrong | two mails per attempt | no mail: a 401 is expected. The `downstream_client_error` lines are the signal (S0-A §E.8). |

**Recovery** is S0-A §E.13: forward-fix, never the raw notifier. The containment build makes `sendErrorNotification` return before the SSM read and changes nothing else; the log lines stay.

## 10. Write-back

- S0-A document, version 4, with a change-log line and these amendments: §E.1, the measured table of §1.3 in place of the inferred one, and what P13 can cost: Lambda's Node runtime treats an unhandled rejection as fatal, and because today's sends are not awaited it can surface in the next invocation on that environment (AWS sources, per Dan; not tested on `nodejs22.x`); §E.5, the stream-failure row corrected: a stream failure does not reach the upload catch; §E.6, D2–D10 as built, the seventh response literal of D6 included; §E.9, D1, D17 and the two exports of D18; §G, items 1–3 not met and D13, with §9's `--network none` run recorded as the only real egress denial; §E.11, the SDK is the runtime's and the artifact carries the tests (D14); new follow-ups from §1.6, and these two:
  - **The stream-failure hang.** First step: reproduce P22 and P23 against the real `@aws-sdk/lib-storage` `Upload` over a synthetic transport. Its priority is §9 row 6's 90-day `Task timed out` count. It carries the stored-then-served archive of §1.6.
  - **The ops ZIP buttons**, and **an unused dev stage** (§1.6).
  - **A metric filter and alarm on `downstream_client_error`.** S0-A §H's monitoring table lists the archiver's category counts as "proposed application logs" and nothing reads them; after this slice that line is the only signal of a wrong service token.
- `docs/architecture/s0-a-security-hotfixes-codebase-notes.md`: the S0-A.3 section.
- `docs/architecture/reviews/<date>-slice-s0-a-3-insgt-order-archiver.md`.
- The release record, when Dan has released, as §17 of this file.

## 11. Risks

- **Nothing in this slice has run in Lambda.** The tests stub every cloud client. The SDK in production is the runtime's (row 11 of §1.2); `abortSignal` on `send` is read from 3.957.0's source, not from the runtime's copy. §9 rows 2–5 are what covers it.
- **A longer error path.** Up to two seconds more before a 500: one for the parameter read, one for the send, each on its own deadline (D10). The gateway's own limit is far above that.
- **Quieter failures.** A wrong service token stops mailing (§9's last table). If nobody reads the log lines, a broken customer download is noticed by a customer.
- **The package smoke proves the arm64 binding in the container** and the x64 one only if §9's `docker` run happens.
- **The hang stays** (D12). An invocation that hangs mails nobody, before and after.
- **Repeated 5xx still mail once each** (S0-A §E.6). This slice halves the volume; it sets no ceiling.

## 12. Questions closed at the plan gate, 2026-12-18

Dan's answers, numbered as the questions were asked.

1. **Stream-failure hang:** a follow-up, not a tenth commit. D12 stands. The follow-up carries its first step (§10), and S0-A §E.5 is amended in the write-back.
2. **Test files in the artifact:** accepted (D14).
3. **Release:** the code-only `update-function-code`. The x64 smoke runs on Dan's Mac (Apple silicon, Docker, `linux/amd64` under emulation). §9 gained `NODE_PATH` on the container lines, the handler tests in that container, a fresh-archive row 5, the pinned Serverless version, and the two README statements about the stack (U7).
4. **Stages:** Dan's to answer from AWS before the release (§9 row 0). The workspace check he asked for first is in §1.4 and §1.6: ops production does call this Lambda; the raw archiver is a separate service nothing in the workspace calls; the dev stage is not isolated, so the dev row of §9 is conditional.
5. **Log lines for bad requests:** accepted (D8). The `downstream_client_error` count joins §9 row 6, and a metric filter and alarm are a follow-up (§10).
6. **D1 and D13:** both accepted; §G is amended, not met. Conditions: B12 covers `fetch` and `https.request`; the write-back records the `--network none` run as the only real egress denial.
7. **The ops raw-photos button:** it does call this Lambda (§1.4). Dan searches the support mailbox for pairs of 401 mails; row 5a's presses stay.

Also decided: the second plan-review round is accepted as not run. B49 is added from Dan's measurement of the real SendGrid timeout, closing Unverified 4. Unverified 5 is answered from AWS sources and recorded for the §E.1 amendment, with two counts added to §9 row 6. §9 states what S0-A §I.2 requires.

## 13. Unverified

1. Every expected value in §4 marked "reasoned". Each is run on the base in U0 or as a unit's red.
2. What is deployed (§1.1). §9 row 1.
3. ~~That the runtime's SDK honours `abortSignal` and `maxAttempts: 1` as 3.957.0 does, and its version.~~ Run before the merge (§9 row 2): the runtime's SDK is 3.1105.0, the artifact holds none of its own, and B45 passed against it.
4. ~~That `sgMail.setTimeout` bounds connection time.~~ Measured by Dan outside the repo: the real 7.7.0 client with `setTimeout(1000)` and a connect that never completes rejects with `ECONNABORTED` at about 1,025 ms. B49 pins it on the locked versions and passes in the container (about one second).
5. What the Lambda runtime does with the unhandled rejection of P13: fatal, and able to surface in the next invocation, per AWS sources cited by Dan; not tested on `nodejs22.x`. §9 row 6's `"UnhandledPromiseRejection"` count is the observation.
6. That the real `Upload` hangs as the stub does in P22 and P23.
7. *Partly run on 2026-12-18 (row 2, before the merge): the `npm ci` with platform flags, `npx serverless@4.45.0 package` and the `docker` test lines worked as written.* That the Lambda image needs `NODE_PATH` set once its entrypoint is replaced; harmless if it already is. And §9's `npm ci` with platform flags (npm 10.9.9 has `os`, `cpu` and `libc` settings; the install was not run), `npx serverless package`, and the `docker` line with its image and entry point. None was run. The same for every `aws` command of §9 as rewritten after the verification gate, and for the `count` function's pagination: with `--output json` the CLI applies `--query` to the merged pages (from the CLI's documented behavior, not run).
8. That no alias exists and the gateway invokes `$LATEST`. True of the local template (row 17 of §1.2); §9 rows 1 and 1a are the live check.
9. That `net.Socket.prototype.connect` and `dns.lookup` are the only ways out of the test process (D13). Enough for the clients this handler could load; not a sandbox.
10. The probe's stub upload consumes its body to the end; the real one uploads in parts. P20's listing is of the stub's bytes.
11. The review's 3,763 ms (B45's base) and its reproduction of the `finalize()` rejection (B46's base) are its measurements. The source lines were read here; neither was run here. Each is the red of its unit.

## 14. Plan review

One round. Codex `gpt-6-astra`, reasoning effort `max`, sandbox `danger-full-access` in worktree mode (the `codex sandbox true` probe failed), in a detached worktree of insgt-order-archiver at the base, `98167ec038a67aba211544f8cb8dce513b6ca23a`. The session header matched the command. 42 commands, 163,912 tokens, 2026-12-18 11:25:15Z to 11:33:06Z, exit 0. Snapshot `/tmp/codex-plan-review-s0-a-3/plan.md`, sha256 `6e09cdc73a2b7df108a8784f5d8f8a047d05ba00804232bba47b41b7fe3f1d34` before and after. Afterwards the worktree was clean and at the base, and was removed; the real tree's HEAD and status were unchanged. Its report is `/tmp/slice-s0-a-3-safe-error-notifications/codex-plan-review-s0-a-3.md`, copied to `~/.claude/slice-backups/s0-a-3-safe-error-notifications/`. Line numbers in its findings are the snapshot's.

**Second round: not run.** Both blocker fixes land inside commits 5 and 7 and move nothing in the sequence; there is no migration.

| ID | Severity | Disposition | Change or reason |
|---|---|---|---|
| P1 | major | Decided at the gate: accepted (§12, 6) | D1 and D13 depart from S0-A §E.9 and §G. They were already pinned as departures; the review's point is that they need a decision before U0. Not changed by the plan. |
| P2 | blocker | Fixed | Verified at `@smithy/middleware-retry/dist-cjs/index.js:281`: the wait between retries is a bare `setTimeout`. D10 gains `maxAttempts: 1`; B44 asserts it; B45 runs the real client over a synthetic transport. |
| P3 | blocker | Fixed | Verified at `archiver/lib/core.js:790–804` and `handler.js:123`. D12 gains the `.catch`; B46. |
| P4 | minor | Fixed | Verified at `sharp/lib/constructor.js:307` (`formatOut: 'input'`). U0b's break now forces JPEG. |
| P5 | minor | Fixed | Verified at `functions/insgt-resource-downloader/serverless.yml:77–80`. §1.6 corrected. |
| P6 | major | Fixed | B47 and D18 for the `unknown` fallback; B48 for a timeout-shaped send failure; A9's authorization half moved to B6. The real SendGrid timeout is B49, added at the plan gate. |
| P7 | major | Fixed | The x64 smoke is a release gate; the image run prints the four AWS package versions and runs B45 against the runtime's SDK. |
| P8 | major | Fixed | §9 row 1a reads the gateway's integration URI per stage. The local template says unqualified (row 17 of §1.2). |
| P9 | major | Fixed; §12, 7 | Verified at `apps/insgt-ops/src/app/raw-photos/store/raw-photo.service.ts:56–58` and `order_zip.rb:21`. §9 row 5 uses the Rails path for success. |

On the open questions the review said: keeping the hang (question 1) conflicts with nothing, since S0-A §E.5 speaks of failures "handled by the upload catch"; shipping the tests (question 2) conflicts with nothing; the new log lines (question 5) conform. Challenges to logged decisions: none.

## 15. Changes at the verification gate, 2026-12-18

Dan's reply approved continuing after two things: settle `Unknown error`, and bring this plan to the code as built in one commit. What changed here:

- **D10:** the abort timer is accepted, and its reason is now Dan's measurement, not reasoning. **D17** reworded: its old reason named `AbortSignal.timeout`, which the handler no longer uses.
- **D2, D7:** the two implementation decisions the plan had not pinned (`httpStatus` only 400 or 500; a new params object) are pinned, with B47's second example as D2's proof. Serverless 4.45.0 was already in §9.
- **D6, D18, B50:** `Unknown error` is kept and pinned, not removed (reason in D6). Its own commit in the archiver repo, as the gate required for a code change.
- **B49:** two examples after it show the socket guard is back, also when the swapped example fails.
- **§4's break table** is as run. Two differences from the plan as approved: U3's listener break was run as "drop the flag", and U4 has one extra run (`u4-allowlist`). The earlier report's "23" was a miscount of 25.
- **§9** is rewritten so each command runs as written in zsh: `smoke()` in place of `$RUN`; row 0 filtered on `archiver`; no escaped backticks; every command in a fenced block; row 6's before-counts over 90 days or the retention, with the retention read; the ops row of the last table cites row 5a. Dev-first is for rows 1–4 only.
- **§1.6** gained the stored-then-served archive, the ops ZIP buttons as a defect with its follow-up, and the consequence of a deployed dev stage with its follow-up.
- **Other decisions made in implementation, for the write-back:** `Promise.resolve()` around `archive.finalize()`, so a `finalize` that returns no promise cannot throw on `.catch`; B45 and B49 were red before U5 because nothing awaited the notification, not for the reasons the plan first gave (§4).

## 16. Changes from the adversarial review, 2026-12-18

Round 1 (Codex, read `ac283c5`) raised two findings; both were verified and fixed. The record is `docs/architecture/reviews/2026-12-18-slice-s0-a-3-insgt-order-archiver.md`.

- **D10, B51:** the SendGrid timeout bounded only the time to response headers. The send has its own abort deadline now. This is a mechanism S0-A §E.6 step 7 does not name; it stays inside that step's purpose and is recorded for the write-back.
- **§9's build block and the README** carry `SHARP_IGNORE_GLOBAL_LIBVIPS=1` again.

## 17. Release record, prod, 2026-12-18

From Dan's terminal output and one screenshot, pasted into the session. Times are UTC.

**How it was released.** Not the code-only update of §9: Dan chose a full deploy of the package that had been checked, from a detached worktree at the merge commit, `npx serverless@4.45.0 deploy --stage prod --region us-west-1 --package .serverless`. `serverless.yml` is unchanged since before the 2026-10-27 deploy, so the stack update carried the code and nothing else by source, and the stack now records this package: the two caveats of a code-only release (the next full deploy, a later rollback) do not apply. The deploy printed one warning, older than this slice: the function's 240 s timeout sits behind API Gateway's 29 s.

**The merge.** insgt-order-archiver `main` is `3ebaee1`, `Merge branch 'fix/s0-a-3-safe-error-notifications'`; its tree is `2a93260`'s (`git diff 2a93260 3ebaee1` is empty), the commit the pre-merge smoke ran on. `origin/main` is `3ebaee1`.

| §9 row | Expected | Read |
|---|---|---|
| 0, what is deployed | the prod function and the `kagyfmwcia` API; a dev stage if one exists | The API list shows `prod-insight-order-archiver` (`kagyfmwcia`) and `dev-insight-order-archiver` (`jpw4vmyxxi`): a dev stage exists, the ops dev environment names the right id, and this repo's README names the wrong one (`4qz0unbu37`, which is `dev-insight-raw-archiver`). The raw archiver is deployed on both stages (`0uv4shjx5j` prod). The function listing was not pasted. Earlier the same day `serverless dev` reported the dev function as set up by an earlier version of Dev Mode. |
| 1, the revision before | `hbwhrdgx24eEo+vylsuJYR6uqj8vW5CSt+/wwTVSfAA=`, 2026-10-27, `nodejs22.x`, `x86_64`, no alias | Exactly that: `LastModified` 2026-10-27T15:25:50, `Handler` `handler.zip`, no layers, aliases `[]`. `$LATEST` held the base's handler. |
| 1a, what the gateway invokes | the unqualified function ARN | `…function:insight-order-archiver-prod-zip/invocations`. No version or alias. |
| 2, build and smoke from the merge commit | checks as commented; both test files pass | The build ran in `/tmp/archiver-release` at `3ebaee1`; its `CodeSha256` is the one row 3 reads. The listing checks, the runtime's SDK version (3.1105.0) and both test files (9 of 9, 140 of 140) were pasted from the pre-merge run at `2a93260`, the same tree. Whether the smoke lines were run again on this build was not pasted. |
| 3, the revision after | the build's checksum; the release time | `CodeSha256` `/4dyNEHOpPYGuVew1eczAVUic9t2V7NPafIw3/iySR0=`, equal to the package's; `LastModified` 2026-12-18T17:00:37; `LastUpdateStatus` `Successful`. |
| 4, the gateway serves the new code | 400 `Invalid params`, no echo | Before: 400, `Invalid params: Unexpected token 'o', "not json" is not valid JSON`. After: 400, `{"error": "Invalid params"}`. |
| 5, a fresh archive through the Rails path | a new ZIP object later than the release | Dan reports a ZIP tested in production after the release and working, and confirms it was a fresh archive: `sharp`, `archiver` and the upload ran in the new package. The bucket listing was not run. |
| 5a, the ops ZIP button | the same refusal before and after; no mail after | Confirmed by Dan on 2026-12-18, after the release. |
| 6, counts before the release | — | Retention: none set (never expires). Over the 90 days to the release: `UnhandledPromiseRejection` 0, `Task timed out` 0. Over the day before: `Bearer` 0. Taken after the release with an end time at `LastModified`. |
| 6, counts a day after | `Bearer` 0; `notification_failed` 0 or explained; `UnhandledPromiseRejection` 0 | due 2026-12-19 |
| 7, the mailbox | only six-field JSON mails; none for a 4xx | ongoing |

**What the before-counts say.** No timeout in 90 days: the stream-failure hang has not been observed in production in that window, so its follow-up is not urgent. No `UnhandledPromiseRejection` in 90 days: the cost described in S0-A M.13 has not shown in the logs. Both are counts of log text, not proof of absence.

**Dev.** Not released to: the dev function's state was not read, and nothing about dev was changed. It still runs whatever it was last deployed with, on a public endpoint that uses prod's buckets (§1.6). The remove-or-disable follow-up stands.

**Still open:** rows 6 (day after) and 7; S0-A §I.2's inventory of the mails already in the mailbox, which this release now permits (a rotation no longer gets mailed again).
