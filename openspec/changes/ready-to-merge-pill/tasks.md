# Tasks

## 1. Selector (core, test first)

- [ ] 1.1 Failing tests, then code: `readyToMergePullRequests` returns only open, non-draft records whose health is ready, newest reading first, and nothing for old or not connected readings
- [ ] 1.2 Failing tests: the selector gives the same answer as the row chip for every health case (draft, conflicts, failing, running, unreadable, unknown), so the two cannot disagree
- [ ] 1.3 Failing tests, then code: merged-for-one-refresh (kept once as merged, then dropped; closed or no-longer-ready dropped with no "Merged")

## 2. Pill and list (web, test first)

- [ ] 2.1 Already drawn as section 24 idea B of the Team Area Threads page; the Builder checks the built top bar against it and brings a design check (screenshots, light and dark, desktop and phone, 0, 1, 3 and 8 ready) to the pull request
- [ ] 2.2 Failing tests, then the pill: shown on every page when at least one is ready, hidden at 0, "N ready" on a phone, soft green with a tick and no orange
- [ ] 2.3 Failing tests, then the list: four entries then "+N more", thread title or "Pull request N", repository, "read N min ago", GitHub link built from a validated key, Escape and outside-press close and return focus, the honest-limits line
- [ ] 2.4 Failing tests: one silent pulse for a new arrival, none on the first reading or under reduced motion, no live-region announcement
- [ ] 2.5 Failing tests: fades out at 0; no pill and no tab count when GitHub cannot be read or the reading is old

## 3. Tab title

- [ ] 3.1 Failing tests, then code: "✓ N" part in the tab title, independent of the needs-you count, absent at 0 or when the reading is not fresh

## 4. Never counted

- [ ] 4.1 Failing tests: adding or removing ready pull requests changes none of Needs you, the lantern, the N key, the sound, Chat lines or the existing tab count

## 5. Check

- [ ] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
- [ ] 5.2 Her check in her own office once a real pull request is green, then merged
