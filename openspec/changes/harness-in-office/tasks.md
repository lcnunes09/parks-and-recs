# Tasks

## 1. Facts from the hooks

- [x] 1.1 Check the current Claude Code hooks reference for `permission_mode` and its values; update `PERMISSION_MODES` and the design if they differ (verify: link and date noted in the code comment)
- [x] 1.2 Test then add optional `permissionMode` and `helper` to the event rules, dropping unknown values (verify: "Permission mode is kept", "Unknown permission mode is dropped")
- [x] 1.3 Test then make the reporter send `permission_mode` and, on hand-offs, the roster helper (verify: "Helper named on a hand-off"; existing allow-list tests still pass)

## 2. Harness facts in the office

- [x] 2.1 Test then build the harness from a roster entry and its definition's front matter, refusing paths outside `team/agents/` (verify: unit tests with and without tools and model)
- [x] 2.2 Test then add `lastHeardAt`, `permissionMode` and `helperOf` to display states (verify: core tests, including a hand-off that finishes)
- [x] 2.3 Test then send `harness` with the team list and the new display fields on `/live` (verify: server live-window test)

## 3. On the page

- [x] 3.1 Test then build the tables: run badges, tool kinds, sign-off words, lights (verify: unit tests)
- [x] 3.2 Test then add the run badge and tool icon to name tags (verify: "Scheduled agent", "Helper badge", "Editing")
- [x] 3.3 Test then add "How it runs" and permission chips to the agent card (verify: "Card for a helper", "Missing model", "Nothing heard yet", "Builder's permissions")
- [x] 3.4 Test then name the tool in the Needs you entry for a gate (verify: "Stopped at a gate")
- [ ] 3.5 Draw the desk traffic light, the padlock and the dotted helper line (verify: "Waiting turns amber", "Gate passed", "Hand-off" in a browser test)
- [ ] 3.6 Test then add the Control tower tab (verify: "Overview", "Quiet agent")
- [ ] 3.7 Test that no command text or file name reaches the page (verify: "No command text")

## 4. Design and docs

- [x] 4.1 Add a Control tower screenshot to the design check and update the prototype and `docs/design/README.md` (verify: design-shots in CI)
- [ ] 4.2 Explain the harness facts and where each comes from in `docs/install.md` (verify: docs reviewed in the pull request)

## Workflow follow-up

- Ideas kept for later are in `docs/ideas/harness-ideas.md` (Test Lab and Agent Workshop with the Cloud crew proposal).
