# Tasks

## 1. Rules and version (test first)

- [x] 1.1 Red: tests that the three new rules are in the shared list and that the cloud guide still matches it
- [x] 1.2 Green: add the release, command help and guide-version rules to the list
- [x] 1.3 Red: tests for `GUIDE_VERSION`, `GUIDE_CHANGES` (rise by one, newest equals version) and the block's text
- [x] 1.4 Green: add the pure guide-version module and the block renderer (rules plus version line)

## 2. The guide

- [x] 2.1 Red: guide checks (required headings, no personal or secret-shaped text, block equals rendering, version lines agree, roles and reporter commands exist)
- [x] 2.2 Green: write the guide in the order given in the design, in plain language, for any project
- [x] 2.3 Write the skill template (procedure and link only, no rules) and a check that it holds no rule text
- [x] 2.4 Cloud guide: replace its own rules block with a link to the copy-this block; keep a test that one copy exists
- [x] 2.5 Install guide and release setup page: one link each to the guide, no duplicated text

## 3. README

- [x] 3.1 Rewrite the top of the README for a public reader (what it is, who for, needs, set up, use with your projects)
- [x] 3.2 Check: the link to the guide is within the first screen

## 4. Rollout

- [ ] 4.1 Reviewer on the build pull request; QA tester on main before release
- [ ] 4.2 (Owner) After the release, update each computer and try the one-sentence handoff on one existing project and one new project; check that differences are reported and not overwritten
- [ ] 4.3 (Owner) Decide whether the office should show projects that are behind (decision 3)
