# Design

## Context

Today the tray (`NeedsYouTray.tsx`, fed by `needsYouQueue`) and the team list are separate. A waiting agent's
reason is only in its status line ("Asked you a question" from `show-questions-in-needs-you`). Session facts the
office keeps (`sessionName`, project, `runsIn`, `threadId`; `pullRequest` once `show-me-opens-pr-or-thread`
lands; work stage and feature from the pipeline) are already in the agent view. The reference is the approved
"Team Area Threads" prototype.

## Goals / Non-Goals

**Goals:** one pure model that turns what the office knows into thread rows, grouped and ordered, used by the
panel, the jump key, the lantern and the tab count so they cannot disagree.

**Non-Goals:** new events or fields, reading GitHub or message text, defining who holds a thread (role seating
change), the Teammates page, what Show me opens.

## Decisions

1. **One pure function, `threadRows(team, facts) -> ProjectGroup[]`.** A row is
   `{ title, project, ask?: { kind, tool?, canAnswer }, state, links: { pullRequest?, thread? }, holder, steps?,
   waitingSince }`. The panel renders it; `needsYouQueue` is derived from the same rows. Single responsibility
   and one table of wordings that unit tests read.
2. **Ask kind needs a stored reason.** The engine records why a session is `blocked` (`permission | question |
   attention`) where it already decides `blocked`, so nothing matches on display text. `permission` carries the
   tool name already received. `canAnswer` is true only when answering from the office is on and the question is
   open for that session. Derived state in core, not an event field.
3. **Order** is a pure sort: project by waiting count (ties by name), then rank (`waiting on you 0, working 1,
   quiet 2, waiting-for-teammate 3`), then longest waiting. The order inside a rank is not drawn in the
   prototype; longest-waiting-first is a default to confirm.
4. **Links are placed here and built by the show-me change.** The existing builders (`threadUrl` for cloud threads,
   the pull request link builder) give the addresses. A bad or missing id gives no link and the row says where it
   runs. Allow and Not now call the existing answer path.
   An Approve button shows only on a step with no pull request, and only where the office can act; with a pull
   request there is only the link. It uses the existing stage approval of the work pipeline. Where the office
   cannot act, the row shows only the thread link.
5. **Holder, role and model** are read from the seating model as is; this change only displays them. The step
   track draws only the steps the piece of work's chain has (a quick fix shows three), and none when unknown.
   The prototype now draws the short chains too.
6. **Filter state** is a view setting in the browser. The queue, the lantern, the jump key and the tab count are
   computed before the filter, so a filter cannot hide an ask.
7. **Layout**: the panel is not height-capped; chat has a two-line minimum and the column scrolls. Phone folds
   non-waiting rows under one line. The UX designer checks the build against the prototype with design-shots.
8. **Degrades gracefully.** No answering from the office means no Allow buttons; no pull request fact means no
   badge; no pipeline means no steps.

## Security

- No new data leaves a session or reaches the office; everything shown is already in the agent view.
- Titles and tool names are shown as text only. Links come only from validated ids and https addresses.
- Fail safe: when the reason cannot be told the row says "Needs you"; the filter cannot hide an ask from the count.

## Risks / Trade-offs

- A cloud thread's link opens the thread, not the card; the open ask is the latest message. No deep link is
  invented.
- Local sessions keep no link. A future change could add a way to focus a terminal.
- The For you list is not in the approved layout. It is left as is until the owner decides, so replies could
  appear in two places for a while.
- Role seating (#243) is still being aligned; this change only reads its results, so it can be built in either order.
