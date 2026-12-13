## 1. Learn before building

- [x] 1.1 (With you, 15 minutes; done 2026-12-12, first real release v0.16.1) Create the GitHub App, install it on one test repository, add the branch rule; record the steps in `docs/release-setup.md`
- [ ] 1.2 Call GitHub for real on a throw-away repository: confirm the permissions a release needs (including whether Workflows is needed), that a draft with a new tag makes no tag, and which actions the app is refused with the rule on (push to main, merge, branch delete); record in `design.md`
- [ ] 1.3 Confirm a fine-grained token page's mapping; note it in `design.md`

## 2. Design (UX designer, design check before any screen code)

- [x] 2.1 Prototype (https://claude.ai/artifact/W5ru42w9CrcHK7FDbsdTzw, pictures in `docs/design/rosa-release/`): Release card, "stopped" card, release board at Rosa's desk, Control tower line, "not connected" state. This pull request draws no screens

## 3. The door and the checks (test first, against a fake GitHub)

- [x] 3.1 Failing tests: `publish` refuses without an approval record, on a moved main line, on an existing version, outside the allow-list
- [x] 3.2 `release-door` with `inspect` and `publish`; allow-list of calls
- [x] 3.3 Checks as separate functions (green main, blockers, new changes, new version, non-empty notes, secret scan, connected)
- [x] 3.4 Approval record written only by the card route and the owner's own thread request; tests for forged requests
- [x] 3.5 History table and its read route

## 4. Notes and flow

- [x] 4.1 Notes builder from merged pull requests (built and tested; the Haiku 5.5 polish step is a plug-in point, not yet wired to the work-token budget)
- [x] 4.2 Release request, Needs-you card, Release / Not now, edit before release (`POST /releases`, window presses, the Release card and its orange Needs you row)
- [ ] 4.3 Fallback: draft release and reason (done); offline queue (not yet)
- [x] 4.4 Rosa's definition and sign-off list updated; docs for connecting a project and a checker command

## 5. Office

- [ ] 5.1 (card, Needs you row, the release board panel and the Control tower table done; Rosa's cork board in the room and her walking states are still to do) Rosa's states (checking, waiting, publishing, done, stopped) and the Control tower project line
- [ ] 5.2 (card states: `e2e/release-card.spec.ts`; board panel and tower table: `e2e/release-board.spec.ts`; the cork board in the room still to do) Design check screenshots against the approved prototype
- [ ] 5.3 Final check: a release in two projects; every refusal scenario produces a refusal
