# Tasks

## 1. The shared rules carry the pointer

- [x] 1.1 Failing test: the list holds one pointer line in the design's exact words and one joined green-checks line, and 18 lines in total. Then edit `rules.ts`. Verify: "The pointer line", "Green checks stay covered"
- [x] 1.2 Widen the existing equality test so the block, the Connections card text, the cloud guide and the guide's copy block all hold the new lines. Verify: "Every copy matches"
- [x] 1.3 Raise `GUIDE_VERSION` to 3 and add a change-list entry naming the Technical standards section. Update the guide's header, copy block first line and Changelog to match. Verify: "A project is behind", "The version is shown everywhere"

## 2. The guide section

- [x] 2.1 Failing test on the guide page: a "Technical standards" section exists with the form, the nine types, one example with and one without a scope, the "!" marker and the rule for pull request titles. Then write the section. Verify: "Reading the commit format", "The same format for titles", "A breaking change"
- [x] 2.2 Failing test: the section lists branch names, tests first, small pull requests and checks before ready, each in one line with a link to the guide section that says it, and says the owner can add one later. Verify: "The other standards stay short"
- [x] 2.3 Failing test: the section and "Already have instructions?" say that differences from the standards are conflicts in the report, kept ones go under "Differences kept on purpose", the standards apply to new work only, and a project with no convention gets a recommendation and no change without sign-off. Verify: the four scenarios of "A project with its own conventions raises differences"

## 2b. The teammates' definitions

- [x] 2b.1 Failing test over `team/agents/`: spec-writer, builder, reviewer and release-keeper each hold the one-line pointer in the design's exact words, the reviewer's also holds the title check, and qa-tester and ux-designer do not. Then add the lines. Verify: "The teammates carry the convention"
- [x] 2b.2 Confirm the existing agent-file format and roster tests still pass, and that the link step (`team-links`) needs no change because it links the files as they are. Verify: the existing tests pass

## 3. Keep the other places in step

- [x] 3.1 Update the install guide (it says which helpers every local project can reach), the cloud guide and the README where they list the shared rules or the guide version. Verify: the existing equality and version tests pass

## Workflow follow-up

- Archive the change after the build merges, with the guide change that it adds to.
