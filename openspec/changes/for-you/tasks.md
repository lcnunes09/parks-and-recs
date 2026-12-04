# Tasks

## 1. Facts from the hooks

- [ ] 1.1 Re-check the hooks reference and Claude Code's environment variables for `model`, `session_title`, `CLAUDE_CODE_REMOTE`, `CLAUDE_CODE_BRIDGE_SESSION_ID` and `CLAUDE_CODE_ENTRYPOINT`; update the design if they differ (verify: link and date in code comments)
- [ ] 1.2 Test then add `reply_ready`, mapped from `Stop` (verify: "Turn ends, session goes on")
- [ ] 1.3 Test then add the soft facts `model`, `runsIn`, `sessionName` and `topic` to the event rules (verify: "Model and place are kept", "A topic that looks like a secret is dropped")
- [ ] 1.4 Test then send them from the reporter; topic only with `OFFICE_SHARE_TOPIC=1` (verify: "Off by default", "Switched on")

## 2. State

- [ ] 2.1 Test then add the `replied` state and its moves (verify: "A reply is not the end", "You answer it")
- [ ] 2.2 Test then keep the latest model, place, name and topic per session in the display state and the live feed (verify: core and server tests)

## 3. On the page

- [ ] 3.1 Test then add `MODEL_WORDS`, `RUNS_IN_WORDS` and the `replied` status row (verify: unit tests)
- [ ] 3.2 Test then build the For you section and the "Got it" store (verify: "A reply waits for you", "Got it")
- [ ] 3.3 Test then add Model, Runs in, Session and Topic to the card, team list and Board (verify: "Which model", "Two sessions told apart", "Remote Control")
- [ ] 3.4 Browser test: a reply shows under For you and leaves on the next prompt (verify: e2e in CI)

## 4. Design and docs

- [ ] 4.1 Add For you to the prototype and the design check (verify: design-shots in CI)
- [ ] 4.2 Explain For you, the model, where work comes from and the topic setting in `docs/install.md` (verify: docs reviewed in the pull request)
