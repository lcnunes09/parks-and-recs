# Design

Technical notes. Product wording lives in the proposal and spec.

## Where today

Office life runs in the browser page (`packages/core/src/life`: `choose.ts` weighted spot choice, `moves.ts`,
`spots.ts`, `needs.ts`). It sends nothing to the server and uses no tokens. A model call can only come from the
server, so a wish is an asynchronous *suggestion* the page picks up, never something the page waits on. Existing
poses are `sit`, `stand` and `play` (`SpotPose`); spots are the table in `spots.ts` (cafe, sofa, games, park, lunch).

## Approach

1. **Wish request (server).** A free agent's page asks over the existing office socket (`wish_wanted` with agent id,
   needs, mood, time of day). The server queues it (one at a time), builds the prompt from the roster persona,
   needs, mood, time of day and the agent's diary summary (last five activities and up to three favourites), and
   asks the local writer for a JSON answer `{ "wish": "<one sentence>" }`. The prompt also lists what the office
   shows well (the spots and poses) as a *hint*, not a limit, and says that anything outside the office is
   not possible.
2. **The model only writes text.** `parseWish(answer)` (core, pure) trims, collapses whitespace, takes the first
   sentence, caps it at 80 characters and rejects empty output. The text is never executed, opened, parsed as a
   path or URL, or put into HTML (rendered as plain text only).
3. **The office resolves it (core, pure, no model).** `resolveWish(wish, state, rng)` returns a `Plan`:
   `{ kind: "spot" | "teammate" | "floor", spot?, pose, bubble, label, treatment, isNew }`.
   - `screenWish(wish)` runs first with the output filter from `local-fun-writer` (links, backticks, shell-like
     fragments, path-like strings, long hex/base64) plus a small deny table. Result is `ok`, `outside` or `refuse`:
     - `refuse`: abusive, sexual, violent, self-harm or real-person content. The dice decide, nothing is shown or
       stored beyond a counter.
     - `outside`: wishes that reach outside the office (message someone, read a file, open a page, run something,
       buy something, see a real place). They become a request for the owner (see below); the agent carries on with
       the dice for this break and the words are not shown in a bubble.
     - `ok`: continue.
   - `categoryOf(wish)` matches a keyword table (data, not code: row = category, words, spot, pose). Categories map
     to the existing spots: food/drink → cafe or lunch, rest/nap/read/relax → sofa, play/game → games,
     walk/outside/fresh air/stretch → park, chat/talk/ask a teammate → teammate. A name in the sentence that matches
     a free roster teammate selects that teammate; other names are ignored.
   - Place choice: the nearest (by walking distance) spot of that category with a free seat; if full, the next
     fitting spot; if none fits or is free, `floor`: a free standing position chosen from a table of floor points
     (new rows in `spots.ts`, pose `stand`), bubble = the sentence (≤60 chars, plain text) when treatment is `ok`.
   - Pose: the category's pose if the office has one, else `stand` (generic "doing something").
   - `isNew` is true when the normalised label has no diary entry for that agent.
4. **Page applies it.** The server replies `wish_made { agent, plan }`. The page treats a valid plan as one extra
   input to `choose.ts`: urgent needs still override (same urgency rule as today), otherwise the plan is used. No
   reply within the wait (default 2 s) means the dice decide with no visible delay. Work arriving, or the agent
   being called to work, cancels the activity at once: the bubble clears and the agent walks to its desk. A plan
   that arrives for an agent that is no longer free is dropped.
5. **Limits (constants in one config object, tested).** One request in flight; no more often than agents leave their
   desks today; per-agent pause of 3 minutes between wishes; daily cap per agent counted in local calls (shared with
   Local fun's cap); wish ≤ 80 chars; bubble ≤ 60 chars; an activity lasts the same break length as today (a
   `floor` activity at most 2 minutes). A small chance (default 15 %) that the dice override, so the office keeps
   surprising the owner. The same label chosen three times in a row adds "try something different" to the next prompt.
6. **Diary.** `DiaryEntry { label, category, treatment, count, firstAt, lastAt }`, at most 20 per agent, merged by the
   normalised label, oldest dropped. Stored per computer next to the Local fun settings. Only the cleaned label is
   stored, never the raw model answer or the prompt. The owner can read it on the agent's card and clear it; clearing
   is local and immediate. The diary text only goes back to the local model, never to the paid one.
7. **Record.** Each wish appends `free_choice` to the event log (agent, label as shown, category, treatment, place,
   time, `source: local`) for the card line and the Free-time log.
8. **Settings.** A second per-computer switch stored with the Local fun switch. The server refuses `wish_wanted` when
   either switch is off or the probe says not available. Turning either switch off discards the queue and any
   in-flight answer, clears bubbles from choices, and the agents' current walks finish under the dice.
9. **Chat variety.** Meetings between free agents use the same writer; nothing new beyond Local fun's limits.

## Wants, requests and talk

Answer shape becomes `{ "wish": "<sentence>", "want": "<optional sentence>", "outside": <optional boolean> }`; the
`outside` flag is only a hint, the office decides with `screenWish` anyway.

1. **Wants (core).** `Want { id, agent, text, createdAt, closedAt? }`, at most 3 open per agent, text ≤ 80 chars,
   screened like a wish. A want closes when the agent's later wish resolves to the same category, after 90 minutes
   without a mention, or when the owner clears the diary. Open wants of free agents go into the prompt of other
   free agents as "teammates' wants" (names from the roster and want text only, at most 3). A teammate may answer
   with a wish that names the teammate, which `resolveWish` already handles; no new channel between agents exists.
2. **Requests (server).** `screenWish` returns `outside` for wishes that reach beyond the office. The server stores
   `Request { id, agent, text, createdAt, state: open | accepted | declined | snoozed | expired, snoozedUntil? }`
   and broadcasts `request_changed`. Actions (`accept`, `decline`, `snooze`) come only from the office page on this
   computer and change state only; there is no code path from a request to any tool, file, network call or session.
   The agent is told by a fixed written line (not a model call). Limits: 3 per agent per day, none while the same
   normalised text is open, expiry 7 days, snooze 1 day and once only. Requests show in a Requests group at the top of the Threads panel, under Join requests, with a "Request" kind
   and the agent's words, and the existing "Show me" opens the agent's card.
3. **Chat (server + page).** Agent-to-agent lines use the existing free-chat writer path and `SaidLine` with
   `source: "local"`. Limits in the same config object: 12 lines per hour overall, 3 per pair, 100 characters, one
   line at a time, none while the chat is hidden or both agents are no longer free. Lines pass the same output filter
   and are dropped, not shown, when they fail.
4. **Cost.** All of this is local calls under the shared daily cap; no purse is touched. A new test asserts the paid
   writer is never called on any of these paths.

## Trade-offs in plain language

- A suggestion, not a command: the page keeps living on its own and the model can be late or odd without anything
  visible going wrong.
- The office, not the model, decides how to show a wish: the model cannot create places, objects or actions, a weak
  model cannot confuse the office, and every case is testable with a fake model and a seeded random generator.
- Keyword table instead of a second model call: free, instant and predictable; unknown words fall to the generic
  pose, which is the honest behaviour, and the table grows by adding rows.
- Requests as state only: accepting cannot cause anything to happen, so the worst case of a bad model answer is a
  silly line in the owner's list that she can decline.
- Sharing wants through the prompt, not a message bus: agents influence each other only by what the next prompt
  contains, which is easy to cap, log and test.
- Words in the bubble: gives the "own words" feel; filtered, short and plain text. Turning them off is one constant.

## SOLID notes

Core owns screening, resolving and the diary rules (pure, no I/O); the server owns the call (one reason to change);
the page owns movement and bubbles. The model sits behind the existing `Writer` seam, so it can be swapped or faked.
The keyword table follows Open/Closed: new activities are new rows, not new `if` branches.

## Security

- The model's text is untrusted. It passes the output filter, the deny table and the length caps, and is used only as
  a key into the keyword table and as plain-text bubble content. Nothing is interpreted as a command, path, URL or
  markup.
- The request holds the persona, needs, mood, time and diary labels only: no project names, file names, tasks or
  prompts, no secrets.
- The service address is validated as loopback; the container has no internet and no mounts (see `local-fun-writer`).
  The office exposes no tools to the model.
- The event is rate limited and accepted only from the office page on this computer.
- A refused wish stores only a counter, so the owner can see that it happens without keeping the content.

## Risks

- Odd or repetitive wishes from a small model: caps, the dice override, and the "try something different" line.
- Misreading a sentence (for example a "game" that is not a game): the cost is a wrong but harmless place; the log
  shows the words next to what the office did, so the owner can see and report it, and rows can be fixed.
- Bubble text that looks wrong: filter and length cap; the owner can switch the words off with one constant, the
  generic bubble remains.
