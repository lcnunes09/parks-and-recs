# Design

## Context

- Reporter notes carry `project`, `tool`, `label`, `sessionName`, `topic` (opt-in), `model`, `device`, `runsIn`,
  and after PR #195 an optional `kind`. Nothing reads files, messages or GitHub.
- `team/roster.yaml` already has per-agent `sign_off` rules (`approve-proposal`, `merge-to-main`,
  `publish-release`) and the office has an approvals table (change `answer-from-office`).
- CONTRIBUTING requires `<type>/<topic>` branches, and the spec change name equals the topic.

## Goals / Non-Goals

**Goals:** a feature name and stage per piece of work from what the office already sees plus one new
allow-listed field; a board that follows the work; her approvals recorded.

**Non-Goals:** orchestrating agents; reading text or GitHub; holding unstarted work.

## Decisions

1. **`feature` is one more allow-listed field**, derived in the reporter exactly like `kind` (git branch
   read with a 50 ms limit, no shell): the part after the first `/`, kept only if it matches `^[a-z0-9-]{1,60}$`.
2. **Features are rows in the office, built from notes.** A new pure module `packages/core/src/work/features.ts`
   folds notes into `Feature { project, name, stage, lastSeenByStage, teammates }`, same history → same board.
   Stage comes from one table `KIND_TO_STAGE` (data, not branches): spec, docs → spec; feat, fix, refactor,
   perf, test → build; release, ci, chore, build → ship. A roster helper `reviewer` working for a session on
   that feature marks review. The kind table of PR #195 (which picks the teammate) is separate and unchanged.
3. **Approval is recorded, not inferred.** A `FeatureApproval` row per (project, feature, stage) is written
   when the owner taps "approve" in the office (reusing the approvals path of `answer-from-office`).
   "Waiting for you" = finished stage (quiet 30 min or session ended) without an approval row.
   Alternative: read the PR merge from GitHub. Rejected for now (needs a read key; later proposal).
4. **"Ready for" is derived**: stage N approved, no session seen in stage N+1 for that feature. It is a list,
   not a queue the office feeds. Starting the work is done by the owner in a Claude thread.
5. **The owner can name or merge features** (a feature picker on a card) for threads without a usable branch.
   Stored on the office like seats, shared via the relay like the rest of the office day.

## Security

- One new word leaves a session (`feature`), strictly validated; nothing else from the branch.
- Approvals are the owner's taps in the office; nothing is approved by a note, and nothing is started.
- No GitHub access, no new keys.

## Risks / Trade-offs

- Threads on `claude/...` branches get no feature and no stage kind: they depend on the owner naming them. A
  later change could add a one-word "declare feature" a thread runs itself.
- A feature may seem stuck if the owner never taps approve. That is the point: it shows in Needs you.
- Needs PR #195 merged (kind field). Both are independent otherwise.
