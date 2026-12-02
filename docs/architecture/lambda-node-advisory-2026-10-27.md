# Node.js advisory of 2026-10-21: upgrade priority for the six Lambda function repos

**Date:** 2026-10-27 · **Advisory:** Node.js security release of 2026-10-21, fixed in 22.23.4 / 24.22.1 / 26.12.1, which also ships the eMudhra CA distrust · **Scope:** `functions/insgt-import`, `insgt-order-archiver`, `insgt-photographer-uploader`, `insgt-raw-archiver`, `insgt-resource-downloader`, `insgt-site-sls` · **Region:** us-west-1, `AWS_PROFILE=insight`.

**Status (2026-10-27):** runtime build `nodejs:22.mainline.v154` in us-west-1 is Node **v22.23.4**, the patched release. All five live functions run it, so P1 is done; see §8. P2 is done: each handler logs `NODE VERSION` at cold start, and the five repos pin Node 22.23.4 locally (the photographer uploader README now runs `mise install` instead of `mise use node@22`, which rewrote the pin to `22`). P0 (insgt-raw-archiver on `nodejs14.x`) and P3 remain.

The survey itself was read-only: nothing was edited, committed, branched or deployed while writing §1–§7. No AWS API was called from the container; every AWS-side check is written out in §5 for Dan to run. Repo facts come from each repo's `serverless.yml`, `package.json`, `.tool-versions`, installed `node_modules` and the untracked `.serverless/serverless-state.json` left by the last local deploy.

**Bottom line.** Five of the six functions run the Lambda managed runtime `nodejs22.x`. On a managed runtime the repo chooses only the major version; the patch level (22.23.4) is an AWS runtime version that AWS rolls out under the default **Auto** mode. The work for those five is therefore verify-then-redeploy, not a code change, and it should not be bundled with a major-version bump. The sixth, **insgt-raw-archiver, still declares `nodejs14.x`** (unpatched since 2023, deprecated by Lambda in 2023, Serverless v3) and nothing in the workspace calls it. It is the one function where the runtime itself is the problem, and the right move is to remove it or rebuild it, not to bump it.

---

## 1. Summary

| Priority | Function | Lambda runtime | Last prod package | Exposure | Action |
|---|---|---|---|---|---|
| **P0** | insgt-raw-archiver | **`nodejs14.x`** | never, from this machine | public `POST /zip` | Confirm whether the stack still exists; remove it, or rebuild on the order-archiver base (§5 P0) |
| P1 | insgt-resource-downloader | `nodejs22.x` | 2026-10-24 | public `GET /download`, called by the customer app | Verify runtime mode and Node version; redeploy once AWS publishes the patched runtime (§5 P1) |
| P1 | insgt-order-archiver | `nodejs22.x` | 2026-10-24 | public `POST /zip`, called by insgt-ops | same |
| P1 | insgt-import | `nodejs22.x` | 2026-10-24 | S3 trigger | same |
| P1 | insgt-photographer-uploader | `nodejs22.x` | 2026-10-24 | S3 trigger | same; also carries aws-sdk v2 (P3) |
| P1 | insgt-site-sls | `nodejs22.x` | 2026-07-21 | S3 trigger | same |
| P2 | all five live functions | — | — | — | Log `process.version` on cold start; pin local Node to 22.23.4 (§5 P2) |
| P3 | photographer-uploader, site-sls docs, all | — | — | — | aws-sdk v2 → v3, stale notes, plan the nodejs24.x / nodejs26.x bump for Q1 2027 (§5 P3) |

Within P1 the order is by exposure: the two API Gateway functions first, then the three S3-triggered ones.

## 2. The advisory

Node.js released 22.23.4, 24.22.1 and 26.12.1 on 2026-10-21 ([release post](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)). Ten CVEs; the four High ones are what matter here.

| CVE | Severity | Lines | What it is |
|---|---|---|---|
| CVE-2026-111497 | High | 22, 24, 26 | Out-of-bounds write in the bundled Brotli decoder on malformed input: crash, memory disclosure or remote code execution |
| CVE-2026-106069 | High | 22, 24, 26 | TLS hostname check bypass: leading-zero IPv4 literals are validated as octal but connected to as decimal, so the wrong certificate can pass |
| CVE-2026-105483 | High | **24, 26 only** | TLS hostname check bypass: fullwidth-digit IP literals are treated as hostnames |
| CVE-2026-105482 | High | 22, 24, 26 | `dns.resolve*()` / `dns.reverse()` truncate names at a NUL byte, returning records for a different name |
| CVE-2026-105481 | Medium | 22, 24, 26 | A keep-alive socket can accept a response that arrived before the request was sent |
| CVE-2026-106072 | Medium | 22, 24, 26 | Non-canonical IPv4 spellings let a DNS-only SAN certificate authenticate an IP endpoint |
| CVE-2026-106074 | Medium | 22, 24, 26 | `randomUUID()` / `randomInt()` caches captured in startup snapshots or SEAs repeat values |
| CVE-2026-106070, -106071 | Low | 26 only | `zlib.ZipFile` header validation; `--allow-fs-*` wildcard matching |
| CVE-2026-106073 | Low | 22, 24, 26 | `fs.realpathSync()` skips `--permission` checks |

The same releases update the bundled CA store for the **eMudhra intermediate CA compromise** (eight intermediates revoked 2026-10-18). Node.js uses its own bundled root store, not the OS store, so on Lambda only a Node update delivers the distrust. End-of-life lines (20 and older, including 14) are affected and will not be patched.

**What is actually reachable in these functions**

- **Brotli.** The decoder runs on data a function decompresses. axios 1.x (import, order-archiver, resource-downloader at 1.13.2; photographer-uploader at 1.8.4) sends `Accept-Encoding: … br` and decompresses `br` responses with Node's zlib, so responses from `api.insightphotos.net` and SendGrid reach the vulnerable code path. Inbound API Gateway bodies are JSON and are never decompressed, and the AWS SDK v3 S3 responses are not Brotli-encoded. Exploitation needs a hostile or spoofed upstream, which is exactly what the TLS CVEs make more plausible. Moderate, not an internet-facing decoder.
- **TLS hostname bypasses.** Every function connects by DNS hostname taken from `serverless.yml` or the SDK, never by IP literal, so practical exposure to CVE-2026-106069 is low. CVE-2026-105483 does not affect 22.x at all.
- **eMudhra.** Until the patched runtime lands, each function trusts whatever Node 22's bundled store trusted on 2026-10-17. None of the dependencies (axios, `@sendgrid/mail`, `aws-sdk` v2, `@aws-sdk/*` v3) bundle their own CA store, so there is no separate dependency update for this.
- **nodejs14.x** (raw archiver) has none of these fixes and nothing since Node 14's last release in February 2023.

## 3. Per-function findings

| Function | Serverless | Local pin | Last prod package | HTTPS clients and native code | Trigger |
|---|---|---|---|---|---|
| insgt-import | v4 | `.tool-versions` 22.11.0 | 2026-10-24 | axios 1.13.2, `@sendgrid/mail` 7, AWS SDK v3, sharp 0.34.5 (prebuilt `@img/sharp-linux-x64`, Node-API) | S3 `uploads/*.zip`, `*.mp4` |
| insgt-order-archiver | v4 | 22.11.0 | 2026-10-24 | axios 1.13.2, sendgrid 7, SDK v3, sharp 0.34.5, archiver 7 | API Gateway `POST /zip` → `kagyfmwcia…/prod/zip` |
| insgt-photographer-uploader | v4 | `nodejs 22` (floating) | 2026-10-24 | axios 1.8.4, sendgrid 8, **aws-sdk v2 2.1692.0** (end of support 2025-09-08) | S3 `*.zip` in the photographer bucket |
| insgt-resource-downloader | v4 | 22.11.0 | 2026-10-24 | axios 1.13.2, sendgrid 7, SDK v3, sharp 0.34.5 | API Gateway `GET /download` → `taqawhrl53…/prod/download` |
| insgt-site-sls | v4 | 22.11.0 (`.nvmrc` v22.11.0) | 2026-07-21 | SDK v3 only; Eleventy 2 build, esbuild-wasm | S3 `*.json` in the data bucket |
| insgt-raw-archiver | **v3** | none (README: nvm 14.17.4) | never, from this machine | axios 0.27.2 (no Brotli), sharp 0.30.7, archiver 3, **aws-sdk v2.611 as a devDependency** | API Gateway `POST /zip` → `0uv4shjx5j…/prod/zip` |

All five live functions were packaged with `runtime: nodejs22.x` and `frameworkVersion: '4'` (`.serverless/serverless-state.json` in each repo). None sets `runtimeManagement`, so each function should be in Lambda's default **Auto** mode; that is expected, not verified.

**insgt-raw-archiver.** Last code change 2022-08-22 ("Updated to use node 14"). One unpushed commit from 2026-10-24 changes only the `apiEndpoint` in `serverless.yml`, and `package-lock.json` has an uncommitted v1→v3 rewrite from a stray `npm install`. The prod endpoint id `0uv4shjx5j` appears in no app or doc. insgt-ops's raw-photos page (`apps/insgt-ops/src/app/raw-photos/store/raw-photo.service.ts:58`) posts `{ orderId }` to `env.aws.zipEndpoint`, which in production is the **order archiver's** endpoint. The API still serves the raw archiver's backend route, `GET orders/:token/raw_download_files` (`apps/insgt-api/config/routes.rb:226`, `orders_controller.rb:511`), so the backend half exists but no client in the workspace reaches the Lambda. Three things make a plain runtime bump impossible:

- Official Serverless v3 ended at 3.40.0 (2024-12-17) without ever adding `nodejs22.x`; only the community `sls3-legacy` fork (3.41.1, 2025-05-29) did.
- `aws-sdk` v2 is a devDependency, so it is not packaged. It works today only because the nodejs14.x runtime bundles SDK v2; nodejs18.x and later bundle only v3, so the function would fail at `require('aws-sdk')` on any supported runtime.
- sharp 0.30.7 and archiver 3 predate the current prebuilt-binary scheme; the order archiver already carries the modern versions of the same code.

Lambda's `nodejs14.x` timeline: Node EOL 2023-04-30, Lambda deprecation 2023-12-04 (no security patches since), function create blocked 2024-01-09, function update blocked 2027-08-31. It also runs on Amazon Linux 2, which reached end of life on 2026-06-30. The earlier survey (`docs/architecture/api-host-survey.md`, Unclear 6) left "how is it deployed, and by whom" open; this survey adds "and by what evidence is it still called".

**Build and deploy environment.** Deploys run from the Mac (`export AWS_PROFILE=insight`, `brew install vips`, mise), not from the container. The local Node version only affects the Serverless CLI and `serverless invoke local`; sharp's prebuilt binaries are Node-API builds, so the packaged binary does not depend on the local patch level. The dev container has Node 22.23.3 via mise (`.devcontainer/Dockerfile` floats `node@22`). No handler logs `process.version`, which is why §4 matters.

## 4. Who patches what on Lambda

- `runtime: nodejs22.x` selects the major line. The Node patch level is a Lambda **runtime version** that AWS builds and publishes per region. Three update modes exist per function: **Auto** (default: AWS applies new runtime versions in a two-phase rollout), **Function update** (applied only when the function is redeployed), **Manual** (pinned to a runtime version ARN, never updated).
- The two-phase rollout: phase 1 applies the new runtime version to any function that is created or updated after publication; phase 2 migrates every remaining Auto function. Redeploying is therefore the way to pull the patch early, and doing nothing eventually works for Auto functions.
- AWS does not publish which Node release each runtime version contains. The `INIT_START` line in CloudWatch (`INIT_START Runtime Version: nodejs:22.vNN  Runtime Version ARN: arn:aws:lambda:us-west-1::runtime:…`) shows the runtime build, but only `process.version` logged from inside the function proves the Node version.
- Rollout status at the time of writing is unconfirmed. A re:Post thread dated around 2026-10-23 reports a us-west-1 function in Auto mode still at 22.23.2 even after its runtime build changed (the thread itself returned 403 from the container; this is from the search summary). Patched container base images shipped 2026-10-22, which is irrelevant here because all six functions are zip deployments.
- Lifecycle: Node 22 has been in Maintenance since 2025-10-21 and reaches EOL on 2027-04-30, the same day Lambda deprecates `nodejs22.x` (create blocked 2027-07-29, update blocked 2027-08-31). Node 24 entered Maintenance on 2026-10-20 (EOL 2028-04-30; Lambda deprecation 2028-04-30). Node 26 becomes Active LTS on 2026-10-28; Lambda's `nodejs26.x` is in public preview with GA targeted for November 2026.

## 5. Recommended order of work

All commands assume `export AWS_PROFILE=insight` and `--region us-west-1`.

### P0: insgt-raw-archiver, decide dead or alive, then act

1. Does the stack still exist, and is it invoked?

```bash
aws cloudformation describe-stacks --region us-west-1 --stack-name insight-raw-archiver-prod \
  --query 'Stacks[0].[StackStatus,LastUpdatedTime]' --output text
aws cloudformation describe-stacks --region us-west-1 --stack-name insight-raw-archiver-dev \
  --query 'Stacks[0].[StackStatus,LastUpdatedTime]' --output text
aws lambda get-function-configuration --region us-west-1 --function-name insight-raw-archiver-prod-zip \
  --query '[Runtime,LastModified]' --output text
aws cloudwatch get-metric-statistics --region us-west-1 --namespace AWS/Lambda --metric-name Invocations \
  --dimensions Name=FunctionName,Value=insight-raw-archiver-prod-zip \
  --start-time 2026-07-29T00:00:00Z --end-time 2026-10-27T00:00:00Z --period 2592000 --statistics Sum
```

2. **If the stack exists and the 90-day invocation sum is zero (expected):** delete it. It is a public API Gateway endpoint in front of an unpatched runtime. The stack's Serverless deployment bucket must be emptied before `delete-stack` will succeed.

```bash
aws s3 ls --region us-west-1 | grep insight-raw-archiver
aws s3 rm --recursive s3://<insight-raw-archiver-prod-serverlessdeploymentbucket-…>
aws cloudformation delete-stack --region us-west-1 --stack-name insight-raw-archiver-prod
```

   Then: do not commit the stray `package-lock.json`; archive the repo; note the retirement in `docs/services/functions.md` (currently a one-line stub); and, as a separate API change, consider removing `raw_download_files` from `orders_controller.rb` once nothing else uses it.

3. **If it is still a feature:** rebuild it on the order archiver's base rather than bumping it. That means Serverless v4, `nodejs22.x`, `@aws-sdk/client-s3` + `lib-storage` + `s3-request-presigner` as real dependencies, sharp 0.34, archiver 7, axios 1.13, pointed at `raw_download_files`, plus an insgt-ops environment entry that actually targets it. Deploy with the order archiver's README command.

### P1: the five `nodejs22.x` functions, verify then redeploy

1. Inventory. This also lists Lambdas outside this workspace (the photo resizer behind `huh4oe1geg`, whatever serves `IMPORT_ENDPOINT`); they need the same check but are out of this survey's scope.

```bash
aws lambda list-functions --region us-west-1 \
  --query "Functions[?starts_with(Runtime,'nodejs')].[FunctionName,Runtime,LastModified]" --output table
```

2. Confirm each function is in **Auto** mode. `FunctionUpdate` means a redeploy is mandatory; `Manual` means switch it back (`aws lambda put-runtime-management-config --update-runtime-on Auto`).

```bash
for fn in insgt-resource-downloader-prod-download insight-order-archiver-prod-zip \
          insgt-import-prod-import insgt-photographer-uploader-prod-queue insgt-site-prod-buildSite; do
  printf '%s  ' "$fn"
  aws lambda get-runtime-management-config --region us-west-1 --function-name "$fn" \
    --query '[UpdateRuntimeOn,RuntimeVersionArn]' --output text
done
```

3. Read the current runtime build from the cold-start lines (CloudWatch Logs Insights, log group `/aws/lambda/<function>`, last 7 days). A build change after 2026-10-21 is a hint, not proof, that the Node bump landed.

```
filter @message like /INIT_START/
| parse @message /Runtime Version: (?<runtimeVersion>\S+)\s+Runtime Version ARN: (?<runtimeVersionArn>\S+)/
| stats count() by runtimeVersion, runtimeVersionArn
```

4. Apply P2's `process.version` log line, then redeploy in exposure order using each README's production command (resource-downloader, order-archiver, import, photographer-uploader: `rm -rf node_modules && SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm install --os=linux --cpu=x64 --libc=glibc sharp && sls deploy --stage prod`, or `npm install --arch=x64 --platform=linux` for the uploader; site-sls: `./deploy.sh prod`). Each deploy is an `UpdateFunctionCode`, which is the phase-1 trigger. A site-sls deploy does not republish the site, which is fine here.

5. Read `process.version` from the first cold start after each deploy. `v22.23.4` or later closes the item. `v22.23.2` / `v22.23.3` means AWS has not published the patched runtime to us-west-1 yet: Auto will apply it in phase 2 without further action, but re-run step 3 in a few days and redeploy again if it must be forced.

### P2: make the Node version observable and pin local builds

- Add one module-scope line at the top of each of the five `handler.js` files: `console.log('node', process.version);`. It logs once per cold start and during `serverless invoke local`, and turns step 5 above into a routine check.
- `.tool-versions`: `nodejs 22.23.4` in insgt-import, insgt-order-archiver, insgt-resource-downloader and insgt-site-sls (plus `.nvmrc` → `v22.23.4`); insgt-photographer-uploader from the floating `nodejs 22` to `nodejs 22.23.4`. On the Mac: `mise install node@22.23.4`. Dev container: `mise use -g node@22.23.4` or a rebuild, which picks up whatever `node@22` resolves to (22.23.3 today).

### P3: hygiene the survey surfaced, and the next major

- insgt-photographer-uploader: migrate `aws-sdk` v2 (end of support 2025-09-08) to the v3 clients the other four already use (`S3Client`, `SSMClient`, `Upload`); bump axios 1.8.4 → ^1.13.2.
- insgt-site-sls `CLAUDE.md` has two stale gotchas: `.nvmrc` is `v22.11.0`, not 20.14.0, and a test suite does exist (`npm test`). `docs/runbooks/deploy-watermark-removal.md:205` repeats the `.nvmrc` note.
- Plan the major bump for Q1 2027, ahead of the 2027-04-30 `nodejs22.x` deprecation. `nodejs24.x` is GA but already in Maintenance; `nodejs26.x` reaches Lambda GA around November 2026 with Active LTS until 2027-10-20. Prefer 26 if sharp, Eleventy and axios declare support by then; otherwise 24. Either way it is a separate change with its own test pass, not part of this advisory response.

## 6. Open questions

1. Is `insight-raw-archiver-prod` still deployed, and is a raw-photo zip still a Quick Pics feature? Until answered, treat it as deployed and dead. (§5 P0 step 1 settles the first half.)
2. Deploys are assumed to run from the Mac, so the local Node pins matter there and not in the container. Confirm.
3. Which Lambdas outside this workspace (photo resizer, `IMPORT_ENDPOINT`) exist on which runtimes? The P1 inventory command will list them.

## 7. Sources

- Node.js: [October 2026 security releases](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases); [release schedule](https://github.com/nodejs/Release)
- AWS Lambda: [runtimes and deprecation dates](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html); [runtime version updates, modes and two-phase rollout](https://docs.aws.amazon.com/lambda/latest/dg/runtimes-update.html); [identifying runtime version changes (INIT_START)](https://docs.aws.amazon.com/lambda/latest/dg/runtime-management-identify.html)
- Rollout status: [re:Post, "nodejs22.x still reports v22.23.2"](https://repost.aws/questions/QUSm2jxAo2RTuxZGVG6Fj3gw/aws-lambda-node-js-22-runtime-still-reports-v22-23-2-after-the-v22-23-4-security-release) (via search summary); [builder.aws.com, finding every Node.js runtime after CVE-2026-111497](https://builder.aws.com/content/3L6mZsJzHLwOdJ03giExSY5qpDb/finding-every-nodejs-runtime-in-your-aws-account-after-node2shell-cve-2026-111497); [Konfirmity advisory](https://www.konfirmity.com/advisories/nodejs-october-2026-security-releases)
- eMudhra: [NodeSource explainer](https://nodesource.com/blog/understanding-emudhra-key-compromise)
- AWS SDK for JavaScript v2: [end of support announcement](https://aws.amazon.com/blogs/developer/announcing-end-of-support-for-aws-sdk-for-javascript-v2)
- Serverless Framework: [v3 changelog, last release 3.40.0](https://unpkg.com/serverless@3.40.0/CHANGELOG.md); [sls3-legacy fork changelog](https://unpkg.com/sls3-legacy@3.42.1/CHANGELOG.md)
- Prior survey: `docs/architecture/api-host-survey.md` (Unclear 6)

## 8. Deploy log

Runtime build to Node version, read from the `NODE VERSION` line each handler logs at cold start:

| Runtime build (us-west-1, x86_64) | Runtime version ARN suffix | Node |
|---|---|---|
| `nodejs:22.mainline.v122` | `…fcbc5912…3010e9` | not logged; a re:Post report (search summary only) says 22.23.2 |
| `nodejs:22.mainline.v154` | `…564bb908…411e47c` | **v22.23.4** |

| Date | Function | Change | Before | After |
|---|---|---|---|---|
| 2026-10-27 | insgt-import | `938eab5` adds the `NODE VERSION` log line; `sls deploy --stage prod` | unknown | v154 |
| 2026-10-27 | insgt-order-archiver | same log line (uncommitted at deploy time); `sls deploy --stage prod` | v122 | v154, Node v22.23.4 |
| 2026-10-27 | insgt-photographer-uploader | same log line (uncommitted at deploy time); `sls deploy --stage prod`; checked with `sls invoke -f queue --data '{"Records":[]}'`, which sends one "no orders" email | not captured | Node v22.23.4 |
| 2026-10-27 | insgt-resource-downloader | same log line (uncommitted at deploy time); `sls deploy --stage prod`; checked with `sls invoke -f download --data '{}'` | not captured | Node v22.23.4 |
| 2026-10-27 | insgt-site-sls | same log line (uncommitted at deploy time); `./deploy.sh prod`, the first deploy since 2026-07-21; checked with `sls invoke -f buildSite --data '{}'`, which fails as expected on the missing S3 record (`handler.js:210`) | not captured | Node v22.23.4 |

A deploy is enough to move a function from v122 to v154, which confirms that redeploying the remaining functions applies the fix without waiting for Auto mode.

The insgt-site-sls deploy also shipped `2e0556c` ("fix: fixed caching bug": purge `/tmp/dist` before each build, fresh `cache-version.txt` per deploy). That commit is dated 7 minutes after the 2026-07-21 package was built, so it may not have been live until now. The next `site-data.json` drop is the first rebuild guaranteed to run it.
