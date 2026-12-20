# Tasks

## 1. Learn before building

- [ ] 1.1 Check against a real release row (the one that stayed at Ship after v0.17.0): which session id, project and
      role it carries, and that `release_history` holds its publish. Record what was found in `design.md`

## 2. Core (test first)

- [x] 2.1 Failing tests for `releaseFor`: exact thread and version; replaced request; two releases the same day; other
      repository; no thread with one candidate row; no thread with two rows (no tie); drafted, stopped and refused
      never tie
- [x] 2.2 Add `releaseFor`; tests pass
- [x] 2.3 Failing tests for the fold: a Ship row with a publish is done, not waiting, not ready for anything; a row
      without one is unchanged
- [x] 2.4 Add the `published` input and `FeatureStep.done`; tests pass
- [x] 2.5 Failing tests for `archiveReasonOf`: a replied row with a publish archives as "published"; news within
      15 minutes keeps it archived; news after 15 minutes or a newer request brings it home; a merged pull request
      still wins; work that is not waiting and has no publish is unchanged
- [x] 2.6 Add the reason, the grace constant and the `publishedAt` input; tests pass

## 3. Server

- [x] 3.1 Failing test: a publish from a card with an asker stores the asker's session id; one without stores none;
      the history never stores notes or the thread's line
- [x] 3.2 Add the nullable `thread` column (create-if-missing, old rows read as none) and write it on publish
- [x] 3.3 Failing test: the office view carries each project's publishes so the fold can use them, and survives a
      restart
- [x] 3.4 Pass the publishes from the history into the feature fold; tests pass

## 4. Web office model

- [x] 4.1 Failing tests for the words: "Published v0.17.0" in the Archive, "Release is waiting for you", "Release on
      hold", the stopped reason, "Saved as a draft", and no "Has an answer for you" on a finished row
- [x] 4.2 Add the words and the "Release published" Archive filter; quiet checks (no Needs you, lantern, sound or tab
      count change) pass
- [x] 4.3 Row links go to the published release and the thread; no Approve, Allow, Clear or Dismiss

## 5. Check

- [ ] 5.1 End-to-end: ask, open the card, press Release, row archived as Published; ask again, row comes home
- [ ] 5.2 `npm test`, `npm run typecheck`, `npm run spec:validate` pass
