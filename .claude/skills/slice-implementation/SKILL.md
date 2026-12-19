---
name: slice-implementation
description: Use this skill whenever implementing one slice, phase, or chunk of a written architecture or design document in any InsightPhotos repo (insgt-api, insgt-ops, insgt-app, insgt-site-sls, or any other repo in insgt-platform). Invoke when a prompt mentions a slice number, a section of a design doc, phases, STOP gates, an implementation loop, or "follow the agentic pattern" — even if it does not name this skill. Also invoke when asked to write such a prompt. Carries the survey, plan, plan review (foundation), red-green loop, adversarial review, and write-back protocol so individual slice prompts only need to state scope, contract sections, and traps.
---

# Slice Implementation

InsightPhotos is a solo-engineer polyrepo. Architecture work is written down first, cut into independently shippable slices at dependency and visibility seams, and each slice is implemented in its own Claude Code session. The engineer is the only reviewer and the binding constraint on every decision; the document is the contract; the repo is the memory between sessions.

This skill holds the parts of that workflow that are the same for every slice. A slice prompt supplies only what differs.

**Gate precedence.** The *Gates* section governs every phase-ending STOP below. Pause only at the gates selected in the slice prompt; at other phase boundaries, report progress and continue automatically. Exception stops always apply, regardless of gate selection.

**Done.** A slice is done when its handoff is complete: every row of the plan's coverage table proven, the required reviews run and their findings disposed of, the write-back committed, the checks green on the final HEAD, and the handoff produced. *Finish* is the definition and holds the proof. Passing the prompt's Acceptance lines is necessary and is not the end. A stop at a selected gate or at an exception ends a run, never the slice.

---

## Division of labor

**The design document owns:** every decision, every rule, every enum integer, every scope definition, and a versioned change log. Read the sections the prompt cites; treat them as the contract. Never restate a rule from memory when the section can be read.

**The slice prompt owns:**

- Scope and out-of-scope, by section number and by name.
- Which document sections are the contract for this slice.
- Known gaps: things the document leaves open that the plan must pin.
- Slice-specific traps the review must not accept.
- A sketch of the commit sequence.
- Acceptance: the observable results that mean this slice is done.
- Gate calibration for this slice (see *Gates*).

**This skill owns:** the phases, the evidence rules, the coverage table and the run record, the implementation loop, the review handoff, the write-back, and the report format.

**In scope for every slice.** Implementation changes stay inside the prompt's stated scope and repos. The planning, evidence, review records and write-back this skill requires for the slice are in scope as well, including its files under `docs/plans/`, `docs/architecture/` and `spec/architecture/` (in the repo that holds the design document, when that is not the slice's repo), and only as far as the slice directly requires them.

If a prompt restates a rule and the document says something different, STOP and report the disagreement. Do not pick one.

---

## Phase 0 — survey

Read-only. Nothing is written in this phase.

1. **Read the codebase notes first.** If `docs/architecture/<doc-name>-codebase-notes.md` exists, it is the `file:line` map from earlier slices. Verify each entry this slice depends on is still true; survey fresh only what the notes don't cover or what has moved. If the notes don't exist, this session creates them in the write-back phase.
2. **Prerequisite check.** Every slice depends on earlier ones. Confirm each prerequisite has landed — the scope exists, the column exists, the consumer already reads the new predicate. A missing prerequisite is a STOP, not something to work around. Building on the old predicate produces code that is correct today and wrong the day the prerequisite lands.

   *Host dev servers.* When a slice installs into the real tree or runs `bin/dev` there, no server may be running on the Mac. A TCP connection to `host.docker.internal:<port>` does not show that one runs: VS Code's port forwarder holds every forwarded port on the Mac and accepts a connection with nothing behind it. The evidence that no host server runs is the engineer's `lsof -nP -iTCP:<port> -sTCP:LISTEN` on the Mac, one per port. A listener other than VS Code's `Code Helper` is a server. The session's part, with its own servers stopped, is an HTTP request to each port through `host.docker.internal` (bash `/dev/tcp`, since `curl` is declined), expecting no status line. A status line, or an `lsof` that names another process, is a missing prerequisite. A plan does not read an open port as a running server.
3. **Survey what this slice touches.** For each file: what it does, what computes it, what reads it, what tests it. Include the patterns to copy — the nearest existing migration of the same shape, the nearest existing spec that builds the same fixtures, the nearest existing job.
4. **Grep for collisions.** Every column, enum, scope, route, or component name this slice introduces: confirm nothing already uses it. For a contract change, grep the consuming repo too — the serializer field, the enum value, the route — since the Angular side mirrors Rails enums as hardcoded consts.

Report the survey and flag anything that changes the plan. STOP only if the survey gate is selected; otherwise continue to the plan.

---

## Phase 1 — plan

Nothing is implemented in this phase. The plan is written to `docs/plans/<slice-slug>.md` — the slug is the document's short name and the slice id, as in `account-classification-slice-4` — in the slice's repo (the first repo on the `Repo:` line for an ordered pair), before any implementation, whatever gates are selected, and the report names its path. It stays uncommitted through planning and the plan review, and is committed as the slice branch's first commit once the review and any selected plan gate have passed, so that every later change to an expectation shows in its diff.

- **Pin every gap the prompt named.** State the exact rule chosen, the alternative rejected, and why. A gap left as "we'll see during implementation" becomes a decision made at the worst possible time with no record.
- **Approach per unit of work.** SQL or Ruby, window function or array scan, signal or observable — chosen to read like the surrounding code, not to be interesting. Estimate runtime or bundle impact where it matters.
- **Contract impact.** If the slice changes a serializer, permitted params, a route, or an enum that a client repo mirrors: name the serializer, the request spec, and the consuming repo's model or const that must change, and state the deploy ordering — `insgt-api` lands before any consumer that depends on it. The slice prompt's `Repo:` line names the ordered pair; a contract change the prompt did not name as cross-repo is a finding against the prompt, not something to absorb.
- **Model spend.** If the slice adds or changes a call to the Anthropic API: the cost estimate (model, tokens per call, cadence, $/month at current volume) must be in the plan or cited from the document. No estimate is a STOP.
- **Spec plan** with the boundary cases listed by name. The document's edge cases (the refund, the cancelled order, the `parent_pays` child, the 365-day boundary) are the minimum. A spec plan that only covers the happy path is not a plan. Where the document has a contract spec (`spec/architecture/<doc-name>_spec.rb` or the Angular equivalent), the spec plan also names the invariants this slice adds to it: pinned integers, scope behavior on the canonical fixtures, boundary rules. They are units of work in the loop, not something added at write-back.
- **Coverage table.** One row for every Scope item and Acceptance line in the prompt, under the prompt's own numbers (S1, A1, …), and one for every boundary case the spec plan names (B1, …). Each row says what proves it, by one proof type:
  - `spec`, the default: the spec file and the example's description (RSpec; Vitest for state-layer code; Cypress for component and route behavior).
  - `check`: a command and the output it must print (a count, an empty diff, the migration cycle, a build, a post-deploy spot check).
  - `document`: a write-back file, or the shift memo.
  - `engineer`: a judgment only the engineer can make (how a screen looks, whether a shifted number is acceptable). The session prepares the evidence and the row stays open for the engineer at the handoff.

  A row that is not `spec` cites the rule that makes it so: the migration cycle, the build, the post-deploy verification, a write-back step, the shift memo, or the prompt marking the line as the engineer's. Three things are `spec` and nothing else: an endpoint or serializer change (a request spec, with its authorization cases), a pinned integer or scope rule (the contract spec), and a boundary the document names (a spec on the canonical fixtures). The table holds no status; progress lives in the run record. Once the plan is committed, a change to a row's requirement, proof type or expected value is a plan change, made in its own commit with the reason; where it needs a decision, the exception stops govern. Where an older prompt has no Acceptance section, the plan takes the lines from the document's slice row and says so.
- **An expected value names the state it was measured on.** Every expected value in the plan says where it was read: the base, a named commit's state, or the end state. A table or section may say it once for all its values. A check scheduled at a commit is trialled on that commit's own state (its `package.json`, lock and sources) and in the form it will run there, with the lock or without one. An intermediate state can fail where the end state passes. Where only another state was measured, the plan says so beside the value, gives the reason it carries over, and lists the check under *Unverified*.
- **Review carry-in.** If the design document's own review or drift audit left items to the plan (the document's status note names them), each gets a pinned decision here, with the finding cited.
- **Commit sequence**, one concern per commit, following `git-commit-messages`. Bisect integrity is the reason: eight months from now the engineer will be bisecting, and a commit that mixes a migration with a calculator change halves the value of the bisect.
- **Post-deploy verification**: the command to run after deploy and 3–5 spot checks with expected values *reasoned from the rules before the code exists*. Expectations written after seeing output are not expectations.
- **Risks**: anything the survey found that could make this slice disagree with an earlier one.

### Plan review

An independent model reads the written plan before the plan gate. It runs for every foundation slice (see the gate table) and for every follow-up whose plan document is the design, with no reviewed design document behind it; edge slices skip it. The step stays in plan mode, and the only file it edits is the plan.

- **Snapshot.** The plan is not committed. Copy it to `/tmp/codex-plan-review-<slice>/plan.md` and pass that absolute path as `<<PLAN_PATH>>`. Record its `sha256sum` before and after the run; a changed hash invalidates the run. Triage against the snapshot's line numbers. Neither sandbox mode needs the plan inside the run directory.
- **Fill.** Copy `plan-review-brief.md` (beside this file) to the scratchpad and replace every `<<…>>` placeholder from the plan and its slice row. `<<BASE_SHA>>` is the plan's base ref resolved — the repo's default branch, which `codex-review` names per repo (`master` for insgt-api, `main` elsewhere). `<<RUN_DIR_NOTE>>` is one sentence, by sandbox mode — worktree: "The run directory is a detached worktree at <base>; read files directly."; read-only: "The working tree may differ from <base>; use `git show <base>:<path>`." `<<SLICE_CHARACTER>>` is the row of the gate table the slice was classified under, or "follow-up whose plan is its design"; `<<FOUNDATIONS>>` is the foundations it touches, or "none". Change nothing else.
- **Run.** Take the sandbox probe, run directory, invocation, and read-only verification from `codex-review`, the same way the predeploy review skills do; restate none of it. The model is `codex-review`'s; the effort is `max`. In worktree mode, detach the worktree at the plan's base ref, not HEAD, and record that SHA. The brief goes in on stdin (`-` as the prompt) and the output to the scratchpad with `-o`, in the background with no timeout.
- **State.** The worktree add and remove and the `/tmp` writes are this step's only state changes. Neither touches refs or the working tree, so plan mode permits them.
- **Triage, one round.** Verify each finding against the repo before accepting it. Give each one a disposition: fixed (the plan edited), rejected (a one-clause reason), or out of scope (where it is recorded). A finding that challenges a decision the document has already logged, or a reviewed design, becomes an open question for the engineer, not a plan change. Run a second round only if a blocker fix changes the commit sequence or the migration shape.
- **If it cannot run.** Codex missing or capped, or `codex-review`'s read-only verification still failing on the re-run: record why in the plan's *Plan review* section and STOP at the plan boundary, whether or not that gate is selected. Going on with an unreviewed plan is the engineer's decision.
- **Record.** Add a *Plan review* section to the plan: model, effort, sandbox mode and base SHA, then one line per finding (ID, severity, disposition, and the change or reason). Add the questions the review raised to the plan's open questions. Present the plan at the gate with the blockers and rejections listed in the reply.

Report the plan and its path. STOP for approval only if the plan gate is selected; otherwise complete any plan review the slice requires and continue to implementation.

---

## Run record

The repo is the memory between sessions; the run record is the memory inside one. It is `/tmp/slice-<slice-slug>/run.md`: outside every repo, so it never dirties a tree, and one file even when the slice spans two repos. Create it at the branch cut and keep it current. It holds:

- for each repo the slice touches: the branch, the base SHA and the starting `git status --porcelain` output;
- the gate selection;
- each coverage row's status;
- strikes, one line per attempt (see *Three strikes*);
- review rounds per repo, each with the SHA it read;
- the next action, in one sentence, rewritten at every commit and before every stop.

It holds no commit hashes: an allowed amend would make them stale. The final ledger takes them from `git log <base>..HEAD`.

Command output that is evidence goes to `/tmp/slice-<slice-slug>/evidence/`, one file per run, captured as *Checks* describes.

A file that a later gate or check compares against (a trial's lockfile, a baseline listing, a build manifest) is copied into the run record's directory when it is made, and its `sha256sum` is written in `run.md`. A hash alone is not enough: when the comparison fails, the file is what shows where. A file left only in a scratch copy is gone by the time the gate asks for it.

**Trial copies.** A trial whose result will be compared with the real tree runs on an rsync copy of that tree, untracked files included, never on a `git archive` or a worktree. Untracked configuration, such as a registry setting, changes what an install resolves, and a copy without it produces a lockfile that differs from the real one for a reason the diff does not show.

Make the copy with anchored excludes, `rsync -a --exclude /dist --exclude /.angular --exclude /node_modules <tree>/ <copy>/`. An unanchored `--exclude dist` matches at every depth and drops `node_modules/*/dist`. Before the copy's first run, check it against the tree: `cmp` every path `git ls-files` lists, with none missing or different, and where `node_modules` is copied, the same file count in both. A run on a copy that fails this check is void. The run record lists its evidence files as void, beside the files that replace them, and no plan, report or write-back cites one.

A copy handed to a reviewer is the opposite case: it is a `git archive` or a detached worktree (`codex-review`'s worktree mode), so that nothing untracked leaves the tree.

**After a resume or a compaction**, before any other action: read the run record, then `git status` and `git log --oneline <base>..HEAD` in each repo. A row marked done whose spec or commit is no longer there reopens. Recheck what is stale or uncertain; do not rerun everything.

A devcontainer rebuild clears `/tmp`. If the record is gone, rebuild it from the plan's coverage table and `git log`, taking each base again from `git merge-base`; rerun any before-handoff check whose evidence file went with it; and say in the next report that the record was rebuilt and that the starting status is no longer known.

---

## Implementation loop

Run this loop once per unit of work — one column, one component, one migration — never once per phase. A contract-spec invariant from the spec plan is a unit too; where the behavior it pins already exists, its red is the deliberate break.

Before the first commit, be on the slice branch in each repo the slice touches, cut from that repo's default branch (`master` for insgt-api, `main` elsewhere) if it does not exist yet, and confirm it with `git branch --show-current`. At that moment write the base (`git merge-base <default> HEAD`) and the output of `git status --porcelain` into the run record. Every later diff is against that SHA, never against the default branch, which can move during a long run. A change that was already in the tree at the start is listed in the report; it is never staged, cleaned or committed to make the status empty.

1. **Red.** Write the spec first. Run it. It must fail, and it must fail for the right reason: a missing method, not a syntax error in the spec.
2. **Green.** Implement the smallest thing that passes.
3. **Deliberate break.** Change one thing the spec is supposed to guard — an enum integer, a boundary, a predicate — and confirm the spec goes red. Restore. Paste the red output. A spec that has never been seen red proves nothing; this step is the only evidence it guards anything.
4. **Lint and typecheck** the touched files: `rubocop` for Rails; `eslint` and `ng build` for Angular (`tsc --noEmit` where the app has a script for it).
5. **Full suite for the touched area.** Not just the new examples. Existing behavior must produce identical results. An existing expectation changes only where the plan names it as an approved change of behavior; any other changed, skipped or deleted existing spec is a regression in this slice, not a problem for an earlier one.
6. **Commit.**

**Three strikes.** A strike is one failed attempt to get one step of the loop to pass for one unit of work. The red of step 1 and the red of step 3 are expected and never count. Each strike gets a line in the run record: what was tried and what was seen. Between strikes change the approach, never the expectation. At the third strike on the same step of the same unit, STOP and report. A fourth approach chosen under pressure is how a workaround gets committed.

**Checks.** Each check runs the way its repo runs it: the script or command in that repo's `README.md`, `package.json` or CI workflow, not one composed here.

- In the loop: steps 4 and 5, on the touched files and the touched area.
- Before the handoff, whole, in each repo touched, so that a spec added after the loop has run: in a Rails repo, `rubocop` and the full `rspec` suite, with `brakeman` and `bundler-audit` where the repo runs them; in an Angular repo, lint, the full Vitest suite, the Cypress specs for the touched feature, and the production build. Add any pre-deploy check that repo's predeploy review skill lists.

The before-handoff commands run on the final HEAD, after the write-back commits. Capture each by redirect to its evidence file, never through a pipe (`| tee` reports the pipe's status, not the command's), and print `echo "exit=$?"`, `git rev-parse HEAD` and `git status --porcelain` in the same call. The tail of each run and those lines go in Evidence.

### Migrations

- `migrate`, `rollback`, `migrate` again. Paste the schema diff (`db/schema.rb` in insgt-api today; `structure.sql` once PostGIS lands); it must contain only the expected changes.
- `strong_migrations` checks are the rule. Concurrent indexes, `disable_ddl_transaction!`, and the four-migration sequence for anything that ends `NOT NULL`: nullable add, backfill, unvalidated CHECK, validate-and-flip (`insgt-api/README.md` §Migrations; `order_types.category_type`, `db/migrate/20260904120000..3`, is the worked example).
- Diff whichever schema file the repo ships. insgt-api ships `schema.rb`; a review that flags that as wrong is itself wrong.
- Rolling-deploy safety: name the window where old code runs against the new schema, and the window where new code runs against the old schema, and confirm neither fails. Additive nullable columns satisfy this; anything else needs a stated ordering.
- A migration that has been pushed, merged or deployed is fixed: its applied behavior stays as it is, a correction is a new forward migration, and migration bookkeeping (`schema_migrations`) is never altered to force a rerun. One that exists only on this unpushed branch and this dev database may still be rolled back and edited. A clear, safe correction that restores the approved contract proceeds within the review; a new schema decision, or a correction that could destroy data, is an exception stop.

### Angular

- State-layer code (reducers, selectors, mappers, facades) ships with Vitest per `angular-unit-testing`. Component and route behavior is Cypress-only.
- Build before commit. A green Vitest run with a broken template is not green.
- Load `angular-core` and the app-specific skill; the pattern to copy is the reference component the prompt names, not the nearest file.
- In a slice that pins versions, every `ng` command runs with `NG_DISABLE_VERSION_CHECK=1`. Without it, `ng update` fetches and runs `@angular/cli@latest`, which can be newer than the slice's release-age cutoff. Installs go through npm. `ng update` runs only with `--migrate-only`, one package at a time. The log line "Installing a temporary Angular CLI" is an exception stop: record the version and its publish date.

---

## Verification

After the loop completes for the whole slice:

- Run the post-deploy verification from the plan against the dev DB. Compare to the reasoned expectations. **Explain every mismatch; never adjust the expectation to match the output.** A mismatch is either a bug or a wrong rule, and both are findings.
- Report runtime, bundle, or query-count delta where the plan estimated one.
- **Shift memo when visible numbers move.** If existing values that a human reads change as a result of this slice, compute old and new side by side across the full population, diff, and produce a one-page memo stating which records moved, by how much, and in which direction. "Numbers changed and nobody knows why" is a trust failure with the only person who reads them.

Report the results. STOP only if the verification gate is selected; otherwise continue to adversarial review.

---

## Adversarial review

Run the repo's predeploy review skill over the full diff of the slice — `predeploy-review-rails` for insgt-api, `predeploy-review-angular` for any Angular repo — including the Codex second-opinion step and its triage. A slice spanning two repos runs both, each over its own repo's diff.

The review must not accept, without evidence in the diff:

- Any predicate that re-derives what an existing scope or selector already defines.
- A default on a column the document declares nullable, or a `NOT NULL` the document doesn't specify.
- A change to how an existing column, metric, or selector is computed, unless the slice's scope names it.
- An enum, serializer, or permitted-params change in `insgt-api` with no matching change — or a named follow-up commit — in the consuming repo's model or const.
- A spec whose deliberate-break red output was not shown.
- A coverage row of any type but `spec` with no rule cited for it, or an endpoint, serializer, pinned-integer, scope or named-boundary invariant proven by anything but a spec.
- A changed, skipped or deleted existing spec the plan does not name.
- Anything on the prompt's slice-specific trap list.

**Disposition per finding:** fix in place if in scope and clearly correct, re-running the loop on the fix; otherwise record it as out of scope with the reason and where it should go. Amend only the commit the finding belongs to, and only on an unpushed branch; otherwise add a fix commit. A migration that has been pushed, merged or deployed is corrected by a new forward migration, never by an amend (see *Migrations*).

**Two rounds.** Re-run the review after fixes. If findings remain after the second round, STOP and list them. A third round is the engineer's call. Rounds are counted per repo reviewed, and each is entered in the run record with the SHA it read.

---

## Write-back

The slice is not done until the repo remembers it.

1. **Document amendment.** Every gap the plan pinned, every decision the implementation made that the plan didn't anticipate, becomes a short amendment to the design document with a version bump and a line in its change log. The next slice reads the document, not this session's transcript.
2. **Codebase notes.** Update `docs/architecture/<doc-name>-codebase-notes.md` with the `file:line` map this slice established or changed. Keep it flat and factual: file, line, what it is, which slice put it there.
3. **Contract spec.** If the document has a contract spec (`spec/architecture/<doc-name>_spec.rb` or the Angular equivalent), this slice's invariants were named in the spec plan and written in the implementation loop, so each has been seen red and sits inside the adversarial review. Here, confirm every planned one is present. An invariant the implementation discovered is added now, through the loop, with its deliberate break shown, and the review record names it as added after review. The contract spec is what catches slice 6 quietly breaking a slice 2 rule; per-slice specs never will.
4. **Review record.** Write `docs/architecture/reviews/<date>-slice-<id>-<repo>.md` from the record text the adversarial review produced (one file per repo reviewed; it names the SHA each round read). The handoff's review section is cut from the same text.

These are commits, following `git-commit-messages`, and they are part of the slice.

---

## Finish — handoff and final report

**Scope ledger.** Before the handoff, print the plan's coverage table with each row's proof as it stands at HEAD: a spec with its commit (`git log <base>..HEAD -- <spec path>`), a check with its command and evidence file, a document with its commit, or `engineer` with the evidence prepared and acceptance pending. State how many Scope items and Acceptance lines the prompt has and how many boundary cases the spec plan names, against the number of rows; the two are equal. A row that is unproven and not typed `engineer` means the slice is not finished, and the report says so. `engineer` rows are listed first in the final report.

**Final proof.** The last turn before the final report shows, as command output, with items 1, 2, 3 and 5 once per repo touched:

1. The branch, `git rev-parse HEAD`, the recorded base SHA and `git status --porcelain`, which shows nothing the run record does not list as there at the start.
2. Every before-handoff check, each with its `exit=0` line, run at that HEAD.
3. `git diff --name-status <base>..HEAD` over the repo's spec files (`spec/` in a Rails repo; `'*.spec.ts'` and `'*.cy.ts'` in an Angular one): every deleted, renamed or modified file is one the plan names. Then the added lines of the same diff matching `skip`, `pending`, `xit`, `xdescribe`, `xcontext`, `.only` or `.todo`: none, or each explained.
4. The scope ledger, with its counts.
5. Each review record's reviewed SHA and `git diff --stat <reviewed>..HEAD`: write-back files only, any spec among them named in the review record.
6. Where the repo uses pull requests, `/tmp/pr-<slug>.md`: its section headings and line count. Otherwise, the push command block.

An inventory shows which files moved, not whether an assertion was weakened; that judgment is the review's and the engineer's.

After all required checks, verification, adversarial review, fixes, and write-back are complete, produce the handoff: the branch name; the commit list with hashes and subjects, stating which are still local; the pre-handoff checks (full suite, lint, build) pasted as evidence; and the command block the engineer runs for the push — and for `gh pr create`, with the body at `/tmp/pr-<slug>.md` cut from the final report, where the repo uses pull requests. The push is the engineer's: the session's permissions deny it, and the session never claims to have pushed, opened a PR, merged, or deployed. Then give the final report with the handoff at its end. The end gate is this completed handoff; it is not an approval pause before writing it.

Do not merge or deploy. Merging and deployment remain the engineer's decisions. If a required check, review, write-back step, or the handoff cannot be completed, report the blocker and remaining work; do not claim the slice is finished.

---

## Gates

The phase approval gates are **after survey**, **after plan**, and **after verification**. **At the end** means the final handoff after write-back. **All** means all three phase approval gates plus the final handoff.

The slice prompt's gate selection takes precedence over phase-ending STOP instructions. At a selected phase gate, report and wait; do not read ahead into the next phase while waiting. At an unselected boundary, report progress and continue automatically through implementation, verification, adversarial review, in-scope fixes, write-back, and the handoff. Skipping a pause never skips the work or evidence required for that phase.

The table gives the recommended gates for each kind of slice. An explicit selection in the prompt may add or remove approval pauses; it never removes required work, reviews, evidence or exception stops. The engineer is the bottleneck at every STOP, and a gate that cannot change a decision costs an afternoon without buying safety. The split follows foundation versus edge: a foundation is something other code or another repo depends on.

| Slice character | Recommended gates | Plan review |
| :--- | :--- | :--- |
| Foundation: a scope or predicate other code reads, a metrics calculator or its nightly recompute, order lifecycle or billing rules, payments, the Twilio sender, the disclosure pipeline, a serializer or enum consumed by more than one client repo | All | Yes |
| Visible or computed values: changes what a human sees or touches existing computed values, without touching a foundation | All | No |
| Additive: new columns, new scopes, a new endpoint with its single consumer; nothing existing reads it yet | After plan; after verification | No |
| Screen or component only, against an existing serializer | At the end | No |
| Mechanical: enum add, five-row backfill, copy change | After plan; at the end | No |
| Bug fix inside an already-landed slice | At the end | No |

When the prompt says nothing, all gates apply. An unclear gate selection is not permission to skip a pause. A follow-up whose plan document is the design, with no reviewed design document behind it, takes the plan review whatever its row.

**Classifying a slice.** Classify by the decisions and invariants the slice introduces or changes, not by whether it contains a migration. A bounded additive migration that implements an already reviewed design stays in the additive row. A change to anything the first row lists — what a shared scope or predicate means, how a metric is computed, lifecycle or billing rules, a contract more than one client reads — takes the foundation row. A foundation designation the reviewed design already assigned stands.

### Running under a goal

A run may be given a `/goal`. Claude Code then starts another turn whenever one ends, until a small model that reads only the conversation judges the goal's condition met. That model opens no file and runs no command. A goal changes neither the gates nor the stops; it replaces the engineer typing "continue".

- **One goal per segment.** A segment runs from the start of the slice, or from a selected gate, to the next selected gate or to the handoff. The prompt's gate selection alone decides the segments. The engineer sets every goal; the session never sets or replaces one.
- **The condition is complete in itself.** It names the slice, the prompt's path and this skill, then the three outcomes with the segment's proof written out, because the evaluator cannot read this file. `references/prompt-template.md` has the line. The prompt's Acceptance list alone is never the condition: it can hold before the review, the write-back and the handoff exist.
- **Three outcomes end a segment,** and the report's Outcome line says which:
  - *The endpoint.* The last turn shows the segment's proof as command output, then the report.
  - *Blocked.* An exception stop applies. The report names it, after the stop sequence below. Being under a goal is never a reason to work around a stop, try a fourth approach or run a third review round.
  - *Budget reached.* The turn count in the condition has passed. The report prints the run record and the next action.
- **The next goal.** At a selected gate, Next step gives the goal line for the following segment, built from the table below without reading ahead. The engineer pasting it is the approval, so the line says what it approves: the gate and, at the plan gate, the plan's path and `sha256sum`.
- **Budget.** The turn count is sized to the segment. It is judged from the conversation and starts again on a resume, so it prompts a stop and limits nothing; a headless run takes its hard limits from `--max-turns` and `--max-budget-usd`.
- **Codex.** A segment that launches a Codex review runs in an interactive session. The review has no timeout, and a headless session is not brought back to look at background work that has stalled.

| Segment ends at | The last turn shows |
| :--- | :--- |
| The survey gate | The survey report. |
| The plan gate | The plan's path and `sha256sum`; its *Plan review* section, where the slice takes one; the count of prompt items and boundary cases against coverage rows; the plan report. |
| The verification gate | The run record; `git status --porcelain` and `git log --oneline <base>..HEAD` in each repo; the loop's checks for each repo touched with their exit status at that HEAD; the verification report with its spot-check table. |
| The handoff | The final proof under *Finish*, then the final report. |

### Exception stops — always apply

Gate selection never overrides a missing prerequisite, a prompt that disagrees with the document, a missing model-spend estimate, a plan review that could not run, a migration correction that needs a new schema decision or could destroy data, the three-strikes limit, or unresolved review findings under the two-round rule. Fix clear in-scope findings within that review process; STOP when a finding cannot be safely resolved or justified as out of scope. Report the blocker, evidence, and decision needed before continuing. The report names which stop in this section applies.

**A stop is reported at the stop.** When a STOP condition is met, the run stops there and reports, whatever the cause looks like. That includes a condition met because the reference itself is defective: a trial that was built wrongly, an expected value counted on a different basis, a citation that is off. Judging that the mismatch is harmless and continuing, with a note for the next gate, is the decision the stop exists to give the engineer.

**Stopping.** Before the report of any stop: restore a deliberate break that is still applied, stop any server this session started, name any review still running, write the next action in the run record, and list what is left behind. Where restoring is not clearly safe, leave the state as it is and say so. After the report, change nothing.

If the survey or implementation shows that a slice classified below the foundation row changes a foundation (the table's first row), STOP before making that change. Report the scope change and the proposed classification, plan, and gates; wait for the engineer to reassess them. Do not silently retain the lighter gate selection or broaden the slice.

A gap the prompt did not name is handled by what it touches. If the choice stays inside the slice's scope and is cheap to reverse, pin it and record it under Decisions. If it needs a new schema decision, changes a serializer, permitted params, a route or an enum a client repo mirrors, or touches a foundation, STOP.

---

## Evidence rules

These apply to every phase and every report.

- `file:line` for every claim about existing code. "The calculator handles this" is not a claim; `app/services/account_metrics/calculator.rb:41` is.
- The grep command and its empty output for every "there is no X."
- `grep` here is ugrep and `rg` is a Claude Code shell function, not a binary. Write every pattern for `grep -rn -E`: bare `|` for alternation, `[(]` and `[{]` for literal brackets, `-F` for a literal string. `\|` is a literal pipe (counts come back 0) and `\(` errors. A prompt that says `rg` means this.
- Spec output pasted, red and green, not summarized. A run that is evidence is captured by redirect with its exit status, as *Checks* describes, so the paste survives a compaction.
- Nothing "should work." It ran, or it is listed as unverified.
- Facts, assumptions, and estimates labeled as such and kept apart.
- Where a document section and the code disagree, quote both. Do not resolve it silently in either direction.

---

## Report structure

Every selected gate, exception stop, and final handoff uses this shape; omit sections that are empty for the phase. At unselected boundaries, give a brief progress report and continue without requesting approval.

```
## <Phase name> — <slice identifier>

### Done
### Evidence
### Decisions made in this phase
### Open questions for the engineer
### Unverified
### Next step
```

A report that ends a run opens, under its heading, with one line: `Outcome: awaiting approval at <gate>`, `Outcome: ready for handoff`, `Outcome: blocked: <the exception stop>` or `Outcome: budget reached`.

At a selected phase gate or exception stop, name the approval or decision needed in **Next step**. When gates were skipped, the final report lists every decision, open question and unverified item from the skipped boundaries, since it is the first report the engineer reads. The final report adds: the plan's path, the scope ledger with its `engineer` rows first, commit hashes with subjects, review findings and disposition, the spot-check table, the post-deploy command, the write-back commits, and the handoff (branch, push command block, PR body path where used), stating which commits are still local. State that the push, merge, and deployment are pending the engineer.

---

## What this skill does not decide

- Which slice to do next, or whether the document is right. That is the document's job and the engineer's.
- Whether to add a fourth approach after three strikes, or a third review round. Those are STOPs.
- Anything domain-specific — null-not-zero semantics, `parent_pays IS NOT TRUE`, enum starting at 1. The document says those; cite it.

## Prompt template

`references/prompt-template.md` is the skeleton for a slice prompt that relies on this skill, and holds the goal line for a run under `/goal`. Read it when asked to write one; it is deliberately short. `plan-review-brief.md` is the reviewer brief the plan-review step fills; it is not read in any other phase.
