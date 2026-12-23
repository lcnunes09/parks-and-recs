# Design: Quiet leftover rows leave, and a work row shows its real title

## Context

All in `apps/web/src/office-model/thread-panel.ts` and `packages/core/src/work/features.ts`. Traced Dec 23 with a
scratch vitest (not committed): a QA work row whose thread ended, lastSeenAt 5 h old. With the teammate silent it
archived as quiet; with the teammate heard 1 minute ago it stayed open as "Quiet".

- `candidatesOf` sets `lastNewsAt = max(base.lastNewsAt, f.live === undefined && !inLine ? heard(holder) : 0)`.
  `f.live` is undefined once the thread stops sending notes, and `heard(holder)` reads the shared teammate row.
  Rule history: PR 396 (rows with live notes), PR 440 (45 min clock), PR 455 (the `!inLine` guard). A quiet row that
  is not in line still borrows.
- `featureRow` sets `title: readableName(feature.name)`. `FeatureView` has no title. Lone rows already use
  `titleWithoutRole(state.sessionName)` (`features.ts` lone-row builder), and `show-real-thread-titles` defines where a
  title comes from.

## Decisions

1. **Drop the borrow.** Remove the `heard(holder)` term; `lastNewsAt = base.lastNewsAt` (the feature's own
   `lastSeenAt`, which the scratch test showed is always set). The `inLine` special case disappears, so the rule is
   one line. `archiveReasonOf` in core is unchanged.
   - Check before building: does any non-live path rely on the borrow, for example a feature built only from the
     teammate's row for a local (non-cloud) session? `factsOfRow` still gives the row's status text; only the quiet
     clock changes. Task 1.1 writes a test for local sessions that report notes.
2. **Title on the view.** Add `title?: string` to `Sighting` and `FeatureStep`, filled from
   `titleWithoutRole(session.state.sessionName)` (non-empty only). `FeatureView.title` is the title of the step whose
   thread is current (`threadId`/`sessionId` match), else the newest step that has one (between steps).
3. **Row title.** `featureRow` uses `feature.title ?? readableName(feature.name)`. The row key stays
   `feature:<project>/<name>`, so nothing that stores keys (archive, seen marks) changes.
4. **No warning for the label.** `titleMissing` is for rows with no title and no name. A work row always has a
   feature name, so it keeps the label fallback.
5. **Same text elsewhere.** Archive, Chat entries and Show-me read `PanelRow.title`; nothing else to change. Check
   `chat` entries that build their own title from the feature name.

## Trade-offs

- A thread of the same teammate that is truly working but has no notes yet (first seconds) is covered: a new row has
  `lastSeenAt = now`. If notes never come, the row leaves after 45 minutes and returns on news.
- The title flips when the step changes. That matches the thread the row opens, which is the point of choice 3.

## Tests (red first)

- Scratch case promoted to a test: QA work row, own news 5 h old, teammate heard 1 min ago: archived; at 30 min:
  stays; own news returns it.
- Existing borrow tests for rows with live notes and rows between steps keep passing.
- Title: current step's thread title; role tag removed; next step replaces it; between steps keeps last; no title
  shows the readable label; Archive and Chat show the same text.
