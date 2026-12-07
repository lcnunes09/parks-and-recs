# Design: Cloud status in real time

## Context

What we found in the code on 2026-12-07 (main at 752ce00):

- **Cloud hooks are all `async: true`.** `outsideSettings` (project threads) and `projectSettings` (sessions that
  open in the repository) add every reporter hook with `async: true, timeout: 5`. Claude Code starts the hook and
  moves on without waiting. `Stop` becomes `reply_ready` (Replied) and `SessionEnd` becomes `session_finished`.
  When a cloud turn ends, the session may be paused or stopped at once; a background `sendToRelay` (2 s timeout)
  that has not finished is lost. The office's last note for that session is then `tool_started` (calling_tool)
  or `tool_finished` / `prompt_received` (thinking).
- **No end note for a resolved thread.** A project thread that is resolved or left alone is not "ended" in the
  Claude Code sense right away, so `SessionEnd` may never fire. Only `Stop` (end of each turn) is reliable, and
  only if it is delivered.
- **Quiet periods** (`QUIET_PERIODS_MS` in `work-states.ts`): thinking 5 min, handoff 5 min, calling_tool 30 min,
  done 60 s, replied 8 h. On top of that, `agentStatesFrom` drops a cloud session after `CLOUD_QUIET_MS` = 30 min.
  So a lost `Stop` after a tool call leaves Sam "working" for up to 30 minutes.
- **Same-second notes.** `localIsoWithOffset` stamps to the second. `applyEvent` ignores a note older than the
  session's latest, but a note from the *same* second is applied in arrival order. The relay orders notes by
  arrival (`seq`), and async hooks are separate processes that race. `tool_finished` landing after `reply_ready`
  in the same second turns Replied back into thinking for 5 minutes.
- **Polling** (`relay-collector.ts`): 5 s while there was news in the last 10 minutes, 15 s after that, 30 s
  after an error, at once when a page is full. Worst-case delay is about 15 s; typical 2.5 s.

### Cloudflare free plan (read 2026-12-07)

- Workers Free: 100,000 requests a day. Durable Objects Free: 100,000 requests a day and 13,000 GB-s of duration
  a day; over a limit, further calls fail. ([DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing),
  [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/))
- Polling at 5 s is up to 17,280 asks a day per office, each counted by the Worker and the Durable Object. Two
  computers asking all day is about 35,000, plus cloud notes. Polling at 1 s would blow the limit.
- A held request (long poll) keeps the Durable Object awake and billed for duration: one office listening all day
  is about 128 MB x 86,400 s = 11,059 GB-s, so two offices would pass 13,000. Long polling is out.
- A WebSocket costs one request to open. Messages the Durable Object sends are free; incoming messages count
  1/20 of a request; protocol pings are free. With the **Hibernation API** an idle connected socket is not billed
  for duration. This is the cheap way to be instant.

## Decisions

1. **Foreground end-of-turn notes in the cloud.** In `outsideSettings` and `projectSettings`, the `Stop` and
   `SessionEnd` entries drop `async: true` (keep `timeout: 5`). Claude Code then waits for the reporter, which
   already gives up after 2 s (`RELAY_TIMEOUT_MS`) and never fails the hook. Every other hook stays async, so
   tool calls are never slowed. The reporter set up by `connect` on your own computers is unchanged: there the
   office is next door (0.5 s timeout) and the computer does not vanish after a turn. Why not make everything
   foreground: a 2 s wait on every tool call in the cloud is a real cost; the end of a turn is the one note we
   can't afford to lose.
2. **Millisecond timestamps.** `localIsoWithOffset` adds `.SSS`. The note rules (`z.iso.datetime({ offset: true })`)
   already accept fractions, and old notes without them still parse.
3. **Tie-break for the same moment.** In `applyEvent`, when a note has the same time as the session's latest,
   an "ending" note (`reply_ready`, `session_finished`) is never replaced by a "middle" note (`tool_finished`,
   `tool_started`, `subagent_finished`). Everything else keeps arrival order. Deterministic, so replays and every
   computer (one-office) agree.
4. **Cloud quiet period for tool use: 10 minutes.** New `CLOUD_QUIET_PERIODS_MS` overrides `calling_tool` for
   sessions with `runsIn: "cloud"`; `withQuietPeriod` picks the table by `runsIn`. Thinking and handoff stay at
   5 minutes everywhere. Cost: a cloud test run longer than 10 minutes shows idle until it finishes; it comes
   back the moment its next note arrives.
5. **Part 2: an open line from office to relay.** The relay gains `GET /listen` (read key, WebSocket upgrade).
   The Durable Object accepts it with `state.acceptWebSocket` (hibernation) and, whenever `add` stores notes,
   sends each listener a tiny `{ "seq": N }` wake-up, never a note. The office's `RelayCollector` then asks
   `GET /notes?after=` as today, so keys, paging, the "refused" check and the cursor stay in one place.
   - The office opens the line (`new WebSocket` is built into Node 22, no dependency). The read key goes in the
     `Authorization` header, never in the URL. Your computer still accepts no connections.
   - While the line is up, the office asks only on a wake-up (gathering wake-ups for 250 ms) and once every
     5 minutes as a safety net. When it drops, the office goes back to today's 5 s / 15 s asking and reconnects
     with backoff (1 s, 2 s, 4 s ... up to 60 s).
   - Cost: one request per connection, one ask per burst of cloud notes, about 300 safety asks a day per office.
     Well below today's polling.
   - `setWebSocketAutoResponse` answers keep-alive pings, so pings never wake the object.

## Risks / trade-offs

- Decision 1 rests on a likely cause we couldn't watch directly (a thread can't read the relay). Task 4.1 checks
  it: after a cloud turn ends, Sam should show Replied within seconds. If it still doesn't, decision 4 still
  caps the wrong status at 10 minutes, and we look again.
- A foreground `Stop` adds up to 2 s at the end of a cloud turn when the relay is slow. You won't notice it in a
  thread; it never happens on your computers.
- A line that dies without telling anyone (a lost network) is noticed by the ping within 30 seconds, not at once;
  until then the office keeps trusting the line. A line that closes is noticed at once.
- Part 2 needs `npm run deploy` in apps/relay. Until then the office finds no `/listen` (404) and keeps asking
  the old way, so nothing breaks if the deploy waits.
- Cloudflare may close the line when the relay is redeployed; the reconnect and fallback cover that.
