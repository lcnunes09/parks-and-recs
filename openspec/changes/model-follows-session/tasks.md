# Tasks

## 1. Report the latest model

- [x] 1.1 Failing tests in tally-log.test.ts: latest is the last answer's model; repeats do not move it; a
      helper's log is separate
- [x] 1.2 Add `latest` to `Tally` and `tallyLines`; make 1.1 pass
- [x] 1.3 Failing tests in read-usage.test.ts: notes keep `latest`, old notes without it still read
- [x] 1.4 `readUsage` returns models and latest; the reporter passes it into the note

## 2. Show it

- [x] 2.1 Failing schema tests: `usage.latest` accepted when a model id, dropped (rest kept) when not
- [x] 2.2 Failing state tests for the five scenarios in the spec
- [x] 2.3 Engine: the main log's latest model becomes the session's model; make 2.2 pass

## 3. Docs and check

- [x] 3.1 Note in docs that the badge follows the latest answer, and that cloud threads need the republished
      reporter bundle (`npm run office:publish-reporter`)
- [ ] 3.2 After a release, the owner checks an older thread's badge after it answers
