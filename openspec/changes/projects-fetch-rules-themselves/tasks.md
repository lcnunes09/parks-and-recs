# Tasks

## 1. Prove the read path first (no code kept if it fails)

- [ ] 1.1 From a real cloud project in another environment (next-game), read the relay's current-note route with the
      access the reporter has, and the library route; record the result in this design. If it fails, stop and ask
      the owner (allow the host once, or fall back to the pasted block)

## 2. One source for the line and rules (test first)

- [ ] 2.1 Failing tests: the fixed line holds no address, key or long encoded string; it holds the six fixed rules and
      the run-the-command sentence; the guide, the Connections copy and the command render the same constants
- [ ] 2.2 Add the line constant and the guide version 9 entry; the 18-line test applies to the fetched list

## 3. Signed rules and the relay (test first)

- [ ] 3.1 Failing tests: document signing and size bounds; the publisher refuses secrets, control characters and
      note text; `PUT` needs the computer key, `GET` the read key; the self-count rises
- [ ] 3.2 Add the signed document, the publisher (start, version change, `parks-update`) and the relay routes

## 4. The rules command (test first)

- [ ] 4.1 Failing tests with a fake relay: good, forged, changed text, wrong key, older number, timeout, relay down,
      missing key, empty answer; each prints the right sentence and always exits 0; nothing sensitive is printed
- [ ] 4.2 Add the command; keep the highest number read; send only project and version through the existing report
      path; republish the reporter

## 5. Show it in the office (test first)

- [ ] 5.1 Failing tests: `rulesStatus` (current, behind by N, never read); Connections row words; row note only
      when behind; the repository request text holds no address or key and says never merge
- [ ] 5.2 Add the server store and the web model; UX drawing first (UX designer), then design check screenshots

## 6. Close

- [ ] 6.1 Docs: working guide, cloud project setup (the one line, the pull request request), windows notes
- [ ] 6.2 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; real read recorded from one cloud project
