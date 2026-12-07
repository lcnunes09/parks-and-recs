# Tasks

## 1. Count work tokens per thread

- [x] 1.1 Failing tests in work-tally.test.ts: per-thread totals for today and this week, helpers counted for their
      thread, repeated notes counted once, latest title wins, "Untitled session" when there is none
- [x] 1.2 Add the per-session index and `threads(today, period)` to `WorkTally`; make 1.1 pass
- [x] 1.3 Failing test, then add shares (whole percent of the period total)

## 2. Show the list on the Tokens tab

- [x] 2.1 Failing view tests: six rows, "Show all", Today/This week switch, agent portrait, click opens the card
- [x] 2.2 Build the "Threads using the most" section to match the prototype (UX designer; bump the prototype)
- [x] 2.3 Design check screenshots on the PR

## 3. Plan meter wording and the Fable row

- [x] 3.1 Failing tests: "From your terminal, as of …", the cloud-only message, the Fable row "Not reported by
      Claude Code yet"
- [x] 3.2 Implement the wording and the optional Fable field in the status line reading
- [x] 3.3 Update docs/work-tokens.md: what the office can and cannot read, and why it never uses your login

## 4. Check with the owner

- [ ] 4.1 After a release, the owner compares the office's list with the app's panel and confirms it is close
      enough to be useful
