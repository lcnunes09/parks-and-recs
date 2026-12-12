## 1. Decide (pure logic, test first)

- [ ] 1.1 `planSync` table: on main clean / behind; other branch clean; dirty tree; main ahead; diverged; no local main
- [ ] 1.2 Messages for each outcome (plain language, names the branch left and the one command)

## 2. Git adapter (temporary repositories)

- [ ] 2.1 Leftover branch with no remote: switches to main and catches up; the branch and its commits remain
- [ ] 2.2 Unsaved change: folder byte-for-byte unchanged, copy used
- [ ] 2.3 Main ahead of origin: folder unchanged, copy used
- [ ] 2.4 Fetch fails: nothing changed, update stops
- [ ] 2.5 No destructive git argument is ever used (assert on every command run)
- [ ] 2.6 Clean copy: created, reused, never overwrites a changed copy

## 3. Launcher and wiring

- [ ] 3.1 `scripts/parks-update.mjs` (built-ins only), runs ci and `office:update` from the chosen folder
- [ ] 3.2 Shell function text in `helpersBlock` (exact text, quote safety) and setup replaces the old one in place
- [ ] 3.3 Restart tests: new version (no second restart), nothing new (one restart), port taken (clash message, not "running")
- [ ] 3.4 Relay and reporter run from the chosen clean `main`

## 4. Docs

- [ ] 4.1 `docs/install.md`: the one line to paste, what it does on a leftover branch, how to free the port

## 5. Check

- [ ] 5.1 (You) On the computer that was on a leftover branch: run the setup command once, then `parks-update`
