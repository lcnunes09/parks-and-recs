# Tasks

Spec first: nothing below starts before the owner approves this pull request. Anything the owner can see (the
wings, pods, tags, signs, camera, map, phone tap row) needs the **UX designer's 3D prototype and design check**
before and after it is built. This change draws nothing.

## 0. Limits first (core, pure, ships alone, nothing new to see)

Do these two before anything else. They need no drawing, and today's 8-desk wings already seat the extra hires.

- [ ] 0.1 Failing tests: `OFFICE_LIMITS` is one table (`hired` 24, `waiting` 5, `extrasPerRole` 4, `hiresBlock` 12, `podDesks` 4, `standing` 6); `HIRE_LIMITS` reads from it; pod size is at least the extras limit and blocks hold the hire limit
- [ ] 0.2 Failing tests: the 13th to 24th hire are accepted by the office and the relay; the 25th is refused with "24 of 24 hired. Let one go first"; a new introduction at the limit is still held as waiting (the relay refuses it today, so this brings it in line with the onboarding spec)
- [ ] 0.3 Failing tests: the extras limit counts for each role (a fifth Builder waits while a Reviewer extra still sits; projects share a role's allowance); `max_extras` keeps its name and range and now means for each role
- [ ] 0.4 Update the temporary teammates and onboarding scenarios that say "four in total" and "12", and write the release-note line about `max_extras`

## 1. Seats and places (core, pure)

- [ ] 1.1 Failing tests: the layout table lists the home desks, 24 hires desks (two blocks of 12, rows of four), 4 desks for each role's pod (a pod for every role that can have extras: 8 today, Generalist and Codex included) and 6 standing desks; slot ids are `<area>:<index>`
- [ ] 1.2 Failing tests: a remembered old desk (8 to 11 and wing desks) maps to a hires desk without moving anyone else; the migration runs once, using a real seat-book fixture
- [ ] 1.3 Failing tests: a hire's desk never moves, including after a reload and after another hire is let go
- [ ] 1.4 Failing tests: the seat order in the spec, one table of rules; a needs-you thread in a full role room displaces the least-recent quiet person, who re-seats elsewhere, and nobody else moves
- [ ] 1.5 Failing tests: an extra takes a role hot desk, then its pod, then a standing desk, then waits; the same notes give the same seats on two computers
- [ ] 1.6 Failing tests: with the limit at 4 for each role, a fifth Builder extra waits while a Reviewer extra still sits and a Codex extra still gets a Codex pod; the pods already hold four desks each (pod size covers the limit). The limit itself is task 0.3
- [ ] 1.7 Failing tests: the 13th hire gets the first desk of block 2 and nobody moves; a let-go hire's desk is the first one reused; block 2's walls stay after its hires leave

## 2. Built, kept and capacity (core, pure)

- [ ] 2.1 Failing tests: the hires wing is built at the first hire and a role's pod at its first extra needing one; neither is built before; built places stay after everyone leaves
- [ ] 2.2 Failing tests: seat capacity under the current limits (70 with eight pod roles), the 90% line (from 63), the capacity changing with one number in `OFFICE_LIMITS`, and the line leaving when seats free up
- [ ] 2.3 Add the seat count to the state projection; failing test that a late window sees the same count

## 3. Labels (web model, pure)

- [ ] 3.1 Failing tests: the level for counts 4, 8, 9, 16, 17, 40, 41 and 60; a count held for under 2 seconds does not change the level
- [ ] 3.2 Failing tests: needs-you people and the picked teammate always get full tags, whatever the level
- [ ] 3.3 Failing tests: project and cloud text show only when they differ from the people around; a lone different tag shows it
- [ ] 3.4 Failing tests: ring crowd chips count each role in each place (home, one hires block, one pod, standing desks), appear only for two or more, and are named for screen readers; the name is always in the page's text
- [ ] 3.5 Failing tests: at the crowd level only chips and the always-full tags are drawn, and zooming in to 40 or fewer brings the rings back

## 4. Scene (after the prototype is approved)

- [ ] 4.1 Update the 3D prototype with the UX designer, then the owner approves before 4.2: both hires blocks and where block 2 sits, eight pods (Generalist and Codex), the park items' new place, the crowd level at 60 people, the map with a dot for every seat at 70, Fit all at full size, the phone view and tap row with everything built, "24 of 24 hired" on the Hire card and the "+N waiting" chip, and a scripted 70-person stress scene
- [ ] 4.2 Failing test (layout snapshot): the home office rooms keep their positions with and without wings
- [ ] 4.3 Build the hires wing and pods on first need; instanced desks, stools and rings; floor signs for room names
- [ ] 4.4 Fit all and the key F (ignored while typing), the one-time glide, camera limits from the built size, reduced motion jump
- [ ] 4.5 The map, shown only when a wing or pod exists, using the layout table, with a dot for every seat (filled when taken) and no colour of its own
- [ ] 4.8 A level of detail for characters far from the camera, and the crowd level drawing
- [ ] 4.6 The phone tap row (Home, Hires, Extras, Park; Hires and Extras only when built) and the Fit all chip
- [ ] 4.7 The calm Control tower line and the "+N waiting" chip when the office is full

## 5. Checks

- [ ] 5.1 A scripted full office (70 people, both hires blocks, every pod and every standing desk): frame-time budget on the slowest computer and on a phone, written into the pull request
- [ ] 5.2 e2e: first hire opens the wing and the camera glides once; a busy day switches tag levels; a phone taps Hires
- [ ] 5.3 Design check screenshots of every state against the approved prototype, differences named in the pull request
- [ ] 5.4 `npm test`, `npm run typecheck`, `npm run spec:validate`, lint

## 6. Hand-off

- [ ] 6.1 Write the hand-off note for the Builder and the UX designer, including the mirrored-wings decision and the order below

## 7. Build order (for the Builder)

1. Section 0 alone, as the first pull request: limits and the extras per role. Nothing new to see, safe to merge and release.
2. Sections 1 to 3 (seats, built and kept, labels) in small pull requests, all pure code.
3. The UX designer's updated prototype (4.1), approved by the owner.
4. Sections 4 and 5 (scene, camera, map, phone, checks).
5. Archive order: `new-agents-join-office` and `temporary-teammates` first, then this change.
