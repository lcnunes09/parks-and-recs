# Tasks

Spec first: nothing below starts before the owner approves this pull request. Anything the owner can see (the
wings, pods, tags, signs, camera, map, phone tap row) needs the **UX designer's 3D prototype and design check**
before and after it is built. This change draws nothing.

## 0. Remove the caps first (core, server, relay; ships alone, nothing new to see)

Do these before anything else. They need no drawing, and today's 8-desk wings already seat the extra hires.

- [x] 0.1 Failing tests: the office and the relay accept any number of introductions and hires; `too-many-hired` and `too-many-waiting` no longer exist; the Hire card has no "of N" sentence; the relay's size and rate protection stays and a flood loses no held request
- [x] 0.2 Failing tests: an extra is hired for every thread whose role has nobody free (names keep running: "Nova 2"); no thread is shown as waiting; two projects with three Builder threads each show six Builders
- [x] 0.3 Failing tests: `max_extras` is optional and counts for each role; absent means no limit, zero means never hire, a thread past a set limit shows as working with no desk yet; `team/roster.yaml` loses its default line; update the temporary teammates and onboarding scenarios that say "four in total", "the limit is reached", "12" and "5", and write the release-note line about it
- [ ] 0.4 Failing tests: a late window sees the same count of people at work; the Control tower shows "N people at work" in calm grey (the line itself is drawn with the Control tower, not a new screen)

## 1. Seats and places (core, pure)

- [ ] 1.1 Failing tests: `layoutFor(people)` lists the home desks, hires blocks of 12 (rows of four) as many as there are hires, and a street for every role that can have extras (8 today, Generalist and Codex included) in the order each was first needed, with pods of 4 desks as many as there are extras; no standing desks; place ids are `hires:<n>`, `street:<role>` and `pod:<role>:<n>` and seat ids are `<place id>:<index>`
- [ ] 1.2 Failing tests: a remembered old desk (8 to 11 and wing desks) maps to a hires desk without moving anyone else; the migration runs once, using a real seat-book fixture
- [x] 1.3 Failing tests: a hire's desk never moves, including after a reload and after another hire is let go; the 13th hire gets the first desk of block 2 and nobody moves
- [x] 1.4 Failing tests: the seat order in the spec, one table of rules; a needs-you thread in a full role room displaces the least-recent quiet person, who re-seats elsewhere, and nobody else moves
- [x] 1.5 Failing tests: an extra takes a role hot desk, then a desk in one of its role's pods, adding a pod when all are full; nine Builder extras sit in three pods; the same notes give the same seats on two computers
- [x] 1.6 Property test: for any list of people, adding one person never changes the position of any place that already existed (growth only adds), and the order of the streets never changes once built; a place owns its floor, north wall and east wall, so a new place only borrows walls that stand
- [x] 1.7 Failing tests: the built list is ordered; two computers with different orders converge on the earlier stamp; a street's order survives a reload

## 2. Built and kept (core, pure)

- [x] 2.1 Failing tests: a hires block is built at the first hire it is needed for, and a role's pod at its first extra needing one; neither is built before; built places stay after everyone leaves
- [x] 2.2 Failing tests: nobody is ever without a seat, however many people are given (up to 200 in the test)

## 3. Labels (web model, pure)

- [x] 3.1 Failing tests: the level for counts 4, 8, 9, 16, 17, 40, 41 and 200; a count held for under 2 seconds does not change the level
- [x] 3.2 Failing tests: needs-you people and the picked teammate always get full tags, whatever the level
- [x] 3.3 Failing tests: project and cloud text show only when they differ from the people around; a lone different tag shows it
- [x] 3.4 Failing tests: ring crowd chips count each role in each place (home, one hires block, one pod), appear only for two or more, and are named for screen readers; the name is always in the page's text
- [x] 3.5 Failing tests: at the crowd level only chips and the always-full tags are drawn, and zooming in to 40 or fewer brings the rings back

## 4. Scene (after the prototype is approved)

- [x] 4.1 The 3D prototype update (growth path, eight role streets and their pods, park items, the crowd level, the map with a dot for every seat and its bar form, Fit all, the phone view, the calm "N people at work" line, no standing desks, and a scripted 200-person scene) is drawn in section 31 of the Team Area Threads design and approved; 4.2 onward builds to it
- [ ] 4.2 Failing test (layout snapshot): the home office rooms keep their positions with and without wings
- [ ] 4.3 Build the hires wing and pods on first need; instanced desks, stools and rings; floor signs for room names
- [ ] 4.4 Fit all (frames the built places) and the key F (ignored while typing), the glide for the hall's first opening and for each new street only, camera limits from the built places with a closest zoom that lets one pod fill the screen, reduced motion jump
- [ ] 4.5 The map, shown only when a wing or pod exists, using the layout, with a dot for every seat (filled when taken), a filled bar when a dot would be under 3 pixels, and no colour of its own (see 4.11)
- [ ] 4.8 A level of detail for characters far from the camera, and the crowd level drawing
- [ ] 4.6 The phone tap row (Home, Hires, Extras, Park, Fit all; Hires and Extras only when built), the second row with a chip for each street when Extras is open, and the quarter turn on the long views
- [ ] 4.7 Draw the calm "people at work" line in the Control tower, as approved (teammates at a seat, not the owner)
- [ ] 4.9 The avenue, the garden walk and the low hedge in front of the hall's back wall; the door frame in each role's colour on its street; the park items only in the lakeside park (the east bench moves once) and the fixed tree scattering that gives way where something is built
- [ ] 4.10 Chips for a whole street and the whole hall when a pod is under about 100 pixels on screen (splitting again on zoom), pod floor signs giving way to chips at the ring and crowd levels, and hover or tap naming a figure at every level
- [ ] 4.11 The map's outline of the current view, the tab at a street's left that goes to the whole street, and the bar form
- [ ] 4.12 Fit all by built places, the glide only for the hall's first opening and for a new street, and the raised maximum zoom (140 in the prototype)

## 4a. Connect the layout to the live office (core, server, web; before the scene shows real people)

Found while building the scene: the layout, seat order and label levels are pure code, and the live office still
uses whole-number desks and the old 8-desk wings. These tasks connect them, in this order, each its own pull request.

- [x] 4a.1 Failing tests: `deskSpot(desk, layout)` gives the spot of any seat id (home desks exactly where the old numbers put them, hires and pod desks from the built places), and 200 people all get a distinct, drawable desk
- [ ] 4a.2 Failing tests (server): the seat book stores text desk ids, migrates the old whole-number book once (`migrateSeatBook`, real fixture), and stores the ordered built list with its stamps; two computers converge (`mergeBuilt`)
- [ ] 4a.3 Failing tests (server): the team is seated by `seatPeople` (hires and extras included), the built list grows from its demand (`growBuilt`) and is kept once built, and the projection carries each member's desk id and the built list (this finishes 1.1 and 1.2 and the count in 0.4)
- [ ] 4a.4 Failing tests (web store): rows carry the desk id and the scene reads the built list; the old wing count is no longer used for drawing
- [ ] 4a.5 Failing tests (core life): walking and pathfinding know the hall, the walk, the avenue and the streets, so people at far desks can walk to the café and back, and nobody walks through a wall; until then people at grown desks stay seated
- [ ] 4a.6 Failing tests (web scene): desks, stools and chairs of built places are instanced, and a person sits at their own desk id in the hall and the pods

## 5. Checks

- [ ] 5.1 A scripted office of 200 people (3 hires blocks, 8 streets, 41 pods): frame-time budget on the slowest computer and on a phone, and the draw-call count (623 at Fit all and 264 close up in the prototype), written into the pull request
- [ ] 5.2 e2e: first hire opens the wing and the camera glides once; a busy day switches tag levels; a phone taps Hires
- [ ] 5.3 Design check screenshots of every state against the approved prototype (the pictures in section 31), differences named in the pull request
- [ ] 5.4 `npm test`, `npm run typecheck`, `npm run spec:validate`, lint

## 6. Hand-off

- [ ] 6.1 Write the hand-off note for the Builder and the UX designer, including the mirrored-wings decision and the order below

## 7. Build order (for the Builder)

1. Section 0 alone, as the first pull request: no caps, an extra for every working thread, the people count. Nothing new to draw, safe to merge and release.
2. Sections 1 to 3 (seats, built and kept, labels) in small pull requests, all pure code.
3. The UX designer's updated prototype (4.1), approved by the owner.
4. Sections 4 and 5 (scene, camera, map, phone, checks).
5. Archive order: `new-agents-join-office` and `temporary-teammates` first, then this change.
