# Tasks

Spec first: nothing below starts before the owner approves this pull request. Anything the owner can see (the
wings, pods, tags, signs, camera, map, phone tap row) needs the **UX designer's 3D prototype and design check**
before and after it is built. This change draws nothing.

## 0. Remove the caps first (core, server, relay; ships alone, nothing new to see)

Do these before anything else. They need no drawing, and today's 8-desk wings already seat the extra hires.

- [ ] 0.1 Failing tests: the office and the relay accept any number of introductions and hires; `too-many-hired` and `too-many-waiting` no longer exist; the Hire card has no "of N" sentence; the relay's size and rate protection stays and a flood loses no held request
- [ ] 0.2 Failing tests: an extra is hired for every thread whose role has nobody free (names keep running: "Nova 2"); no thread is shown as waiting; two projects with three Builder threads each show six Builders
- [ ] 0.3 Failing tests: `max_extras` is optional and counts for each role; absent means no limit, zero means never hire, a thread past a set limit shows as working with no desk yet; `team/roster.yaml` loses its default line; update the temporary teammates and onboarding scenarios that say "four in total", "the limit is reached", "12" and "5", and write the release-note line about it
- [ ] 0.4 Failing tests: a late window sees the same count of people at work; the Control tower shows "N people at work" in calm grey (the line itself is drawn with the Control tower, not a new screen)

## 1. Seats and places (core, pure)

- [ ] 1.1 Failing tests: `layoutFor(people)` lists the home desks, hires blocks of 12 (rows of four) as many as there are hires, and pods of 4 desks for every role that can have extras (8 today, Generalist and Codex included) as many as there are extras; no standing desks; slot ids are `<area>:<index>`
- [ ] 1.2 Failing tests: a remembered old desk (8 to 11 and wing desks) maps to a hires desk without moving anyone else; the migration runs once, using a real seat-book fixture
- [ ] 1.3 Failing tests: a hire's desk never moves, including after a reload and after another hire is let go; the 13th hire gets the first desk of block 2 and nobody moves
- [ ] 1.4 Failing tests: the seat order in the spec, one table of rules; a needs-you thread in a full role room displaces the least-recent quiet person, who re-seats elsewhere, and nobody else moves
- [ ] 1.5 Failing tests: an extra takes a role hot desk, then a desk in one of its role's pods, adding a pod when all are full; nine Builder extras sit in three pods; the same notes give the same seats on two computers
- [ ] 1.6 Property test: for any list of people, adding one person never changes the position of any place that already existed (growth only adds)

## 2. Built and kept (core, pure)

- [ ] 2.1 Failing tests: a hires block is built at the first hire it is needed for, and a role's pod at its first extra needing one; neither is built before; built places stay after everyone leaves
- [ ] 2.2 Failing tests: nobody is ever without a seat, however many people are given (up to 200 in the test)

## 3. Labels (web model, pure)

- [ ] 3.1 Failing tests: the level for counts 4, 8, 9, 16, 17, 40, 41 and 200; a count held for under 2 seconds does not change the level
- [ ] 3.2 Failing tests: needs-you people and the picked teammate always get full tags, whatever the level
- [ ] 3.3 Failing tests: project and cloud text show only when they differ from the people around; a lone different tag shows it
- [ ] 3.4 Failing tests: ring crowd chips count each role in each place (home, one hires block, one pod), appear only for two or more, and are named for screen readers; the name is always in the page's text
- [ ] 3.5 Failing tests: at the crowd level only chips and the always-full tags are drawn, and zooming in to 40 or fewer brings the rings back

## 4. Scene (after the prototype is approved)

- [ ] 4.1 Update the 3D prototype with the UX designer, then the owner approves before 4.2: the growth path (where block 2 and every later block go, how a role's second and third pod sit, where a ninth role goes), eight pods (Generalist and Codex), where the park items go so they move once, the crowd level at 60 people, the map with a dot for every seat (and its bar form for big places), Fit all and the phone view with a large office built, the calm "N people at work" line, no standing desks, and a scripted 200-person stress scene
- [ ] 4.2 Failing test (layout snapshot): the home office rooms keep their positions with and without wings
- [ ] 4.3 Build the hires wing and pods on first need; instanced desks, stools and rings; floor signs for room names
- [ ] 4.4 Fit all and the key F (ignored while typing), the one-time glide, camera limits from the built size, reduced motion jump
- [ ] 4.5 The map, shown only when a wing or pod exists, using the layout, with a dot for every seat (filled when taken), a bar for very big places, and no colour of its own
- [ ] 4.8 A level of detail for characters far from the camera, and the crowd level drawing
- [ ] 4.6 The phone tap row (Home, Hires, Extras, Park; Hires and Extras only when built) and the Fit all chip
- [ ] 4.7 Draw the calm "people at work" line in the Control tower, as approved

## 5. Checks

- [ ] 5.1 A scripted office of 200 people (many blocks and pods): frame-time budget on the slowest computer and on a phone, written into the pull request
- [ ] 5.2 e2e: first hire opens the wing and the camera glides once; a busy day switches tag levels; a phone taps Hires
- [ ] 5.3 Design check screenshots of every state against the approved prototype, differences named in the pull request
- [ ] 5.4 `npm test`, `npm run typecheck`, `npm run spec:validate`, lint

## 6. Hand-off

- [ ] 6.1 Write the hand-off note for the Builder and the UX designer, including the mirrored-wings decision and the order below

## 7. Build order (for the Builder)

1. Section 0 alone, as the first pull request: no caps, an extra for every working thread, the people count. Nothing new to draw, safe to merge and release.
2. Sections 1 to 3 (seats, built and kept, labels) in small pull requests, all pure code.
3. The UX designer's updated prototype (4.1), approved by the owner.
4. Sections 4 and 5 (scene, camera, map, phone, checks).
5. Archive order: `new-agents-join-office` and `temporary-teammates` first, then this change.
