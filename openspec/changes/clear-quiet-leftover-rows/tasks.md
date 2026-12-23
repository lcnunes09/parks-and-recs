# Tasks

## 1. Own news only (test first)

- [x] 1.1 Failing tests: quiet work row, no PR, teammate heard 1 min ago, own news 5 h old is archived "No news for
      45 minutes"; 30 min stays; a local session with notes is unchanged
- [x] 1.2 Drop the teammate-news term in `candidatesOf`; tests pass
- [x] 1.3 Test: archived row returns on its own news or a new step

## 2. Real title on the work row (test first)

- [x] 2.1 Failing tests: title of current step's thread, role tag removed, next step replaces it, between steps keeps
      last, none known shows the readable label with no warning
- [x] 2.2 Carry the title on `Sighting`, `FeatureStep`, `FeatureView`; use it in `featureRow`; tests pass
- [x] 2.3 Check Archive, Chat and Show-me show the same text

## 3. Finish

- [ ] 3.1 UX designer drawing check: long titles on one line, desktop and phone, light and dark
- [ ] 3.2 Refactor, `npm run spec:validate`, unit tests, browser group for the Threads panel
