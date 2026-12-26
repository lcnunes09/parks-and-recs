# Tasks

## 1. Verify before building

- [ ] 1.1 One real read of `GET /repos/<unlisted>/installation` and `GET /app/installations` with Rosa's App; record
      what each returns for a project with and without the App
- [ ] 1.2 Confirm the owner's `gh` login can create a ruleset on a test project; record the exact result

## 2. Say which piece is missing (test first)

- [ ] 2.1 Failing tests: `connectionPieces` for every combination (not listed, not installed, no rule, rule skippable,
      all ok); off the list the other two read as unknown
- [ ] 2.2 `missingStep`, the ask refusal and the relay status use it; refusal carries a code and the plain sentence;
      no key or token text reaches the status
- [ ] 2.3 Connections line for a refused project, same words

## 3. The connect card (test first)

- [ ] 3.1 Failing tests: one card per project; asking again reuses it; Not now holds it for a day
- [ ] 3.2 Add the card entry to the release board and the three-row view; design check with screenshots (UX designer)

## 4. Add to the list by itself (test first)

- [ ] 4.1 Failing tests: added after the install is seen and survives restart; nothing added without the install;
      list read at each check; settings file never rewritten
- [ ] 4.2 Install check for a named project (read only, allow-list updated if needed)

## 5. Create the rule by itself (test first)

- [ ] 5.1 Failing tests: fixed template with empty skip list; name validated; no shell; existing rule never edited;
      missing sign-in and missing rights read as plain messages; Rosa's token never used to write
- [ ] 5.2 Implement with the owner's sign-in; confirm by re-reading the rules

## 6. Re-check and tell the asker (test first)

- [ ] 6.1 Failing tests: all pieces done moves the waiting request on once (no double); expired stays expired;
      still-missing keeps naming only what is missing
- [ ] 6.2 Implement the re-check and the relay status "accepted"

## 7. Close

- [ ] 7.1 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; docs/release-setup.md shortened to the one
      remaining click
