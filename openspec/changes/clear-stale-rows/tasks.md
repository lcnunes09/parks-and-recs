# Tasks

## 1. Learn before building

- [x] 1.1 Check what a thread closed in the Claude app, and one resolved on the owner's computer, actually send
      (hooks and notes). Record in `design.md` whether a reliable end note exists
- [x] 1.2 Reproduce on canned data: a PR missing from the newest 100 keeps its row open for ever; note the numbers

## 2. Quiet periods (test first)

- [x] 2.1 Failing tests for `archiveReasonOf`: answered row with no PR archives at 45 min, not at 44; quiet row
      likewise; ask / approval / prompt row archives only at 4 h; row with an open PR never archives by time alone;
      row with news after archive comes home
- [x] 2.2 Add `STALE_ANSWER_MS` and `needsOwner`; set it in `candidatesOf`; tests pass
- [x] 2.3 Failing test for the reason line "No news for 45 minutes" (and 4 hours for asks); update `archive-words.ts`
- [x] 2.4 Failing test: another thread of the same teammate talking does not reset a silent row, for line, step, idle
      and agent rows; fix any path that does

## 3. Old pull requests (test first)

- [x] 3.1 Failing tests for `get(repo, number)` on the GitHub source: five fields only, bad repo name refused, 404
      gives no record, 401 on the pull request itself does not mark GitHub disconnected
- [x] 3.2 Add `get`; tests pass
- [x] 3.3 Failing tests for the watch: a named PR missing from the list is looked up; merged fact kept; cap of 10
      per pass with the rest next pass; failed look-up leaves the row and gives no fact; open one re-read next pass
- [x] 3.4 Make the watch do the look-ups; tests pass
- [x] 3.5 Failing web-model test: a row whose PR is found merged moves to the Archive as "Pull request merged"; one
      whose PR cannot be read stays with no health chip and no "Waiting for a Reviewer"
- [x] 3.6 Make the web model follow; tests pass

## 4. End signal

- [x] 4.1 (none found, recorded in `design.md`) If 1.1 found a reliable end note: failing test, then treat it like `done`; otherwise record "none found"
      in `design.md` and stop

## 5. Check

- [x] 5.1 End-to-end: the three cases from the owner's screenshot on canned data (answered row, quiet row, old
      merged PR) all leave within one reading / 45 minutes
- [ ] 5.2 `npm test`, `npm run typecheck`, `npm run spec:validate` pass
