# Tasks

## 1. The reading budget (relay)

- [ ] 1.1 Failing tests: a table of routes and their row budgets; each route run at 100 and at 5,000 notes; fail when rows grow with the table, when any statement plans a whole-table scan, or when a route has no budget
- [ ] 1.2 Make them pass (the current routes already should); keep the table next to the routes so adding one forces a budget

## 2. The written request budget

- [ ] 2.1 Move every polling and back-off constant into one shared module and write `docs/relay-usage.md` from it
- [ ] 2.2 Failing test: worst case for three computers and a busy cloud day stays under a quarter of each allowance; fails when a rate is raised

## 3. The relay counts itself

- [ ] 3.1 Failing tests: counts roll at 00:00 UTC, history keeps 14 days, counting adds only a few rows, saved at most once a minute, floor wording present
- [ ] 3.2 Failing tests: the health answer with the read key has counts, warning level and history; without the key it only says "ok"; never any note or key
- [ ] 3.3 Implement; deploy needs the owner (`npx wrangler deploy`), noted in the PR

## 4. The office reads and reacts

- [ ] 4.1 Failing tests with a fake relay and clock: at most one ask per 10 minutes; level rules (half, pace after three hours, warning at 80%, unavailable); refused key is not a state; no relay means no asks
- [ ] 4.2 Failing tests: a level change alters no client's timing, sending or crew; Needs-you alert once per level per day, updated when worse, cleared when Fine or a new day, not repeated after a restart
- [ ] 4.3 Implement; send state to the window (state, counts, reset time only)

## 5. A health answer any reader can use

- [ ] 5.1 Failing test: a reader given only the health answer can state requests, rows, level, meaning of the level and when counts restart (every figure has name, unit, allowance and day)
- [ ] 5.2 Failing test: the answer states the least time between asks; the answer has no note, key or words
- [ ] 5.3 Document the answer's shape in the guide so the agent you create later can be a plain consumer (no agent or scheduled job is built here)

## 6. Show it

- [x] 6.1 UX designer: design the Cloud crew health line, the Control tower card and the Needs you item; the owner approves the design with this pull request's merge
- [ ] 6.2 Failing page tests, then the screens, matching the approved design
- [ ] 6.3 Design check: screenshots against the approved design by the UX designer

## 7. Check

- [ ] 7.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 7.2 Owner: deploy the relay, then `parks-update`; confirm the Control tower shows today's counts
