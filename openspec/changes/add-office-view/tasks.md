# Tasks

## 1. Data the window needs

- [ ] 1.1 Test then add an optional `title` to roster entries and `parseRoster`; fill titles in `team/roster.yaml` (verify: core tests)
- [ ] 1.2 Test then add `stateSince` to sessions and `since` to display states, including the quiet-period case and replay (verify: core tests)
- [ ] 1.3 Test then add the `team` list to the `/live` snapshot in roster order (verify: server live-window test)

## 2. Office model (no browser needed)

- [ ] 2.1 Scaffold `apps/web` (Vite, React, strict TS, Vitest + jsdom, lint) with an empty page (verify: typecheck, lint, test pass in CI)
- [ ] 2.2 Test then build status words, colours, summary counts and roster order from one table (verify: unit tests for each spec scenario under "Summary line" and "Roster panel")
- [ ] 2.3 Test then build the stable desk layout from the team list (verify: same input gives the same seats)
- [ ] 2.4 Test then build "since" wording in the computer's local time (verify: unit tests with an injected clock)

## 3. Key and live connection

- [ ] 3.1 Test then build KeyStore: read the fragment, store it, clear the address bar, forget on refusal (verify: unit tests for the four "Open the office privately" scenarios)
- [ ] 3.2 Test then build OfficeConnection with a fake socket: key first, snapshot, changes, refusal, reconnect with seeded back-off (verify: unit tests)
- [ ] 3.3 Test then add `npm run office:open`, printing the private link from the key file (verify: CLI test)

## 4. Panels

- [ ] 4.1 Test then build the store, SummaryLine, RosterPanel, AgentCard (Escape closes), OfflineBanner and KeyHelp (verify: Testing Library tests)
- [ ] 4.2 Test then build the "no 3D" fallback and reduced-motion flag (verify: tests with WebGL and media query stubbed)

## 5. The 3D room

- [ ] 5.1 Build Room, Desk and Character with a pose per status, name tags and tool labels (verify: screenshot in the PR)
- [ ] 5.2 Add CameraRig with limits and "Reset view", and click-to-open the agent card (verify: screenshot and the browser test)

## 6. Serving, packaging and browser test

- [ ] 6.1 Test then serve `apps/web/dist` from the server with the security headers; 404 outside `dist` (verify: server tests)
- [ ] 6.2 Add `apps/web/dist` to the release package in `release.yml` (verify: workflow dry run lists the files)
- [ ] 6.3 Add the Playwright smoke test and a CI job for it (verify: job green; closes CI/CD task 2.5)
- [ ] 6.4 Update `docs/install.md` and `docs/windows-wsl.md` with "Open the office" (verify: docs PR)

## 7. Real-device check

- [ ] 7.1 After a release, the owner opens the office from the Windows browser via WSL and sees live changes (verify: owner confirms)
