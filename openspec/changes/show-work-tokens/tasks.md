# Tasks

## 1. Notes carry token counts (core + hooks)

- [x] 1.1 Test then add the `usage` soft fact to the note schema (verify: "Token counts are kept", "Token counts that are not numbers are dropped")
- [x] 1.2 Test then add `tallyLog` with a log fixture: one answer over three lines counts once, sidechain and other sessions skipped (verify: "An answer written in several pieces is counted once")
- [x] 1.3 Test then add `readUsage`: path check, read from the cached offset, 16 MB cap, cache file mode 600 (verify: "No log", "A long session stays quick")
- [x] 1.4 Test then send `usage` on Stop, SubagentStop and SessionEnd, locally and to the relay (verify: "Only numbers leave the log", "A helper's tokens are its own")
  - Checked on a real 1,000-line session log: the totals match a separate count by answer id. The relay passes the
    counts through (it uses the same rules), but your deployed relay only does so after `npx wrangler deploy`.

## 2. The office counts (core + server)

- [x] 2.1 Test then add the pure `applyUsage` fold and `workView` (verify: "Counting a turn", "A session that crosses midnight", "This week", "Cloud work counts too")
- [x] 2.2 Test then add `WorkTokens` on the server: replay on start, follow the bus, `work` in the snapshot and live messages (verify: "The office restarts")

## 3. The page (UX designer, prototype v6.7)

- [ ] 3.1 Test then add the name-tag pill, the Team row number and "M" in `k()` (verify: "A busy agent", "A quiet agent", "Team row")
- [ ] 3.2 Test then add the card's Tokens section with model chips and the fun wallet line (verify: "Both on one card", "Reading one agent", "Nothing reported", "Unapproved model in the numbers")
- [ ] 3.3 Test then add the Work tokens section and Work column on the Tokens tab, and the Board's work column (verify: "The whole team at once", "Fun budget off", "Board row")
- [ ] 3.4 Design check: screenshots of the card, Team list and Tokens tab against prototype v6.7; list differences in the PR

## 4. Plan meter

- [ ] 4.1 Test then add the status line command (verify: "Nothing else leaves", "The office is closed")
- [ ] 4.2 Test then add `POST /plan`, the `plan_reading` table and the meters (verify: "A fresh reading", "No reading yet", "Only one limit reported", "The limit has reset")
- [ ] 4.3 Test then add the setup step, disconnect and the Control tower line (verify: "Saying yes", "You already have one")

## 5. Docs and owner check

- [ ] 5.1 Docs: what the numbers mean and where they come from, and how to add the office's line to your own status line
- [ ] 5.2 Owner check: after a release, work a few turns and see your tokens on the name tag, card and Tokens tab, and the plan meter after a terminal session

## Workflow follow-up

- Archive the change after 5.2.
