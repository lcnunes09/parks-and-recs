# Tasks

- [x] 1.1 Test then build: `installStatus` (installed, ready, building, missing; one file only; half-sent file; exactly 20 minutes)
- [x] 1.2 Test then build: the release door reads `/releases/tags/{tag}` (GET only, strict tag, no write verb)
- [x] 1.3 Test then build: the watcher (30 s, then 2 min, stops at 30 min, restart, newer release takes over, offline keeps last status, refusal stops)
- [x] 1.4 Test then build: `install` field on the done card and the Releases table row; a test that it never creates an ask, lantern, sound or tab count
- [x] 1.5 Test then build: the Check again press (window message only; one at a time, `busy`, result line, offered from minute 20 and after a refusal)
- [x] 2.1 UX designer draws the status on the done card and in the Releases table (all statuses, offline "as of", Check again idle and working; section 16 of the Team Area Threads page), light and dark, desktop and phone, before any screen code
- [x] 3.1 Test then build: `parks-update` says "still being built" or "did not finish" with steps; installs when ready; offline unchanged
- [ ] 4.1 Screens from the approved drawing, with a design check
- [ ] 4.2 Update the done-card picture in `docs/design/rosa-release`, then docs: release setup page and the update page
- [ ] 4.3 Check by hand with a real release: building, then ready, then run `parks-update`
