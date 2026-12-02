# Slice prompt template

A slice prompt supplies only what `slice-implementation` cannot know. Aim for 30–60 lines. If a prompt is growing past that, it is restating the document or the skill; cut it and cite instead.

```markdown
# <Document short name> — slice <N>: <one-line summary>

**Repo:** <one repo, or the ordered pair for a contract change, e.g. insgt-api → insgt-ops>. No implementation changes elsewhere; the plan, review records and write-back the skill requires for this slice are in scope.
**Contract:** `docs/architecture/<doc>.md` §<a>, §<b>, §<c>. Read them; they are the rules.
**Skill:** `slice-implementation`. Also load: `git-commit-messages`, the review skill per repo (`predeploy-review-rails` for insgt-api, `predeploy-review-angular` for insgt-ops, insgt-app, and the other Angular repos), <`angular-core` + the app skill and `angular-unit-testing` for any Angular repo>.

## Scope

<Numbered list; the skill's coverage table carries each item as S1, S2, …. Section numbers and names. Nothing vague.>

## Out of scope — do not touch

<Numbered list. Include the things a reasonable engineer would be tempted to fix while in there.>

## Prerequisites

<Which earlier slices must have landed, and the observable proof: "Order.qualifying exists and AccountMetrics::Calculator reads it"; "the account serializer exposes account_type and account.model's const mirrors the enum values".>

## Acceptance

<Numbered list; the skill's coverage table carries each line as A1, A2, …. The observable results that mean this slice is done, from the design document's slice row. Write each so the session can prove it: a spec that exists and passes, a command and the output it must print, a count that matches. A line only the engineer can judge (how a screen looks, whether a shifted number is acceptable) says so: the session prepares the evidence and the line stays the engineer's at the handoff.>

## Model spend

<"None — no model calls in this slice", or the estimate: model, tokens/call, cadence, $/month at current volume, with the doc section it comes from.>

## Gaps the plan must pin

<Each thing the document leaves open for this slice, phrased as a question. If none, say "None — the document is complete for this slice.">

## Traps for the review

<Slice-specific things the adversarial review must not accept. The skill already covers re-derived predicates, unstated defaults, changes to existing computation, a contract change without the consuming repo's change, and existing specs changed without the plan naming them; list only what is specific here.>

## Commit sketch

<Ordered, one concern each. The plan may revise it.>

## Gates

**Slice character:** <Foundation | Visible or computed values | Additive | Screen/component | Mechanical | Bug fix>, classified by the decisions and invariants the slice changes; a foundation designation from the reviewed design stands.
**Pause at:** <All | After plan and after verification | After plan and at the end | At the end | another explicit selection>. The skill's gate table gives the recommended default; this line is the selection, and leaving it out means all gates. All means after survey, after plan, after verification, and at the end.
At other phase boundaries, report progress and continue automatically through implementation, verification, adversarial review, fixes, and write-back. Exception stops in the skill always apply, including reassessment if the work changes a foundation.
**Finish:** Complete the required checks, reviews, fixes, and write-back; produce the handoff (branch, commits, the push command block — and the PR body at `/tmp/pr-<slug>.md` if this repo uses pull requests) and the final report. The end gate is this handoff, not a pause before writing it; the push is the engineer's. Do not merge or deploy.

## Reference pattern

<The one file to copy, by path, if the slice introduces a component, migration, job, or spec of a shape the repo already has.>
```

## Running the prompt under a goal

A run under `/goal` needs the prompt as a file, `docs/plans/<slice-slug>-prompt.md`, committed with the plan (`docs/plans/<slice-slug>.md`), so the goal line can name it and a resumed session can read it again. The goal is never the Acceptance list: that can hold before the review, the write-back and the handoff exist. One goal covers one segment, from the start or a selected gate to the next selected gate or the handoff (the skill's *Running under a goal*). The evaluator reads only the conversation, so the line carries the segment's proof in full, copied from the skill's table:

```text
/goal Slice <id> (prompt: docs/plans/<slice-slug>-prompt.md), run under the slice-implementation
skill, has reached one of three outcomes, named on the Outcome line of its last report.
<After a gate, add: This line approves the <gate> gate. After the plan gate, add as well: The
approved plan is docs/plans/<slice-slug>.md, sha256 <hash>.>

1. <Awaiting approval at the <gate> gate | Ready for handoff>. The last turn shows, as command
   output and before the report: <the proof for this segment's end>.
2. Blocked. The last report names one exception stop of the skill, the evidence for it and the
   decision needed. Nothing was changed after that report.
3. Budget reached. <N> turns have passed, and the last report prints the run record and the next
   action.
```

For the segment that ends at the handoff, the proof is the skill's final proof, written out. For a slice spanning two repos, (a), (b), (c) and (e) appear once per repo:

```text
(a) the branch, git rev-parse HEAD, the recorded base SHA, and git status --porcelain showing
    nothing the run record does not list as there at the start;
(b) every before-handoff check for the repo, each with exit=0, run at that HEAD;
(c) git diff --name-status <base>..HEAD over spec and test files, every deleted, renamed or
    modified file named in the plan, and no added skip or pending line left unexplained;
(d) the scope ledger, with as many rows as the prompt has Scope items and Acceptance lines and the
    plan has boundary cases, each row proven by its type or typed engineer;
(e) each review record's reviewed SHA, and git diff --stat <reviewed>..HEAD touching write-back
    files only, any spec among them named in the review record;
(f) where the repo uses pull requests, /tmp/pr-<slug>.md, with its section headings and line
    count; otherwise the push command block.
```

Size `<N>` to the segment. A segment that launches a Codex review runs in an interactive session.

## What not to put in a slice prompt

- Restated rules from the document. Cite the section.
- Evidence rules, loop steps, review disposition, report format. The skill has them.
- Decisions the document already made. "Decisions already made — do not reopen" was a symptom of the document not being in the repo; once it is, the section is a citation.
- A `Mode` section. The skill's gates section and the prompt's `Gates` block cover it.