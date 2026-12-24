# Tasks

## 1. Check the real shape first
- [ ] 1.1 (left for the owner; the Windows app cannot add WSL folders, so a copy-paste read-only command is in the PR) On the owner's computer, one read-only command prints, for each next-game session, the reported project,
      the stated project name and which of line or title bracket gave it (names only); write the finding into the design

## 1b. Rules (guide version 8)
- [x] 1b.1 Failing tests: the rules ask for the project's exact own name, never an abbreviation or tool name; the guide
      version is 8 with its changes entry; guide, cloud doc and copy-this block equal the rules
- [x] 1b.2 Update rules, version, changes list and docs; make the tests pass

## 2. Alias book
- [x] 2.1 Failing tests: `shownUnder` resolves one hop, ignores loops and chains, leaves unknown keys alone
- [x] 2.2 Failing tests: settings save, load, undo and tell every window; an alias to an unknown project is refused
- [x] 2.3 Implement; make the tests pass

## 3. Grouping and card
- [x] 3.1 Failing tests: two keys under one alias make one group, one card and one count; the filter finds both
- [ ] 3.2 UX designer drawing check (screenshots, light and dark, phone) of the "Show under" choice and Undo
- [x] 3.3 Implement; make the tests pass

## 4. Stand-in title
- [x] 4.1 Failing tests: role plus feature gives "Reviewer: review pr 401"; no feature gives the role alone; the quiet
      "Needs fixing" line stays; a real title always wins
- [x] 4.2 Implement; make the tests pass

## 5. Connections version words
- [x] 5.1 Failing tests: "version 7, current", "version 5, behind", and "cannot tell" when nothing was reported
- [x] 5.2 Implement; make the tests pass

## 6. Check
- [ ] 6.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 6.2 After merge: owner runs `parks-update` and pastes the version 8 block into the next-game project
