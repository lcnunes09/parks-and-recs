# Tasks

## 1. Reporter
- [x] 1.1 Failing test: the real shape of a project thread's first message (wrapper text, then an indented note holding `Role:` and `Feature:`) gives the role and feature
- [x] 1.2 Failing tests: pair in either order, with indent, quote mark or dash; a lone `Role:` line is ignored; an unknown role or bad feature is ignored; first valid pair wins
- [x] 1.3 Failing tests: the `Thread title:` line gives the role when there are no labelled lines; labelled lines win over the title; escaped quotes are fine
- [x] 1.4 Privacy test: a long first message sends only the role and feature values, never any other text
- [x] 1.5 Make `firstLinesOf` pass (size cap, pair search, title source); keep Codex prompts unread

## 2. Docs and rules
- [x] 2.1 Update `docs/thread-seating.md` (lines anywhere in the first message, title as a working fallback, how starters write them)
- [x] 2.2 Update the Threads line in `CLAUDE.md` and the agent instructions under `team/agents/` that start threads

## 2b. Late read from the session log (follow-up fix)
- [x] 2b.1 Failing tests, then fix: a cloud thread whose first prompt reached an older reporter still gets its role from a later note, read once from its own session log, matched values only

## 3. Check
- [x] 3.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 3.2 After merge: release keeper republishes the cloud reporter (`npm run office:publish-reporter`); owner runs `parks-update` on each computer
