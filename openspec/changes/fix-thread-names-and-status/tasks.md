# Tasks

## 1. Steps between steps (core + panel)
- [ ] 1.1 Failing test: a row waiting for a Builder with Spec seen shows Spec done and Build next
- [ ] 1.2 Fix `stepsOf` call in `featureRow`

## 2. Names
- [ ] 2.1 Failing tests for `rowTitle` order (name, feature, branch, untitled)
- [ ] 2.2 Schema + reporter send `branch` (strict shape, dropped otherwise); security test for odd values
- [ ] 2.3 Use `rowTitle` in all three row builders

## 3. Turn is yours
- [ ] 3.1 Failing tests: reply and decision card tool notes put the row in "Has an answer for you" / "Needs you" without a Stop note; a new prompt resets
- [ ] 3.2 Add to the hook mapping table

## 4. Project chat
- [ ] 4.1 Confirm the identifying field on a real chat note
- [ ] 4.2 Failing tests, then skip role question, quiet "Project chat" row, not counted as needing you

## 5. Check
- [ ] 5.1 Design-check screenshots (light, dark, phone); `npm test`, `npm run typecheck`, `npm run lint`, `npm run spec:validate`
