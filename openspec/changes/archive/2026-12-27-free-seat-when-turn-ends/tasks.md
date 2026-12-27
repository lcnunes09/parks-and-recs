# Tasks

## 1. Learn before building

- [x] 1.1 Check against real cloud notes (a thread that reported back and one that was resolved): which notes
      arrive, in what order, and whether `reply_ready` and the session end carry reliable times. Record what was
      found in `design.md`

## 2. Core (test first)

- [x] 2.1 Failing tests for `seatEnd`: plain report ends after 2 min; session finished at once; resolved and merged
      at once; question, blocked, thinking, tool and open helper keep the seat; no ending falls back to 30 min;
      local threads unchanged
- [x] 2.2 Add the grace constant and the new `seatEnd` rules; tests pass
- [x] 2.3 Failing tests for the line: several seats freed in one tick fill in line order; one seat, three waiting;
      freed extra goes to another role; `max_extras` never exceeded; extra stays on for the same role
- [x] 2.4 Make the seating pass fill the line in one pass; tests pass
- [x] 2.5 Failing tests for returning threads: same teammate when free; back of the line otherwise, waiting counted
      from the new news; ends and continues within 2 minutes loses nothing
- [x] 2.6 Failing tests for late notes: a late end frees from its time but moves nobody who sits; an old "reported
      back" note after newer news changes nothing
- [x] 2.7 Add the clamp and the "latest note only" rule; tests pass

- [x] 2.8 Failing tests for the QA replay: five own-computer threads on permission prompts, archived as quiet, then
      a sixth Builder thread starts and is seated with no line row; a prompt at 3 h keeps its seat and at 4 h frees
      it; cloud blocked still lets go at 30 min; a late answer sits down again
- [x] 2.9 Replace the infinite end with the 4-hour period (derived from the Archive's), pass `archivedAt` into the
      seating; tests pass

## 3. Work layer and web

- [x] 3.1 Failing test: a resolved thread and a merged pull request give the seating an end time; absent facts give
      none (fail closed)
- [x] 3.2 Pass the end facts into the seating; tests pass
- [x] 3.3 Failing tests for the web model: rows leave the line, "N waiting" badge clears, the line closes up, a
      finished row keeps its words and shows no desk, Archive rules unchanged
- [x] 3.4 Make the web model follow; tests pass

## 4. Check

- [x] 4.1 End-to-end: five builder threads, four finish, a sixth thread starts: it is seated with no line row
- [x] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate` pass
