# Tasks

## 1. Rotation rules (core, pure)

- [ ] 1.1 Failing tests for every `agent-state` scenario in this change: three sequential unknown threads → Sam, Iris, Amara; wrap-around; busy teammate skipped; everyone busy → extra and cursor unchanged; known kind leaves the cursor alone; same result in any arrival order; a thread keeps its teammate
- [ ] 1.2 Add the cursor to `seatThreads` and walk `thread_order` from it; make the tests pass
- [ ] 1.3 Refactor: keep one place that picks "next free after a position", used by both rotation and the first-run case

## 2. Check

- [ ] 2.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 2.2 Update the existing "Unknown work starts with Sam" tests and the roster comment about `thread_order`
