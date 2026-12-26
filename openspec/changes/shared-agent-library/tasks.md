# Tasks

## 1. Definitions (core)
- [x] 1.1 Failing tests: `parseDefinition` reads front matter and the four rule parts; unsafe text refused with
      fixed words; the shipped six files and two new ones (Generalist, Quick fix) all parse; the eight roles equal
      the shared rules' role list
- [x] 1.2 Add `version:` and `short:` to the six files; a test shows they still load as helpers
- [x] 1.3 Failing tests then `resolveDefinition`: owner's latest, else shipped; source label; newer shipped offered
      and never applied; use-the-default makes a new version

## 2. Keeping versions (server)
- [x] 2.1 Failing tests: save needs the office key; version rises only on a real change; history keeps 20; restore
      makes a new version; notes and introductions cannot reach save; `propose` stores only a proposal
- [x] 2.2 Implement `AgentLibrary`, the table and the bus message
- [x] 2.3 Mark section 3 of `agent-details-page` tasks as replaced by 2.x here

## 3. The shared address (relay)
- [x] 3.1 Failing tests: computer key writes, read key reads, others refused; public routes serve shared agents
      only, plain text, index filtered by project; unknown id or slug gives a plain not-found; rotate id; caps
- [ ] 3.2 Implement routes and migration; relay self-count covers the new routes (routes done in 3.1; the office reads and sends versions since the sync PR; the relay self-count of address reads is still open)

## 4. Rules and guide (guide version 7)
- [x] 4.1 Failing tests: rules stay 18 lines; the two checks lines are one; the pointer rule exists; version and
      changes entry rise by one; guide, cloud doc and copy-this block equal the rules; the Connections copy adds the
      library line and the public guide does not
- [x] 4.2 Update rules, version, changes list, docs; make the tests pass

## 5. Reporting the version
- [x] 5.1 Failing tests (hooks): `Agent:` read from the top lines; unsafe or non-numeric version dropped alone;
      nothing else sent
- [x] 5.2 Failing tests (server/core): a thread naming a library agent shows it; a newer version is a quiet note,
      never in Needs you; the row says "reported"
- [x] 5.3 Implement

## 6. Office view
- [ ] 6.1 Design check against the approved drawing: screenshots, light and dark, desktop and phone, of Details with
      the library strip, the reading pop-up, New agent, the editor, a refusal, history with Compare and Restore,
      share and recommended, the thread row line, the Connections copy and the suggestion card
- [ ] 6.2 Real check on one cloud project: can a thread read the address? Record the result
- [ ] 6.3 Failing tests then the Details editor, history/restore, the New agent flow (no Hire press), the pop-up
- [x] 6.4 Retrospective hook: `AgentLibrary.suggest` stores a proposed version (words only; a different model or tools is refused, accept keeps the agent's own), `proposalView` gives before/after, `decline` is Not now. The Needs you card and Details list belong to the retrospective build and the editor task 6.3

## 7. Local helpers and close out
- [x] 7.1 `parks-update` regenerates local helper files from the library (`~/.parks-and-recs/agents`, version in each file); the office's links in `~/.claude/agents` move to them; test with a fake library
- [ ] 7.2 Delete the retired change `suggest-specific-agent-when-none-fits` (done in the spec PR)
- [ ] 7.3 Release, republish the reporter, `parks-update`; paste guide v7 once per cloud project
