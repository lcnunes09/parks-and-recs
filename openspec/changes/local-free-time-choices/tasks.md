# Tasks

Starts after `local-fun-writer` is built and released.

## 1. Screening and parsing in core (test first)

- [x] 1.1 Failing tests: `parseWish` trims, keeps the first sentence, caps length, rejects empty; `screenWish` returns `ok`, `soften` or `refuse` for links, commands, paths, messages/files/web/purchase requests, abusive and unsuitable text, and ordinary activities
- [x] 1.2 Implement `parseWish` and `screenWish`; tests pass

## 2. Resolving a wish into a plan in core (test first)

- [x] 2.1 Failing tests (seeded random generator): each category maps to its nearest fitting spot with a free seat; a full spot falls to the next fitting one; nothing free falls to a floor point; unknown activity gets the generic pose and bubble; a teammate name picks that teammate only if free; `isNew` follows the diary
- [x] 2.2 Implement the keyword table, floor points, `categoryOf` and `resolveWish`; tests pass

## 3. Diary in core (test first)

- [x] 3.1 Failing tests: entries merge by normalised label, count and times update, at most 20 kept, refused wishes add nothing, clearing empties it, the prompt summary lists the last five and up to three favourites
- [x] 3.2 Implement the diary; tests pass

## 3b. Wants, requests and talk (test first)

- [x] 3b.1 Failing tests: a want is kept, capped at 3 open, closed when met or after 90 minutes quiet; free teammates' wants reach the next prompt (names and text only, max 3); outside wishes become requests; requests are limited (3 per agent per day, no duplicates); accept, decline and snooze change only the request's state and the agent's line; expiry after 7 days; no path from a request to any tool, file, network or session; chat lines limited (12 per hour, 3 per pair, 100 characters), filtered and dropped when unsuitable; paid writer never called
- [x] 3b.2 Implement wants, the request store and its three actions, and the chat lines; tests pass

## 4. Choosing in the page (test first)

- [x] 4.1 Failing tests: a valid plan is used; no reply uses dice; an urgent need overrides; work or a call to work clears the bubble and sends the agent to its desk; a late plan for a busy agent is dropped; the dice override chance and repeated labels are handled
- [x] 4.2 Implement the plan as an extra input to `choose.ts`; tests pass (`chooseSpot` takes a wished-for spot and `step` takes a map of wishes; the life host does not feed it yet, see the note below)

## 5. Server request (test first)

- [x] 5.1 Failing tests: one request at a time; per-agent pause; daily cap; refused when either switch is off or the model is not available; either switch turning off discards the queue and in-flight answers; prompt holds only persona, needs, mood, time and diary labels; the answer is never executed or opened; no paid call; no purse changes
- [x] 5.2 Implement `wish_wanted` / `wish_made` and the `free_choice` record; tests pass (the record is kept in the office's own `free-time.json`, not the hook event log, which only holds hook notes)

> Built so far: sections 1 to 5, plus the chat limits guard and the request, diary and clear-diary messages, and
> now the life side: a `wish` input in the life day (`day-run.ts`) that a free agent holds for its next break, plans
> of kind spot, floor and teammate in `step` (a floor or teammate wish walks over and does it standing, with the
> words in a bubble, at most two minutes), the question asked about 25 seconds before a break (`office-life.ts`),
> and a design check that shows the agent and its bubble. Still to do: the screens in section 6 (switch line, log,
> agent card, requests) and reporting the "chat paused for this hour" state to the window (`FreeTime.chatPaused()`
> has no caller until then). The Free-time log on the Local fun card is built (the office sends it in the snapshot and on every budget change). The Requests group, the count switch, the agent card rows (open wants and the diary, with its in-card clear), the "See request" links and the paused chat line are built too (section 6).

## 6. Page: switch, card line, bubble, diary, Free-time log (test first)

- [x] 6.1 Failing tests: switch greyed with Local fun off and turns off with it; card line and open wants; bubble shows plain text only; Free-time log rows; diary read and clear; Request entry in the Requests group of the Threads panel with Accept, Decline and Snooze; open requests leave the Needs you count, lantern, N key and tab count unchanged (and change them when "Count requests in Needs you" is on); chat lines marked local
- [x] 6.2 Build from the approved prototype (Section 33 as updated by the UX designer)
- [x] 6.3 Failing tests: the first-time panel wording, the "Needs Local fun on" and "Agents are back to their usual routine." lines, log chips (As written, Filed as request, Not shown) with last five and See more to fifty, the "N not shown today" line, empty log and empty diary, Clear diary confirm, snooze returns next day (the first time the office is open on that day), answered entries leave at day's end, the fixed request line, the "chat paused for this hour" line, nothing added to Needs you when not available
- [x] 6.4 Design check screenshots, desktop and phone, light and dark: off, first-time panel, ready, writing, not available, free time on with log, empty log, bubble pose, agent card with diary (open, confirm, empty, not in use), requests (open, answered, counted), chat paused

## 7. Owner check

- [ ] 7.1 On her computer: turn both on, watch a morning of free time, read the log, a diary and the chat, answer a request three ways, call an agent to work mid-activity, stop the service and see the dice take over
