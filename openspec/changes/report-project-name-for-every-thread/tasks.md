# Tasks

## 1. Check the real shape first
- [ ] 1.1 Read one real first message of a thread of the owner's other project (names and values only, nothing else
      kept) and confirm where the labelled lines and the title sit; write the finding into the design

## 2. Rules and guide (guide version 5)
- [x] 2.1 Failing tests: the standing rules mention the `Project:` line and the title tag; the guide version is 5 and
      its changes list has the new entry; the guide, the cloud doc and the copy-this block equal the rules
- [x] 2.2 Update the rules, version, changes list and the docs; make the tests pass

## 3. Reporter reads the name
- [x] 3.1 Failing tests: the group of lines with `Project:` in any position; a lone `Project:` line ignored; a bad
      name dropped while role and feature still count; first valid group wins
- [x] 3.2 Failing tests: the `[name]` title tag is used only when no line is found; escaped quotes are fine
- [x] 3.3 Privacy test: a long message sends only the role, the feature and the project name
- [x] 3.4 Extend the reader and the allow-listed note; make the tests pass

## 4. Naming order
- [x] 4.1 Failing tests: stated name beats roster area for an `unknown` thread; a repository name is never replaced;
      the owner's own name wins; the first stated name per thread sticks
- [x] 4.2 Implement in the naming function and the engine

## 5. Warning and Connections
- [x] 5.1 Failing tests: the warning words for every combination of missing parts; not counted as Needs you; clears
      when a name appears; hidden when the owner named the project
- [x] 5.2 Failing tests: Connections lists by name the cloud projects that still need the rules; says the office
      cannot tell when it cannot; Copy stays on each row; no state mark; no change to the Needs you count
- [ ] 5.3 UX designer drawing check (screenshots, light and dark, phone) before the build PR, as for UI changes
- [x] 5.4 Implement the warning and the Connections wording

## 6. Check
- [x] 6.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 6.2 After merge: release keeper republishes the cloud reporter; owner runs `parks-update` and pastes the
      version 5 block into each cloud project
