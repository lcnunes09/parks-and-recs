# Design: A pull request's status is always shown

Technical notes for the Builder. The product words are in `proposal.md` and `specs/`.

## Where each part lives

| Part | Code today | Change |
| ---- | ---------- | ------ |
| 1a "Ready to merge" words | `withHealth` in `apps/web/src/office-model/thread-panel.ts` sets `readyToMerge` only when `row.state === "needs"` and `approvalStep` is set (`onHerList`); `ThreadsPanel.tsx` prints the words from `row.readyToMerge` | Set `readyToMerge` whenever `lines.open` is non-empty and every open line is `ready`, unless the row has an `ask` or `approvalStep` (those keep their line). Keep `doing` after the words (already rendered after the state paragraph). `lookAt` stays tied to the owner's list. |
| 1b newest pull request on later steps | `pullRequestRefsOf(feature.pullRequests, feature.pullRequest)`; `feature.pullRequests` is the union over steps (`features.ts` around line 280) | Verify with a test where only a Builder step names the pull request; the union already keeps it. The gap is when the Reviewer thread's own note names none and the Builder step is gone or the branch does not match. Add `pullRequestsOnBranch` matching for the feature's branch and have the Reviewer name the reference (guide text). |
| 2 never silent | `unreadLookup` in `packages/core/src/work/pull-requests.ts` returns `undefined` when `reading.status !== "connected"`, when there is no record and the repo is not refused, and `pullRequestUnread` returns nothing for a draft | Extend `PullRequestUnreadReason` with `"not-reading"` and `"draft"`; add their sentences to `unreadWords`, `isUnreadReason` and the wire check. `unreadLookup` returns `"not-reading"` when status is not connected, `"not-yet"` for a missing record, `"draft"` for a draft record. |
| 3 model help line | `Warning` in `apps/web/src/panels/ModelRule.tsx`; the alert already has `runs: "local" \| "cloud" \| "task" \| "roster"` on the wire (`office-model/model-rule.ts`) | One pure function `whereToChange(runs)` returning the fixed sentence; render it as a muted `<span>` in `warn-line`. No new data. |

## Why one reason list

The six reasons stay a closed set of the office's own words (`isUnreadReason` rejects anything else), so no text from
GitHub reaches a screen. One function owns the sentences and both the Threads row and the Board card read it (single source, no duplicate strings).

## Draft handling

Today `pullRequestUnread` returns `undefined` for a non-open record and for any record with `health` set; a draft has no `health`,
so the code needs the record to carry `draft: true` (or `state: "draft"`) from the reader. The reader already knows (it skips health for drafts). Add the flag only if not already kept; a draft is never counted in the "N not read" of the ready list (`unreadCount` filters drafts).

## Archive order

The earlier changes `show-pull-request-health`, `ready-to-merge-pill`, `say-when-pr-checks-unread` and
`approve-model-changes` are not archived yet. This change adds requirements beside theirs, and the new "Ready to
merge" requirement replaces their "Ready to merge on her list" scenario. The Release keeper archives those first,
then this one, so the main specs end up with one consistent rule. The old scenario is edited in the same archive PR.

## Guide text

Edit `docs/working-with-parks-and-recs.md` (the Reviewer row of the role table and the review bullet under the process table) and
`team/agents/reviewer.md`. Do not edit `packages/core/src/guide/rules.ts`; its test fails if the block changes without a version bump, and the block is at the 18-line cap.

## Security and SOLID

Read-only; reasons are a closed set; nothing from GitHub is shown. Each rule stays in the one place that owns it (selector in core, text in one function), so the rows, the Board and the pill cannot disagree.
