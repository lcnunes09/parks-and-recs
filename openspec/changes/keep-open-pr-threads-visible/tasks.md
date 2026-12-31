## 1. Core open-PR guard (test first)

- [x] 1.1 Write failing unit tests in `packages/core/src/work/open-items.test.ts` verifying:
  - an answered row (`answered: true`, `idle: true`, `needsOwner: false`) with an `open` PR stays open past `REPLY_GRACE_MS` (2 min) and `STALE_ANSWER_MS` (45 min);
  - a `waiting` row with an `open` PR stays open past `ARCHIVE_AFTER_MS`;
  - a row with one `merged` and one `open` PR stays open until the open PR merges or closes;
  - once all linked PRs are `merged` or `closed`, the row archives with that reason as before;
  - an answered row with no PR still archives at `REPLY_GRACE_MS` (2 min).
- [x] 1.2 Add `hasOpenPullRequest(item, facts)` guard to `archiveReasonOf` in `packages/core/src/work/open-items.ts`.

## 2. Threads panel wiring (test first)

- [x] 2.1 Write failing unit tests in `apps/web/src/office-model/thread-panel.test.ts` verifying:
  - an answered `agent:<id>` row with multiple `pullRequests` where one is `open` stays visible past `REPLY_GRACE_MS` (2 min);
  - a feature row whose PR is linked from one of its steps stays visible while that PR is `open`.
- [x] 2.2 Forward `pullRequests` (when non-empty) on `agent:<id>` candidates in `apps/web/src/office-model/thread-panel.ts`.

## 3. Verification

- [x] 3.1 Confirm the rule behaves identically across Claude, Codex, and Antigravity events with zero tool-specific branches.
- [x] 3.2 Run `npm test`, `npm run typecheck`, and `npm run spec:validate`.
