# Design: a shorter Chat that names its thread

## Context: how lines are made today

All of this was read from the code, not run.

- `packages/core/src/chat/work-line.ts` holds `RULES`, an ordered table. One rule per kind of work line: a helper
  starts ("Over to you"), a helper ends ("Done, back to you"), a stop for your OK ("I need your OK ..."), a reply
  ("I have a reply for you"), and a free agent starting to work ("Thinking", "Reading files"). `workLine(before,
  after, ...)` compares two `AgentView`s and returns one `ChatLine`.
- `packages/core/src/life/moves.ts` `moveWords` writes a line for every move: `went` ("X went to the café"),
  `ping-pong`, `clocked-in`, `clocked-out`. `invite` has no words.
- `apps/server/src/chat/office-chat.ts` listens to the bus: `agent_changed` goes through `workLine`, `life_lived`
  goes through `moveWords` and adds the spoken lines, notices become `life` lines. `echoes()` drops the same line
  from the same agent within 10 minutes. The book keeps 100 lines and forgets them at midnight.
- `apps/web/src/panels/ChatSection.tsx` draws a line as avatar, name, time, project name in small print and text.
  It has its own All / Work / Social filter. It has no thread, no link, and no knowledge of the panel's filter.
- `ChatLine` has `at, from, to, text, kind, project, cloud, fun, conversation, place`. It has no thread.
- `AgentView` has `sessionName`, `feature`, `threadId` (cloud threads only), `pullRequest`, `helperOf`, `extra`.

## Decisions

1. **Three work-line rules replace five.** The table keeps its shape (Open/Closed); two rules go, one changes and
   two are new:
   - removed: helper start, helper end, reply, free-to-working.
   - new: `step-started`, fires the first time a thread (session) is seen working. A wake after a pause does not
     fire, because the session already has a start.
   - new: `step-wrapped-up`, fires when the thread ends.
   - changed: `stop-for-you`, now uses the panel's own phrase function instead of its own words, so Chat and the
     panel can never say two things for one moment.
   *Why a shared phrase function:* the panel spec says the office only knows three phrases. If Chat and the panel
   each build the words, they drift. One function in `core/view` that both read keeps them the same.
2. **The step word comes from the role.** Spec writer → Spec, UX designer → Design, Builder and Quick fix → Build,
   Reviewer → Review, QA tester → QA, Release keeper → Ship, the same table the panel's step track already uses
   (`seat-threads-by-role`). Generalist and a thread with no role have no step word, so the line says "Started" and
   "Wrapped up" alone. That was the smallest honest choice: the office does not guess a step.
3. **The line carries its thread.** `ChatLine` gains an optional `thread` of `{ key, title, address? }`. `key` is
   the session's stable key (so one stop per thread works), `title` is the already allow-listed session title with
   the role tag removed, and `address` is `threadId` where the office has one. `isChatLine` validates it like the
   other fields (a string, length-limited), and the page shows it only as text.
   - The office has an address only for cloud threads today. A local thread's title shows as plain text with its
     dot (spec scenario "No address"). If the owner wants every title to be a link, that needs the reporter to send
     an address for local threads; it is not part of this change.
4. **One stop per thread until answered.** The office-chat service holds, per thread key, the line that is still
   open. A repeat stop on the same key adds nothing. When that thread leaves the blocked state, the line is marked
   answered and a `chat_answered` message tells windows to remove the orange bar. Windows that open later receive
   the line already marked. `echoes()` stays as a safety net for the other kinds.
5. **No arrival lines.** `moveWords` returns `undefined` for `went`; `ping-pong` and the clock lines stay. Extras'
   join and leave lines (spec `temporary-teammates`) are of the same quiet kind and are kept. Their scripted "voice"
   wording stays that spec's business; this change only says they are one quiet line each.
6. **Chat follows the panel's project filter.** The filter is page state in the Threads panel (name-the-ask-in-
   needs-you). Chat reads it from the same store and hides lines whose `project` is hidden. A line with no project
   (café talk, clock in) is always shown. This is a page-side filter: the server still stores and sends everything.
7. **Unread count on the folded phone header.** `useFollowNewest` already counts lines that arrive while you read.
   The folded header needs the same count kept in the store while Chat is closed and cleared when it opens.
8. **The strip.** Layout, not data: the section shows header, filters and the newest two messages. A conversation
   group heading is not a message. This only works if `groupChat` exposes message count separately from heading
   count.
9. **Tapping a row picks the teammate.** The row's tap handler calls the store's existing `select(agentId)` for
   the row's holder, in addition to unfolding. The pull request badge and Thread link stop propagation.
10. **Row order.** Portrait, name, role, model on the row and Agent | Role | Model in the trail. Both already
    exist in the prototype; the code is checked against it.

## What changes in code and tests

| Area | Change | Existing tests touched |
| --- | --- | --- |
| `core/chat/work-line.ts` | New rules, shared phrases, `thread` on `ChatLine`, `isChatLine` | `work-line.test.ts` (155 lines): helper, reply and free-to-working cases go; step, wrap-up, one-stop cases come |
| `core/life/moves.ts` | `went` gives no words | `moves.test.ts`: the words test for `went` changes |
| `core/view` | A shared "what is this stop" phrase function | the panel's tests (from PR 250) gain a Chat case |
| `server/chat/office-chat.ts` | Step-start and wrap-up from session start and end; open-stop book; `chat_answered` | `office-chat.test.ts` ("Over to you", "went to") |
| `server/bus/office-messages.ts`, `http/live*` | New `chat_answered` message and snapshot field | `chat.test.ts`, live tests |
| `web/panels/ChatSection.tsx` | Thread link, orange bar, bubble look, filter, two-message strip, folded count | `chat.test.tsx` ("Over to you", "went to the café") |
| `web/office-model/chat/conversations.ts` | Count messages apart from headings | `conversations.test.ts` ("reply for you") |
| `web/store/office-store.ts` | Chat reads the project filter; row tap selects; unread while folded | `office-store.test.ts` |
| `web/panels` row and trail | Order of portrait, name, role, model | panel tests |
| `apps/web/e2e` | `office.spec.ts`, `life.spec.ts`, `design.spec.ts` mention work lines and walk lines; `chat-scroll.spec.ts` and `left-column.spec.ts` need a new strip case | those files |
| `openspec/specs/office-chat` | Updated when this change is archived | n/a |

Specs touched: `office-chat` (this change's delta replaces the work-line, hand-off and "went to" statements),
`office-view` (two-message strip, row tap, row order), the "panel makes room" requirement in
`name-the-ask-in-needs-you` (its "at least two lines" becomes "two messages"), and the step lines in
`seat-threads-by-role` (the step names come from its role table).

## Risks and open points

- **Order of building.** The phrases, the filter and the step track come from PRs 243, 246 and 250. Build this
  after them, or the shared phrase function has nothing to share.
- **Ended threads.** A "wrapped up" line needs the office to know a thread ended. The reporter sends an end for a
  session, which seating already reads; a thread that just goes silent gets no wrap-up line until it ends.
- **A dropped line is a lost reader.** The panel, the For you list and the teammate's card must show replies and
  helpers; the prototype says they do. The design check on the build confirms it.
- **Counting a real day** (how much shorter Chat gets) needs the owner's computer: today's lines are in the
  office's database there. A count by wording before and after is a good first check once built.
