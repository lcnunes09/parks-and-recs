# Design

## Context

Needs you is built from `needsYouQueue` (`apps/web/src/office-model/needs-you-alert.ts`): waiting agents from
`needsYou(team)`, then model questions and alerts, then feature asks. The tray (`NeedsYouTray.tsx`) draws one
row per ask. A waiting agent's status line already tells permission from a question ("Asked you a question" from
`show-questions-in-needs-you`). The session facts the office keeps (`sessionName`, project, `runsIn`,
`threadId`, and `pullRequest` once `show-me-opens-pr-or-thread` lands) are in the agent view.

## Goals / Non-Goals

**Goals:** one pure function that turns what the office knows into an entry (thread, kind, line, target, rank),
used by the tray, For you, the jump key and the tab count, so they cannot disagree.

**Non-Goals:** new events, new fields leaving a session, reading GitHub, reading message text.

## Decisions

1. **One pure function, `describeAsk(agent, facts) -> AskEntry`.** `AskEntry` is
   `{ thread, kind, line, target, rank, waitingSince }`. The tray, For you, `needsYouQueue` and the tab count
   all call it. Single responsibility, and the wording lives in one table that unit tests check.
2. **Kind comes from state plus status line, no new data.** `blocked` + approval event → `allow`;
   `blocked` + the "Asked you a question" line (set by the engine) → `question`; `blocked` from
   `needs_attention` → `needs-you`; feature ask → `stage`; `replied` with a pull request this turn → `pr`;
   `replied` → `reply`. To avoid matching on display text, the engine records a small `reason` on the blocked
   state (`permission | question | attention`), set where it already decides `blocked`. This is derived state in
   core, not an event field.
3. **Rank is a number per kind** (`allow` 0, `question` 1, `needs-you` 2, `stage` 3, then For you 10+), sorted
   with the existing waiting-since time as the tie-break. `needsYouQueue` sorts by it; the N key and the tab
   count read the same queue.
4. **Target is a discriminated union**: `{ kind: "approve-here" } | { kind: "url", href } | { kind: "place",
   words }`. `url` is built only by `threadUrl` and the pull-request link builder already in core, which accept
   only https addresses of the expected hosts. `place` is the fallback ("In your terminal"). A `place` renders
   no button.
5. **Thread title.** `sessionName` when present and passing the existing label rules; otherwise project,
   teammate, `runsIn`. Titles are shown as text, never as markup.
6. **Dependencies on other changes degrade gracefully.** Without `answer-from-office`, `allow` shows the
   "answer in your terminal" line. Without `show-me-opens-pr-or-thread`, no `pr` kind exists and a reply shows as
   `reply`. Each is a pure input check, so the code works before and after those merge.
7. **UI.** The tray row gets title line, kind chip (icon + colour + words, never colour alone), action line and
   button. Drawn first in the approved prototype by the UX designer; the build matches it, with the CI
   design-shots check.

## Security

- No new data leaves a session or reaches the office. Everything shown is already in the agent view.
- Links are built only from validated ids by the existing builders; a bad id yields `place`, not a button.
- All text is rendered as text. A thread title that looks like a secret is already refused by the event rules.
- Fail safe: when the kind cannot be told, the entry is "Needs you" and says where the session runs.

## Risks / Trade-offs

- A cloud thread's link opens the thread, not the exact card. Acceptable: the open ask is the latest message.
  Deep links to a card are not known to exist, so none are invented.
- Local sessions keep "no link". A later proposal could add a way to focus a terminal; not promised here.
- Re-ranking changes the order the owner is used to; the scenarios and a short note in the entry help ("most
  blocking first").
- The biggest gap (what the question is about) stays open without an agent-written line. Raised as a sign-off
  point rather than slipped in.
