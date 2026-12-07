## 1. Decide what changed (pure logic, test first)

- [ ] 1.1 `sync-cloud.ts` with fake ports: relay unchanged / changed / not signed in / failed / skipped (not on main)
- [ ] 1.2 Reporter unchanged / changed (prints line + "paste it") / first time / no relay settings
- [ ] 1.3 Restart only after an "up to date" update; nothing doubled after a new release
- [ ] 1.4 A failing step never throws out of the orchestrator, and nothing is written to the state on failure

## 2. Real adapters

- [ ] 2.1 Git: on clean main, relay fingerprint (against a temporary repository)
- [ ] 2.2 Wrangler: signed-in check and deploy (child process faked; output never printed)
- [ ] 2.3 `publish-reporter.mjs --json`, and the reporter adapter that runs it
- [ ] 2.4 State file in the office folder

## 3. Wire it in

- [ ] 3.1 `office:update` runs the release update, then the cloud steps, then the restart; keeps its exit code
- [ ] 3.2 `office:sync-cloud` runs just the cloud steps
- [ ] 3.3 A test that no output line contains a key

## 4. Docs

- [ ] 4.1 `docs/install.md` and `docs/cloud-crew.md`: one command instead of four; when a paste is needed

## 5. Check

- [ ] 5.1 (You) Run `parks-update` on both computers; paste the new line into your cloud environment only if told to
