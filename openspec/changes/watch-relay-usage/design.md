# Design: Keep watching the relay's usage

## Context

- The relay is one SQLite-backed Durable Object (`RelayMailbox`) on the free plan. Cloudflare's free limits per
  day (assumed from its current documentation; the one place to change them is below): 5,000,000 rows read,
  100,000 rows written, 100,000 requests. Counters reset at 00:00 UTC.
- The 2026-12-08 outage: trimming ran on every read and write and scanned the whole table (~3N rows each, ~15k
  at the 5,000-note cap), and every stored note woke every office, which asked again. `SqlShelf` now trims by
  sequence range, and `sql-shelf.test.ts` already asserts "no `SCAN notes`" through `EXPLAIN QUERY PLAN`.
- Clients today: `RelayCollector` (reads; `POLL_DELAY_MS`, `IDLE_DELAY_MS`, `LISTENING_DELAY_MS`,
  `ERROR_DELAY_MS`), `RelayListener` (the open line; back-off and ping), `RelayForwarder` (a computer's own notes
  in batches; `FLUSH_DELAY_MS`, `ERROR_DELAY_MS`) and cloud sessions' reporter (one POST per note). The open
  request-volume PR changes several of these; the budget below reads the constants, so it follows them.
- `GET /health` is public and returns `{ status: "ok" }`.

## Decisions

### 1. The cost guard: plan check plus growth check

`node:sqlite` cannot report Cloudflare's "rows read", so the test uses two proxies that together catch the
failure we had:

- **Plan check (exists, extend).** Wrap `Sql` so every statement of every route goes through
  `EXPLAIN QUERY PLAN`; fail on `SCAN notes` (a full scan). Today only two calls are checked; the new test
  drives **every route** (`POST /notes` cloud and computer, `GET /notes`, `GET /seed`, `PUT`/`GET /reporter`,
  `GET /health`, the new counters write).
- **Growth check (new).** The wrapper counts rows each statement returns (selects) or changes (`changes()` after
  writes). A table in the test file, `ROUTE_ROW_BUDGET`, maps each route to a maximum (e.g. `GET /notes`: page
  size + a few; `POST /notes`: batch size × small constant). For N in {20, 1,000, 5,000} the route runs and
  the counted rows must be ≤ budget **and** the N=5,000 count must not exceed the N=20 count by more than the
  page size. A route with no entry fails ("add a budget"): the routes list is read from the `handle` source's
  route table, which is exported from `relay.ts` for this.
- **Honest limit.** These are proxies. The real number comes from the live counters (decision 3), which count
  `cursor.rowsRead` / `rowsWritten` as Cloudflare's own SQL API reports them.

### 2. The request budget, in one place

New `packages/core/src/relay-budget.ts` exports the rates every client uses and the allowances:

```ts
export const RELAY_FREE_ALLOWANCE = { rowsRead: 5_000_000, rowsWritten: 100_000, requests: 100_000 } as const;
export const SAFE_SHARE = 0.25;      // worst-case budget may use a quarter of each allowance
export const CLIENT_RATES = { collector: {...}, listener: {...}, forwarder: {...}, cloudReporter: {...} };
export function worstCaseDay(setup: { computers: number; cloudNotesPerDay: number }): Usage;
```

Collector, listener and forwarder import their delays from here (no number is written twice). The test computes
`worstCaseDay({ computers: 3, cloudNotesPerDay: 5_000 })` using each route's row budget from decision 1 and fails
over `SAFE_SHARE`. The quarter leaves room for a bad day, a second reload loop, and Cloudflare counting things we
cannot (websocket messages, awake time). `docs/relay-usage.md` has its rates table generated from this module by
a small script, with a test that the checked-in table matches (so the docs cannot drift).

### 3. The relay counts itself

- A `usage` table keyed by UTC day (`day TEXT PRIMARY KEY, requests, rows_read, rows_written`). Counts are held
  in memory and written with one `INSERT ... ON CONFLICT DO UPDATE` at most once a minute (about 1,440 row writes
  a day, and 1 row read). Counts since the last save are lost if Cloudflare evicts the object, which is why every
  figure is "at least" (stated in the answer: `lowerBound: true`).
- Rows per request come from the cursors returned by `sql.exec`: `rowsRead` and `rowsWritten` (read after the
  cursor is consumed). `Sql` (the `sql-shelf.ts` interface) gains these optional fields; the Node test adapter
  sets them from the same row counting used in decision 1, so tests exercise the real code path.
- Rollover: when the UTC day changes, the day row is kept, rows older than 14 days are deleted by `day` (primary
  key range, not a scan). History is at most 14 rows.
- `GET /health` without a read key stays `{ status: "ok" }`. With the read key it adds
  `usage: { day, requests, rowsRead, rowsWritten, lowerBound: true, history: [...] }`. `/health` with a key
  counts itself like any request. It reads at most 15 rows.
- The relay computes the warning level itself so every reader sees the same one. Allowances come from an optional
  setting (`PLAN_ALLOWANCES`, free plan by default; the relay cannot discover the plan) and are included in the
  answer. `relayWarningLevel(usage, allowances, nowUtc)` is a pure function in core, shared with the office's
  tests; levels are `fine` | `heads_up` | `warning`.
- The answer is self-describing: `{ status, level, levelMeans, day, resetsAtUtc, minSecondsBetweenAsks: 600,
  usage: { requests: {count, allowance, unit}, rowsRead: {...}, rowsWritten: {...} }, history, lowerBound: true,
  cloudflareNote }`. A plain consumer (a future agent) needs only a GET with the read key. The office is one such
  consumer.

### 4. Office side

- `RelayHealthWatcher` in `apps/server/src/relay/`: one ask for `/health` with the read key every 10 minutes
  (±10% jitter so two computers do not line up), plus once at start. It uses the same fetch, key and refusal
  handling as the collector; a `RelayRefusedError` becomes "refused", not a state.
- The level rules live in `relayWarningLevel`: `share = max(rowsRead, rowsWritten, requests shares)`;
  **warning** if `share ≥ 0.8`; **heads_up** if `share ≥ 0.5`, or `elapsedHours ≥ 3 && share / (elapsedHours/24) ≥ 0.9`
  (pace); else **fine**. No clock inside. The office adds **unavailable** itself: the ask failed twice in a row,
  or any share ≥ 1.
- **Watch only.** The watcher's result feeds the window and the alert, and nothing else: no client reads it, so
  no delay, retry or send changes with the level. A test asserts the collector, listener and forwarder do not
  import the watcher.
- **Alert.** An `AskItem`-style entry in Needs you (the same list as other asks), keyed by `relay-health:<UTC day>`
  with the level inside, so a rising level updates it and a restart does not re-alert (the key and last level
  are kept in the office's small settings table). It clears on Fine or a new day.
- The window gets `{ state, shares, requests, rowsRead, rowsWritten, resetsAt }` through the existing bus/live
  window path, the same way `cloudCrew` flags do (`relay_health_changed`). Only numbers and a state cross; no key,
  no address. `resetsAt` is the next 00:00 UTC; the window prints it on the computer's local clock.
- Messages are product wording in one list (e.g. "Heads-up: the relay has used 52% of today's allowance"), so
  the UX designer can adjust them without touching logic.

### 5. A future checking agent is a plain reader

No agent and no scheduled job are built here. The answer in decision 3 is the whole interface: the agent the owner
creates later in a Claude chat only needs the relay's address and read key (set up through the separate "any agent
appears in the office" change) and one GET. The guide's last section documents the answer's shape and the rule
"ask no more often than `minSecondsBetweenAsks`".

### 6. The guide, `docs/relay-usage.md` (outline)

1. What the three states mean.
2. First: open the Cloudflare dashboard, Workers & Pages, Durable Objects, your relay's metrics; compare with
   the office's numbers (the office's may be lower).
3. Which computers are asking: each office's log shows its relay rhythm; stop an office you are not using.
4. What the office does by itself: nothing; it only alerts.
5. The counters start again at 00:00 UTC (the guide shows it in your time zone).
6. When a paid plan is the answer, and that this is your decision.
7. The rates table (generated).
8. The health answer's shape, for any reader.

## Risks / trade-offs

- The counts are a floor; a day can show "Fine" while Cloudflare's meter is higher. The 25% build-time
  worst-case margin and the half-allowance warning absorb that, and the answer says it.
- The watcher is itself a request. Once per 10 minutes per computer is about 144 requests, 144 × ~15 rows read; if
  it could contribute to a problem, it backs off like everything else.
- Pace warnings can be wrong early in a day; hence the three-hour wait before the pace rule applies.
- Saving counts once a minute adds ~1,440 row writes a day, about 1.5% of the write allowance.
- Rate constants may move under the open request-volume change; the budget test is the safety net that reads
  whatever lands.

## Open questions

- Where the allowances setting lives when the owner moves to a paid plan (proposed: a relay setting, free plan
  by default, so every reader agrees).
