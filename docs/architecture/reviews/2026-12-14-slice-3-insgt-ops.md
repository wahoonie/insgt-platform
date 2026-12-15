# Review record — dependency upgrade slice 3, insgt-ops

**Date:** 2026-12-14
**Branch:** `chore/dependency-upgrade-slice-3`, base `0d290208` (`main`, release 9.73.1, which production runs). Round 1 reviewed `0d290208...9eb45d75`; round 2 reviewed `0d290208...defc139e`. Final HEAD `defc139e`.
**Skill:** `predeploy-review-angular`, with the Codex step run on a `git archive` copy of each reviewed SHA
**Rounds:** two. Round 1 raised one finding, Codex's, which Claude had missed: four comparisons on the account-merge page that the Angular 22 migration left unwrapped. It was verified, the engineer decided to fix it in this slice, and `defc139e` fixes it with a new Cypress spec. Round 2 confirmed the fix and raised one finding about upload type lists, which the slice did not change; it is recorded as out of scope. No finding is open.

## Run configuration

| | Round 1 | Round 2 |
| :-- | :-- | :-- |
| Reviewed | `9eb45d75` (230 files) | `defc139e` (231 files) |
| Claude | §2–§5 of the skill and the prompt's ten traps, finished before Codex's output was read | the fix commit against the whole diff, and the audit below |
| Model, effort | `gpt-6-astra`, `ultra`, as the session header printed it (`codex exec` 0.175.0) | the same |
| Sandbox | `danger-full-access` on a copy: `git archive` of the reviewed SHA, with `node_modules` hard-linked from a copy installed by `npm ci`, no `.git` and no untracked file. The base at `0d290208`, the diff, the plan and the prompt sat beside it. The brief told it to modify nothing and to read nothing outside the run directory | the same at `defc139e`, with the fix's diff and the audit's site table added, and a request to challenge both |
| Tokens | 105,566 | 95,324 |
| Real tree after | HEAD `9eb45d75`, status empty | HEAD `defc139e`, status empty |

The copy was a `git archive`, not a worktree, because the working tree holds an untracked registry file that must not be sent to a reviewer.

## Round 1

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C1 | codex | should-fix | `src/app/accounts/merge/account-merge.page.html:168`, `:175`, `:185`, `:192` (lines at `9eb45d75`): `activeEmail === activeBogus.owner?.email`, its destination twin and the two for `activePhone` are not wrapped. The migration makes an operand of `===` null-sensitive only against a literal `null` or `undefined` (`@angular/core` 22.3.2 `schematics/bundles/safe-optional-chaining.cjs`, `visitBinary`). For a team with no owner the blank row is highlighted before any click and not after one, the reverse of Angular 21 | **Verified, then fixed** in `defc139e` on the engineer's decision, which lifted trap 10 and Q4 for these wrappers and their `data-cy` attributes. Production's build compiles `activeEmail===(owner==null?null:owner.email)`; `9eb45d75` compiled `activeEmail===owner?.email`; `defc139e` compiles production's form in all four. Only the highlight was wrong: `confirmMerge` rejects an empty selection (`account-merge.page.ts:105–111`). 15 of 4,574 accounts on the dev database have no owner |

Also from round 1:

- Codex counted five double-wrapped lines where the run record said four. Codex is right: `scheduler-calendar.component.html:148`, `:268`, `:290` and `scheduler-order.component.html:205`, `:327`. A nested wrapper compiles the same as a single one, and the lines stay as the migration wrote them.
- Claude's two nits, both kept as the migration wrote them (Q4, trap 1): those double wraps, and a trailing space after `provideHttpClient(withXhr(), ` in `app.module.ts:80`.

### The audit that followed C1

Before the fix, every template was audited for other `?.` results that the migration leaves unwrapped and whose consumer can tell `null` from `undefined`. The audit parses each template with the installed compiler and classifies the operator that consumes each unwrapped result. Its self-test flags twelve lines the engineer supplied: strict comparisons, relational and arithmetic operators, concatenation, unary `+`, `typeof`, a template literal and an assignment.

Over the 242 `.html` templates, the 2 non-empty inline templates and the 1 host binding, at `9eb45d75`:

| Class | Sites | Same on 21 and 22 | Differ |
| :-- | --: | --: | --: |
| `===` or `!==` against a non-nullish literal (`'canceled'`, `0`, `true`, …) | 22 | 22 | 0 |
| `===` or `!==` against something else | 10 | 6 | 4 |
| `>` against `0` or `1` | 3 | 3 | 0 |
| `<`, `<=`, `>=`, arithmetic, concatenation, unary, `typeof`, template literal, assignment | 0 | — | — |

The six non-literal comparisons that behave the same: `account-merge.page.html:58` and `:121` (the other side is the id of an account the API returned), `order-summary.component.html:145` (the constant `headshotEventId`, 73), `daily-tasks.component.html:127` (the signed-in user's id, inside an `*ngIf` on that user), `daily-tasks.component.html:263` (guarded by `element.processor?.id &&`), and `scheduler-map.component.html:42` (the id of a loaded order, also the `@for` track key). The four that differ are C1's. At `defc139e` the audit lists 31 sites, all the same.

## Round 2

| # | Source | Severity as raised | Finding | Disposition |
| :-- | :-- | :-- | :-- | :-- |
| C2 | codex | should-fix | `src/app/core/services/s3-upload.service.ts:110` sets `allowedMimeType` without `allowEmptyMimeType`, and `ng2-file-upload` 12.0.0 passes a file with an empty type unless that option is `false` (`fesm2022/ng2-file-upload.mjs:536–545`). An untyped file gets past `video-upload.component.ts:73`'s MP4-only list | **Disagree as a finding against this slice; out of scope.** 10.0.0, which production runs, passes an empty type the same way (`fesm2022` `:495–497`: the filter rejects only when `item.type` is set and not on the list). The slice changes nothing here. Recorded in the codebase notes, *Found, not fixed (slice 3)*, with the option 12.0.0 adds |

Codex on the fix: the four wrappers keep the old behaviour; each fixed comparison compiled in memory gave false before the click and true after, and true then false with its wrapper removed; both spec cases assert all four rows. On the audit: "The audit's 31 `SAME` judgments withstand review", after its own pass over the templates, host expressions and `HostListener` arguments. It counted five inline templates; three are `template: ''`.

Claude's nit on the fix: the new spec picks a team through `.parent().prev()` and the `#bogusTerm` id, because the lift covered `data-cy` on the four rows only. Recorded in the codebase notes.

## Checked and clean

- **Traps 1 and 10.** The update commit holds the schematics' output and the two hand edits the plan names. The 53 wrapper lines equal the re-cut trial's diff byte for byte. The only template lines changed beyond a migration are the eight in `defc139e`, under the engineer's lift.
- **Trap 2.** `dist/` is flat, `outputPath` unchanged, `ngsw-worker.js` unpatched.
- **Trap 3.** `src/main.ts` keeps `provideZoneChangeDetection()`; no `provideZonelessChangeDetection`; zone.js 0.15.1; OnPush stays at 43 components; the other 201 are Eager.
- **Trap 4.** `strict`, `rootDir` and `strictTemplates` are pinned as the engineer answered; `types` and `noUncheckedSideEffectImports` take TypeScript 6's defaults as answered; `withXhr()` keeps the backend; no `skipLibCheck`; `ignoreDeprecations` is the one the plan names.
- **Trap 5.** The only rule off beyond the earlier two is `prefer-on-push-component-change-detection`; both lists equal upstream's text; no spec skipped or loosened; no budget raised; both full Cypress runs, at `99aa9ef4` and `defc139e`, passed every test.
- **Trap 6.** Frozen versions; no range widened; no lock entry after the cutoff; ESLint and the parser unmoved; one TypeScript.
- **Trap 7.** One forced install; `@angular/google-maps` is at 22.3.2.
- **Trap 8.** Slice 0's handler and `scripts/rehearse-update.mjs` are untouched; K7 ran with `--from 0d290208` and built both sides.
- **Trap 9.** `OVERLAY_DEFAULT_CONFIG` appears in the diff as context only. No icon registration or name changed, and angular-fontawesome 5.1.0's missing-icon path equals 4.0.0's apart from a CSP nonce argument and a `!= null` on two class checks.
- **State layer, compliance.** No state-layer file changed, so no Vitest spec was due. No alteration label, watermark or disclosure display is in the diff.

## Unverified

- Codex's runs executed no build and no test; the checks below are the session's.
- Three lint checks were measured at `99aa9ef4` and not repeated at `defc139e`: the planted trio, the dot-file run, and the counts with the three off rules turned on. The session's permission system declined the script that repeats them on a copy. The lint configuration is unchanged since `8aea8dd6`, and `defc139e` adds no `*ngIf`, constructor or component.
- That the ids on the audit's six non-literal rows are never missing rests on those records coming from the API.

## Evidence

Run record and evidence: `/tmp/slice-dependency-upgrade-slice-3/`, backed up at `~/.claude/slice-backups/dependency-upgrade-slice-3/`. Codex's outputs are `evidence/103-codex-round1.md` and `evidence/105-codex-round2.md`; the audit is `safe-navigation-audit.mjs` with `evidence/80`, `84` (self-test), `85` (site table) and `93`; B3's red, green and deliberate break are `86`–`88`; the compiled comparisons are `83` and `95`.

At `defc139e`: lint 0 findings (949 `.ts`, 242 `.html`); unit 689; build 2.80 MB with 10 warnings; K3 as the design's §6.0 reads; Cypress 70 specs, 507 of 507; K7 3 of 3 and `error-report` 8 of 8; both `tsc` runs exit 0. At `99aa9ef4`, unchanged inputs since: `npm ls`, the reinstall, K4, K8 and the lint-configuration comparisons.
