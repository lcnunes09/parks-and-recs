# Tasks

## 1. Prove the read path first (no code kept if it fails)

- [ ] 1.0 In a throwaway cloud environment, put a marker sentence in the cloud computer's own `~/.claude/CLAUDE.md`
      and ask a new thread in a repository-less project to repeat it; record whether it was loaded (decides step 3.5)
- [x] 1.1 From a real cloud project in another environment (next-game), read the relay's current-note route with the
      access the reporter has, and the library route; record the result in this design. If it fails, stop and ask
      the owner (allow the host once, or fall back to the pasted block)

## 2. One source for the line and rules (test first)

- [x] 2.1 Failing tests: the fixed line holds no address, key or long encoded string; it holds the six fixed rules and
      the run-the-command sentence; the guide, the Connections copy and the command render the same constants
- [ ] 2.2 Add the line constant and the guide version 9 entry; the 18-line test applies to the fetched list

## 3. Signed rules and the relay (test first)

- [ ] 3.1 Failing tests: document signing and size bounds; the publisher refuses secrets, control characters and
      note text; `PUT` needs the computer key, `GET` the read key; the self-count rises
- [x] 3.2 Add the signed document, the publisher function and the relay routes (done: PR 503 and this one). Wired: office start, library address change, `parks-update` (publish-rules-cli). Not built: the relay self-count of rules reads

- [x] 3.5 Failing tests: install places the line once between markers, twice is a no-op, other text untouched,
      unwritable file is non-fatal; then add `placeLine()` to the cloud install

## 4. The rules command (test first)

- [x] 4.1 Failing tests with a fake relay: good, forged, changed text, wrong key, older number, timeout, relay down,
      missing key, empty answer; each prints the right sentence and always exits 0; nothing sensitive is printed
- [x] 4.3 Failing tests then code: the command adds the one-instruction pull request text only when the repository
      file lacks the marker; never says merge
- [x] 4.2 Add the command; keep the highest number read; the notes carry only the whole-number version through the existing report
      path (done; republish the reporter after release)

## 5. Show it in the office (test first)

- [ ] 5.1 (`rulesStatus` is done and tested in core; the session keeps `rulesVersion`) Failing tests: Connections row words; row note only
      when behind; the Copy text for the one remaining step holds no address or key
- [ ] 5.2 Add the server store and the web model; UX drawing first (UX designer), then design check screenshots

## 6. Close

- [x] 6.1 Docs: working guide, cloud project setup (the one line, the pull request request), windows notes
- [ ] 6.3 Release notes say: publish the reporter and run a new cloud setup before relying on rules longer than 600
      characters (older reporters refuse them and use the fixed rules)
- [ ] 6.2 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; real read recorded from one cloud project

## 7. Session start keeps the line current

- [x] 7.1 Failing tests then code: the session-start refresh places the permanent line, or brings the text between its markers up to date, on every start and whatever happened to the reporter; files with half markers are never touched; a failure never holds a session up
