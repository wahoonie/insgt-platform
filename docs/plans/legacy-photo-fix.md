# Legacy photo thumbnails: UTF-8 image handler URLs

**Repos:** `insgt-ops`, `insgt-app`, `insgt-photographers`, `insgt-disclosure-gallery`. One commit in each. No API change, no migration, and no deploy ordering between repos.
**Status:** slice 3 (insgt-photographers) built 2026-12-19 on `fix/legacy-photo-utf8`, not yet merged or deployed. Slices 1, 2 and 4 not started. Planned 2026-11-25. The adversarial pass (architecture-planning Phase 4) has not run.
**Counts:** every count comes from the dev database, which is a production restore whose newest photo is 2026-11-18 16:04 UTC. Queried 2026-11-25; the queries are under [Queries](#queries).

## Background

Order `mqDbZykK` (id 13636, 3309 Vía Altamira) shows empty photo tiles in ops. Every image request to the image handler CloudFront (`d2e08hhdrjhri.cloudfront.net`) returns 404. The zip download for the same order works.

The cause is in the browser, not S3. The four Angular apps base64-encode the image request with `btoa`, which does not encode UTF-8. Legacy photo keys contain the street name, and some street names contain "í" or "’".

## Purpose and non-goals

**Purpose:** thumbnails render for legacy photos whose S3 key contains a non-ASCII character, in every Angular app that builds image handler URLs.

**Non-goals:**

- Renaming S3 objects or backfilling `s3_uuid` on legacy photos.
- insgt-api, insgt-galleries and insgt-virtual-tour. They build the same URLs server-side and already encode UTF-8 (see [Already correct](#already-correct)).
- Anything AB 723 owns: zip bundles, single-photo downloads, watermark appearance, filename suffixes. The only change is how an unchanged request string is encoded.
- A shared helper in `lib/insgt-ui`. None of the four apps depends on it (`grep -n "insgt-ui"` over their `package.json` files returns nothing), and adding that dependency to an Angular 19 app is not part of this fix.

## Vocabulary

| Term | Meaning |
|---|---|
| Legacy photo | A photo with a blank `s3_uuid`. Its key comes from `legacy_path` (`insgt-api/app/models/photo.rb:76`): `<order access_token>/<file_prefix>_<photo id>_original.<ext>`. |
| `file_prefix` | `<order_prefix>_<md5 of photo id>` for photo versions 2–5, or `order_prefix` alone for version 1 (`photo.rb:338`). |
| `order_prefix` | `photos.order_prefix`, set from `Photo.base_name(order)` when the photo is created (`photo.rb:504`). In the data it is the lowercased street name and number, with accents and typographic punctuation kept. `base_name` itself was not read. |
| UUID photo | A photo with `s3_uuid` set. Its key is `<access_token>/<uuid>.<ext>`, which is always ASCII. When photos switched from legacy keys to UUID keys was not queried. |
| Image handler request | The JSON `{bucket, key, versionId, edits}` that the apps base64-encode into the CloudFront path. |
| Latin-1 | Code points U+0000–U+00FF. `btoa` accepts only these. |

## Current state

### The failure

1. Photo 263176 is a legacy photo. Its key is `1c1d…721f/vía_altamira_3309_01810429d3a87642a3029ce90977f5eb_263176_original.jpg`.
2. `ImageHandlerUrlPipe` (`insgt-ops/src/app/shared/photo.pipe.ts:37`) calls `ImageHandler.url`, which returns `` `${env.aws.imageHandlerEndpoint}/${btoa(request)}` `` (`insgt-ops/src/app/shared/services/image_handler.service.ts:78`).
3. `btoa` writes each UTF-16 code unit as one byte, so "í" (U+00ED) becomes the byte `0xED`. Any character above U+00FF throws `InvalidCharacterError`.
4. The image handler decodes the base64 as UTF-8. A lone `0xED` is invalid UTF-8 and becomes U+FFFD, so the handler looks up `…/v�a_altamira_3309_…`. No such object exists, and it returns 404.

The URL in the bug report's screenshot ends `…I6bnVsbCwiZWRpdHMiOnsicmVzaXplIjp7IndpZHRoIjozMDAsImZpdCI6ImNvbnRhaW4ifX19`, which matches the `btoa` output for photo 263176 at `thumb` size exactly.

| Check, 2026-11-25 | Result |
|---|---|
| ops's URL today (`btoa`), photo 263176 | 404 |
| Same JSON encoded as UTF-8, photo 263176 | JPEG, 26.7 KB, the house at 3309 Vía Altamira |
| Same JSON encoded as UTF-8, photo 315070 (order `zkBPOXq8`, "’") | JPEG, 19.2 KB |
| `btoa` on photo 315070's request (Node) | throws `InvalidCharacterError` |

**Why the zip works:** zip bundles are built server-side from the stored key and never pass through `btoa`.

### Call sites

| Repo | Angular | `btoa` call | Unit test runner |
|---|---|---|---|
| insgt-ops | 19 | `src/app/shared/services/image_handler.service.ts:78`; raw photos `src/app/shared/raw-photo.pipe.ts:27` | Vitest, `vitest run` |
| insgt-app | 21 | `src/app/shared/services/image_handler.service.ts:64`; raw photos `src/app/shared/pipes/raw-photo.pipe.ts:30` | `ng test`, `@angular/build:unit-test` |
| insgt-photographers | 20 | `src/app/shared/services/image_handler.service.ts:45` | **None.** `package.json` has `"test": "ng test"`, but `angular.json` has no `test` target. |
| insgt-disclosure-gallery | 21 | `src/app/shared/services/image-handler.service.ts:71` | `ng test`, `@angular/build:unit-test` |

The raw photo pipes build keys as `r/<uuid>.<ext>` (`insgt-ops/src/app/shared/raw-photo.pipe.ts:19-26`), which are ASCII by construction. They work today; see D2.

The image handler service also serves headshots, floorplans, flyers and logos, so they get the same fix. How many of their legacy keys are non-ASCII was not queried.

### Already correct

All three build the same request server-side with `Base64.strict_encode64(….to_json)`, which encodes the string's UTF-8 bytes. This is read from the code; none of these URLs was fetched live.

- insgt-api: `lib/cloudfare.rb:15`
- insgt-galleries: `lib/image_handler.rb:57`
- insgt-virtual-tour: `lib/image_handler.rb:74`

### Population

| Fact | Count |
|---|---|
| Active legacy photos with a non-ASCII `order_prefix` | 1,151 |
| Orders holding them | 32, all active, all in compliance mode `legacy` (1) |
| Of those, orders with a character outside Latin-1 (`btoa` throws) | 1: `zkBPOXq8` (id 16312), 26 photos, prefix `rue_d’orleans_unit_332_3050` |
| Newest affected photo | created 2022-06-09 22:14 UTC |
| UnalteredPhotos with a blank `s3_uuid` | 0. Every unaltered counterpart has a UUID key. |

Seven of the first eight distinct affected prefixes are "vía_…" streets. The full distribution was not tallied.

## Schema changes

None.

## Rules

**The image handler path segment is the base64 of the request's UTF-8 bytes.** Each repo gets one helper, which every `btoa(request)` site in that repo calls:

```ts
export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary);
}
```

Place and name the helper the way that repo's skill says (`insgt-ops-angular-developer` for ops; `angular-core` for all four). In ops, the nearest prior art is `src/app/shared/utils/format-rate.spec.ts`.

- **ASCII requests are unchanged.** For an ASCII-only string, the UTF-8 bytes and the code units are the same, so the helper's output equals `btoa(request)`. Every URL that works today keeps the same path. CloudFront's cache is unaffected, and so is ops's service worker (`ngsw-config.json`). Only the broken URLs change.
- **Encode the string `JSON.stringify` produces today.** Do not rebuild or reorder the request object. In the disclosure gallery, the watermark overlay (`overlayWith`, injected at `image-handler.service.ts:68` and built at `:108`) travels inside that string. The gallery derives the overlay client-side, so per the `ab-723-compliance` skill this request is the overlay's only carrier. A spec pins it (case 4 below).
- **No cache invalidation.** Each fixed URL is a new path that has never been requested, so neither CloudFront nor the service worker can serve a cached 404 for it.

**Rejected:**

- **Rename the 1,151 S3 objects, or backfill `s3_uuid`.** That changes production S3 and the zip manifests to work around a client-side encoding bug.
- **Have the API send pre-built URLs.** It changes the API contract for four apps. The API already builds correct URLs server-side, but the apps compose sizes and watermarks on the client.
- **`Uint8Array.prototype.toBase64()`.** It needs a newer browser baseline. The apps' browser targets were not checked.

### Unit tests

Run these in each repo that has a runner (ops, app, disclosure-gallery), and load the `angular-unit-testing` skill first.

1. An ASCII request: the helper's output equals `btoa(request)`.
2. Photo 263176's `thumb` request:
   ```
   {"bucket":"insgt","key":"1c1d0b06a10c91a737b46e4b5e2541f2d9f0b174381fe6bb7298e40d56da721f/vía_altamira_3309_01810429d3a87642a3029ce90977f5eb_263176_original.jpg","versionId":null,"edits":{"resize":{"width":300,"fit":"contain"}}}
   ```
   Its output must equal the value the image handler answered with a JPEG on 2026-11-25:
   ```
   eyJidWNrZXQiOiJpbnNndCIsImtleSI6IjFjMWQwYjA2YTEwYzkxYTczN2I0NmU0YjVlMjU0MWYyZDlmMGIxNzQzODFmZTZiYjcyOThlNDBkNTZkYTcyMWYvdsOtYV9hbHRhbWlyYV8zMzA5XzAxODEwNDI5ZDNhODc2NDJhMzAyOWNlOTA5NzdmNWViXzI2MzE3Nl9vcmlnaW5hbC5qcGciLCJ2ZXJzaW9uSWQiOm51bGwsImVkaXRzIjp7InJlc2l6ZSI6eyJ3aWR0aCI6MzAwLCJmaXQiOiJjb250YWluIn19fQ==
   ```
   Decoding that output with `TextDecoder` must return the original key. Case 1 alone cannot fail on today's code; this case does.
3. A key containing "’" (photo 315070's key): the helper does not throw, and the output round-trips.
4. **Disclosure gallery only:** a request with `watermark: true` and each alteration type decodes back with `edits.overlayWith` and its `bucket` and `key` intact.

## Open decisions

**D1. Ship the disclosure-gallery slice now, or skip it.**
None of the 32 affected orders is in `compliant` mode, and the gallery is surfaced only for compliant orders (`ab-723-compliance` skill). Staff can switch any order to compliant, though; the toggle is `insgt-ops/src/app/orders/compliance/order-compliance.component.ts:61`, and it appears on `mqDbZykK` in the bug report.
*Resolution:* the engineer decides. Nothing needs to be queried. If the slice is shipped, the cost is one small commit and the gallery is safe if an affected order is ever switched. If it is skipped, record here that switching any of the 32 orders breaks its gallery.
*Blocks:* slice 4 only.

**D2. Route the raw photo pipes through the helper, or leave them.**
Their keys are ASCII by construction, so the output does not change either way (see [Rules](#rules)). Routing them through the helper leaves one encoding path per repo, so a future non-ASCII field cannot repeat this bug.
*Resolution:* the engineer decides. Nothing needs to be queried.
*Blocks:* nothing. It changes the scope of slices 1 and 2 only.

**D3. Ship photographers without a unit test.**
The repo has no unit runner (see [Call sites](#call-sites)).
*Resolution:* accept build-plus-manual verification for slice 3, or set up `@angular/build:unit-test` as a separate change first.
**Resolved 2026-12-19 (engineer): build plus a scripted check.** A Node harness outside the tree bundles the real `ImageHandler` (with `@angular/core` stubbed) and runs unit cases 1–3, plus a 270-URL matrix proving that ASCII URLs are byte-identical to the base. See [legacy-photo-fix-slice-3.md](legacy-photo-fix-slice-3.md).
*Blocks:* sign-off on slice 3.

## Delivery slices

Each slice is one branch and one commit in its own repo. Any slice deploys alone, in any order.

| # | Repo | Scope | Prerequisites | Visible after deploy |
|---|---|---|---|---|
| 1 | insgt-ops | Helper and spec; `image_handler.service.ts:78`; the raw photo pipe per D2 | none | Staff see thumbnails on the 32 orders. `zkBPOXq8` stops throwing. |
| 2 | insgt-app | Helper and spec; `image_handler.service.ts:64`; the raw photo pipe per D2 | none | Agents see thumbnails on the 32 orders. |
| 3 | insgt-photographers | Helper; `image_handler.service.ts:45` | D3 | Photographer screens render these photos. Which screens show orders from 2021–22 was not checked. |
| 4 | insgt-disclosure-gallery | Helper and spec, including the overlay case; `image-handler.service.ts:71` | D1 | Nothing today, because no affected order is compliant. It prevents a broken gallery if one is switched. |

**Verification for each slice:**

1. Run the unit tests (slices 1, 2 and 4), then `ng build` and `ng lint`.
2. Locally, against the dev API: the dev environments already point at the production image handler (`insgt-ops/src/environments/environment.ts:18`, `insgt-app/src/environments/environment.ts:20`). Open `mqDbZykK` and `zkBPOXq8`. Every tile must load, and the Network panel must show no 404s from `d2e08hhdrjhri.cloudfront.net`. insgt-photographers points at image handler V2 (`dxhvgtf1a26jy.cloudfront.net`) in both environments since 2026-12-19. There, check for no 404s from that host. On 2026-12-19 V2 answered the UTF-8 URLs for 263176 and 315070 (`xs` and `mls`) with `image/jpeg`, and the `btoa` URL for 263176 with 404.
3. On an order with UUID photos, confirm the image URLs are unchanged from before the fix (same path, so they are served from cache).
4. After deploy, repeat step 2 on production.

## Queries

All were run with `bin/rails runner` in insgt-api against the dev DB on 2026-11-25.

```ruby
# Affected population
affected = Photo.unscoped
  .where(status_type: StatusType.active, s3_uuid: [nil, ''])
  .where("order_prefix ~ '[^[:ascii:]]'")
affected.count                                  # 1151
affected.distinct.count(:order_id)              # 32
Order.where(id: affected.distinct.pluck(:order_id)).group(:compliance_mode).count  # {1 => 32}
Order.where(id: affected.distinct.pluck(:order_id)).group(:status_type).count      # {1 => 32}
affected.maximum(:created_at)                   # 2022-06-09 22:14:59 UTC

# Characters outside Latin-1 (btoa throws)
affected.where("order_prefix ~ '[^\\x01-\\xFF]'").distinct.pluck(:order_id)  # [16312], 26 photos

# Unaltered counterparts
UnalteredPhoto.where(s3_uuid: [nil, '']).count  # 0

# Restore recency
Photo.unscoped.maximum(:created_at)             # 2026-11-18 16:04:02 UTC
```

The CloudFront checks used the request JSON shown in unit test case 2, encoded once with `btoa` and once as UTF-8, then fetched from `https://d2e08hhdrjhri.cloudfront.net/<encoded>`.

## Change log

| Version | Date | Change |
|---|---|---|
| 1 | 2026-11-25 | First version, from the `mqDbZykK` investigation. |
| 2 | 2026-12-19 | D3 resolved (build plus a scripted check). Slice 3 built in insgt-photographers. Verification step 2 notes that photographers is on image handler V2. |
