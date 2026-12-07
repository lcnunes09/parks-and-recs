# Design: A fairer Agent of the Week

## Context

- `starOfWeek` in `packages/core/src/budget/star.ts` counts `reply_ready` notes per roster agent; `FunClock.#pickStar` in `apps/server/src/budget/fun-clock.ts` calls it each Monday and stores the result with `ledger.setStar(monday, star | null)`, so a restart does not pick again.
- The event log is the only record; `finishedTurns`, `dayCounts` (turns, tools, minutes since `prompt_received`) and `WorkTally` (tokens per day, agent and model, rebuilt by replaying notes) already derive everything from it.
- `ledger.setStar(monday, null)` already means "nobody", and `currentStar` already treats it as no star, so "no award" needs no new storage.

## Decisions

### 1. One pure ranking function, with the facts it used

Replace `starOfWeek` by `weekContest(input, week, roster) → { winner?: string, reason?: "one-sided" | "too-few", rows: ContestRow[] }`.

```ts
interface ContestRow { agentId: string; workMs: number; workingTurns: number; tokens?: number; daysWorked: number; score: number; share: {time:number; turns:number; tokens?:number}; last: number }
```

- `workMs`: for each `prompt_received` to the next `reply_ready` of the same agent, `min(gap, 30 min)`. Same pairing as `dayCounts`.
- `workingTurns`: finished turns that had at least one `tool_started` between the request and the reply.
- `tokens`: from the work tally for the week (new tally method `weekTotals(monday)`; today's `view` only knows the current week). `undefined` for everyone if no note had token counts.
- `share.x = row.x / sum(all rows.x)`; score = mean of the available shares; ties by earliest `last`.
- Rows exist only for regular roster agents (extras, shifts and Codex are not in the roster), so they are excluded by construction.

*Why:* one pure function is easy to test with seeded fixtures, the same facts feed the winner, the thank-you and the contest table (no second place that can disagree), and replaying notes gives the same result on every computer.

### 2. The "no contest" gate

- `one-sided`: any row's share of every measure available is above 0.75 (design reading of "did more than three quarters of the work": its **average** share, i.e. its score, is above 0.75).
- `too-few`: fewer than two rows with `workingTurns >= 5`.
- Either → `setStar(monday, null)`, no thank-you, no model call; the server says one line from the code (not the model): "No Agent of the Week: one teammate did nearly all the work" / "…: fewer than two teammates worked a full week".

*Why:* any measure is skewed if one name collects everything. Showing no star is more honest than giving one that means nothing, and costs nothing.

### 3. Trade-offs the owner should know

| Measure | Good at | Weakness | Guard |
| --- | --- | --- | --- |
| Working time | Rewards real effort | A long, slow turn looks like work | 30-minute cap per turn |
| Working turns | Ignores chat-only replies | Cannot tell a big tool turn from a small one | Averaged with the others |
| Work tokens | Real amount of work through the model | Favours bigger or pricier models and long contexts | One of three; dropped when unknown |

None of them can see quality or merged work. We say so rather than pretend.

### 4. Thresholds are constants, not settings

`TURN_CAP_MS = 30 min`, `SHARE_LIMIT = 0.75`, `MIN_TURNS = 5` in one file, with tests. Changing them is a one-line change that the owner can ask for.

### 5. Sam-first seating (not changed here)

`one-teammate-per-thread` seats unknown-kind threads on the first free teammate in a fixed order, Sam first. For one person's mostly sequential threads this still leaves Sam with the largest share. Suggested fix, for the owner's call and in that change: rotate by least recently used among free teammates, ties by the fixed order. The "no contest" gate covers the gap until then.

### 6. The thank-you

`speechPrompt` already takes `{ agent, turns }`; extend with `{ hours, workingTurns, days }` taken from the winner's row. The prompt allow-list stays counts only (no text, no names of files). A test asserts the prompt contains nothing about pull requests or quality.

### 7. Showing the contest

The server adds the last contest's rows and reason to the state the page already receives (one small object, counts only). The Tokens tab renders it under the star line. Same data on every computer because it is built from the same notes.

## Risks

- A week whose notes predate token counts: tokens `undefined`, handled.
- A restart on Monday after the pick: already stored, not picked twice.
- Time zone or daylight-saving change: week bounds still come from `lastWeek`, unchanged.
