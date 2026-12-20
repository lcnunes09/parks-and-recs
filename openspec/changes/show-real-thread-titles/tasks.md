# Tasks

## 1. Reporter
- [ ] 1.1 Failing tests: title order (platform title, wrapper line, log), later source never replaces an earlier one, 80-character one-line rule, no branch/prompt words used
- [ ] 1.2 Failing tests: log with a recorded name gives the title; newest name wins; large log reads only start and end
- [ ] 1.3 Failing tests: a thread with no title looks again on later notes until found; the role's once-only look is unchanged
- [ ] 1.4 Privacy test: only the title leaves, never the other log text
- [ ] 1.5 Make them pass

## 2. Office
- [ ] 2.1 Failing tests: no title gives "Title missing · <project> · <code>" with the warning, never a branch or one-word label, on rows, line rows, Chat and Archive
- [ ] 2.2 Failing test: Control tower counts untitled threads and names the fix
- [ ] 2.3 Make them pass; check the design screenshots against the approved prototype (needs a drawing first)

## 3. Docs and check
- [ ] 3.1 Update `docs/thread-seating.md` and `docs/cloud-project-setup.md` (title sources and order)
- [ ] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 3.3 After merge: republish the cloud reporter; owner runs `parks-update`
