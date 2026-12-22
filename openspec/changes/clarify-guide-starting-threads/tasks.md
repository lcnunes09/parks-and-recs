# Tasks

## 1. The shared rule

- [ ] 1.1 Failing test: line one of the rules is the exact text in the design, names all eight roles, and the list still holds 18 lines. Then edit `rules.ts`. Verify: "A cloud project reads only the block", "The role is unclear", "The thread starts from the owner's message", "The list stays at its cap"
- [ ] 1.2 Confirm the existing equality test covers the block, the Connections card text, the cloud guide and the guide's copy block, and update them to match. Verify: the existing equality test passes
- [ ] 1.3 Raise `GUIDE_VERSION` to 4 with the change-list entry from the design; update the guide's header, copy block first line and Changelog. Verify: "A project is behind"

- [ ] 1.4 Failing test: the model rule is the exact text in the design, and the block ends with a `Default model:` line after the differences line (`guideBlock` takes the model, default "none"). Then edit `lean-habits.ts` and `block.ts`; every copy of the block follows. Verify: "A new project starts a thread", "The line says none", "The list stays at its cap"

## 2. The guide section

- [ ] 2.1 Failing test on the guide page: "Starting a thread" holds a row for each of the eight roles, and a short note on why both the title tag and the lines are used and what a missing one means. Then write it. Verify: "Choosing a role", "Only one of the two is present"

- [ ] 2.2 Failing test: the guide has "Your project's name" and "Your default model" sections as in the spec. Then write them. Verify: "A project with no repository", "Different owners, different defaults"

## 3. Keep other places in step

- [ ] 3.1 Update the install guide, the cloud guide and the README wherever they quote the first rule or the guide version. Verify: existing equality and version tests pass

## Workflow follow-up

- Archive the change after the build merges. A Reviewer thread reviews the build before the owner sees it.
