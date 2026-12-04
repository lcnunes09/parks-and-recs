# Tasks

## 1. Data the window needs

- [x] 1.1 Test then read the roster with a YAML parser and a schema: optional `title`, `role`, `look`, `desk` (max 3 known items); clear errors; fill looks and desks in `team/roster.yaml` (verify: core tests)
- [x] 1.2 Test then add `stateSince` to sessions and `since` to display states, including the quiet-period case and replay (verify: core tests)
- [x] 1.3 Test then keep the latest status line per session as `statusLine` on display states (verify: core tests)
- [x] 1.4 Test then add the `team` list to the `/live` snapshot in roster order (verify: server live-window test)

## 2. Office model (no browser needed)

- [x] 2.1 Scaffold `apps/web` (Vite, React, strict TS, Vitest + jsdom, lint) with an empty page (verify: typecheck, lint, test pass in CI)
- [x] 2.2 Test then build status words, colours, summary counts and most-urgent ordering from one table (verify: "Summary line and team list" scenarios)
- [x] 2.3 Test then build doing-now words from status line, tool phrases and status (verify: "Doing now in plain words" scenarios)
- [ ] 2.4 Test then assign and remember seats (core `assignSeats`, server `seats` table, `seat` in the team list) and turn slots into places with wings (verify: "The office grows with the team" scenarios, including removal and restart)
- [ ] 2.5 Test then build default looks from the agent id, stable across runs (verify: "No look set" scenario)
- [ ] 2.6 Test then build the projects view and Needs you list (verify: "Projects tab" and "Needs you" scenarios)
- [x] 2.7 Test then build "since" wording in the computer's local time (verify: unit tests with an injected clock)

## 3. Key and live connection

- [ ] 3.1 Test then build KeyStore: read the fragment, store it, clear the address bar, forget on refusal (verify: "Open the office privately" scenarios)
- [ ] 3.2 Test then build OfficeConnection with a fake socket: key first, snapshot, changes, refusal, reconnect with seeded back-off (verify: unit tests)
- [ ] 3.3 Test then add `npm run office:open`, printing the private link from the key file (verify: CLI test)

## 4. Panels

- [ ] 4.1 Test then build the store, SummaryLine, TeamList, NeedsYouTray, OfflineBanner and KeyHelp (verify: Testing Library tests)
- [ ] 4.2 Test then build Tabs, ProjectsTab, BoardTab and AgentCard (Escape closes) (verify: Testing Library tests)
- [ ] 4.3 Test then build the "no 3D" fallback and reduced-motion flag (verify: tests with WebGL and media query stubbed)

## 5. The 3D office

- [ ] 5.1 Build the lot (park, street) and building (areas, rugs, planters, café, game corner, green wall) with area labels (verify: screenshot in the PR)
- [ ] 5.2 Build Character (face, looks, accessories) and Desk with desk items from the lookup tables (verify: screenshot of every style and item)
- [ ] 5.3 Build poses per status, bubbles, name tags with project chips, and the CEO in the corner office (verify: screenshot per status)
- [ ] 5.4 Build wings for growth and widen the start view (verify: screenshot with 20 agents)
- [ ] 5.5 Add CameraRig (turn, zoom, reset) and click-to-open the agent card (verify: browser test)

## 6. Serving, packaging and browser test

- [ ] 6.1 Test then serve `apps/web/dist` from the server with the security headers; 404 outside `dist` (verify: server tests)
- [ ] 6.2 Add `apps/web/dist` to the release package in `release.yml` (verify: workflow dry run lists the files)
- [ ] 6.3 Add the Playwright smoke test and a CI job for it (verify: job green; closes CI/CD task 2.5)
- [ ] 6.4 Update `docs/install.md` and `docs/windows-wsl.md` with "Open the office" (verify: docs PR)

## 7. Real-device check

- [ ] 7.1 After a release, the owner opens the office from the Windows browser via WSL and sees live changes (verify: owner confirms)

## Workflow follow-up

- Next proposals, in the order the owner chose: office life (walking, pets, CEO walking, shifts), chat,
  answering from the office, tokens, hiring from the office and the scenery picker.
