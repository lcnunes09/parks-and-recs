# Design: Keep threads with an open pull request visible

## Context

We inspected how archiving and pull request links work today:

- `packages/core/src/work/open-items.ts`:
  - `archiveReasonOf(item, now, facts)` already skips `REPLY_GRACE_MS` (2 min) and `STALE_ANSWER_MS` (45 min)
    for `idle` rows when `hasPullRequest` is true (`item.pullRequests?.length > 0 || item.pullRequest !== undefined`).
  - However, for `waiting` rows (or rows whose `pullRequests` array has an entry explicitly reported as
    `state: "open"`), `archiveReasonOf` still falls through to `period = ARCHIVE_AFTER_MS` (`WAIT_FOR_OWNER_MS`)
    instead of keeping the row open unconditionally while a linked PR is `open`.
  - `endOf(item, facts)` returns `undefined` if any linked PR is `open` or missing from `facts`.
- `apps/web/src/office-model/thread-panel.ts`:
  - Lines 325–361 build `OpenCandidate` entries for `FeatureView` and `LoneRow`, forwarding `pullRequest` and
    `pullRequests`.
  - Lines 365–377 build `OpenCandidate` entries for `agent:<id>` rows, forwarding only the single
    `r.pullRequest` field (not `r.pullRequests`).
  - Lines 316–323 (`calm(key)`) set `answered: true` when a row is quiet and shows `ANSWERED_WORDS` (triggering
    `REPLY_GRACE_MS` when `hasPullRequest` is false).
- `packages/core/src/work/features.ts`:
  - `featureCandidate` / `buildFeatures` (line 283) already aggregates `pullRequests` across **all steps**
    of a feature (`steps.flatMap(step => step.pullRequests ?? [])`).
  - `loneRowsFrom` (lines 517–518) collects `pullRequests` reported directly on the session plus PRs on
    `state.branch` via `pullRequestsOnBranch(state.branch, records)`.

## Coordinator / parent thread note

- **Feature-linked coordinator:** If a coordinator or parent thread belongs to a `feature`, its `FeatureView`
  already aggregates PRs opened by any step of that feature, so the open-PR guard covers it automatically.
- **Standalone coordinator (no `feature`, on `main`):** A `LoneRow` only sees PRs reported directly on its
  own session or matched to its own `branch`. It does **not** automatically inherit PRs opened by unrelated
  child sessions. Adding cross-session parent→child PR linking is intentionally left out of scope here to
  keep this change minimal, fork-safe, and free of heuristic guessing.

## Goals / Non-Goals

- **Goal:** One uniform, tool-agnostic invariant in `archiveReasonOf`: if any linked PR on an `OpenCandidate`
  is explicitly `state === "open"` in `PullRequestFacts`, `archiveReasonOf` returns `undefined` (stay visible).
- **Goal:** Forward `pullRequests` (all known PRs, not just one) when constructing `OpenCandidate` for
  `agent:<id>` rows in `thread-panel.ts`.
- **Goal:** Keep `REPLY_GRACE_MS` (2 min) and `STALE_ANSWER_MS` (45 min) unchanged when there is no open PR
  or once all linked PRs are merged/closed.
- **Non-goal:** Tool-specific exceptions (Claude, Codex, Antigravity share the exact same path) or
  cross-session PR guessing.

## Decisions

### 1. Explicit `hasOpenPullRequest(item, facts)` guard in `open-items.ts`

In `packages/core/src/work/open-items.ts`:
- Add a tiny helper:
  ```ts
  function hasOpenPullRequest(item: OpenCandidate, facts: PullRequestFacts): boolean {
    const refs = item.pullRequests ?? (item.pullRequest === undefined ? [] : [item.pullRequest]);
    return refs.some((ref) => facts.get(ref.toLowerCase())?.state === "open");
  }
  ```
- In `archiveReasonOf(item, now, facts)`, after checking whether all PRs ended (`endOf`) and whether a release
  was published (`publishedAt`), return `undefined` immediately if `hasOpenPullRequest(item, facts)` is true.
- Why: Guarantees that **neither** `REPLY_GRACE_MS` (2 min), `STALE_ANSWER_MS` (45 min), **nor**
  `ARCHIVE_AFTER_MS` (`WAIT_FOR_OWNER_MS`) can archive a row while any linked PR is open (checks pending,
  failing, or waiting to merge).
- When all linked PRs are `merged` or `closed`, `endOf` settles the row with `"merged"` / `"closed"` as
  before. When there are no linked PRs, `hasOpenPullRequest` is `false` and the existing timers apply
  unchanged.

### 2. Forward all `pullRequests` on `agent:<id>` candidates in `thread-panel.ts`

In `apps/web/src/office-model/thread-panel.ts` (around line 373), when constructing the `OpenCandidate` for
an `agent:<id>` row, pass `pullRequests` (when `r.pullRequests` is non-empty) alongside `pullRequest`, matching
`featureCandidate` and `loneCandidate`.

### How this follows SOLID

- **Single Responsibility:** `open-items.ts` stays the single source of truth for open-vs-archived decisions
  across the panel, header count, tab badge, lantern, and `N` key.
- **Open/Closed:** No new archive reasons or tool checks are added; the existing `PullRequestFacts` map
  drives the rule identically for Claude, Codex, and Antigravity.

## Security & Privacy

- Uses only existing pull request state (`"open" | "merged" | "closed"`) keyed by `"owner/repo#number"`.
- No new network calls, no PR titles or body text, no tokens or prompts.

## Risks & Migration

- **Risk:** A permanently forgotten open PR keeps its row in the active list until closed or merged. That is
  the intended behavior requested by the owner.
- **Fork safety & migration:** Two tiny, additive edits; no schema or storage migration needed.
