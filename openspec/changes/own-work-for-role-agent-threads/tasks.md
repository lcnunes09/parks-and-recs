# Tasks

## 1. Tell a helper from a thread (test first)

- [x] 1.1 Confirm from recorded payloads that a helper's notes carry `agent_id` and a role-agent thread's do not
- [x] 1.2 Failing tests: role-agent thread note reads title/role/feature/project lines, role from label, default agent
- [x] 1.3 Failing test: helper notes (with `agent_id`) stay on the helper, carry no lines
- [x] 1.4 Require `agent_id` for the helper path; tests pass

## 2. Seating and names (test first)

- [x] 2.1 Failing test in the office model: four Reviewer-role threads at once get four different names
- [x] 2.2 Failing test: such a thread shows its title, or the role stand-in with the quiet "no title" line
- [x] 2.3 Tests pass with no core change; add one only if the test shows a gap

## 3. Finish

- [x] 3.1 Refactor, `npm run spec:validate`, unit tests, browser group for the Threads panel
- [ ] 3.2 After release: republish the cloud reporter (`npm run office:publish-reporter`) and `parks-update`
