# Tasks

Spec first: nothing below starts before the owner approves this pull request. Anything the owner can see (the
wings, pods, tags, signs, camera, map, phone tap row) needs the **UX designer's 3D prototype and design check**
before and after it is built. This change draws nothing.

## 1. Seats and places (core, pure)

- [ ] 1.1 Failing tests: the layout table lists the home desks, 12 hires desks (rows of four), 4 desks for each role's pod and 6 standing desks; slot ids are `<area>:<index>`
- [ ] 1.2 Failing tests: a remembered old desk (8 to 11 and wing desks) maps to a hires desk without moving anyone else; the migration runs once, using a real seat-book fixture
- [ ] 1.3 Failing tests: a hire's desk never moves, including after a reload and after another hire is let go
- [ ] 1.4 Failing tests: the seat order in the spec, one table of rules; a needs-you thread in a full role room displaces the least-recent quiet person, who re-seats elsewhere, and nobody else moves
- [ ] 1.5 Failing tests: an extra takes a role hot desk, then its pod, then a standing desk, then waits; the same notes give the same seats on two computers
- [ ] 1.6 Failing tests: with the limit at 4 for each role, a fifth Builder extra waits while a Reviewer extra still sits; the pods already hold four desks each (pod size covers the limit). The limit itself changes in the temporary teammates change, which still says 4 in total, so land that change first or together

## 2. Built, kept and capacity (core, pure)

- [ ] 2.1 Failing tests: the hires wing is built at the first hire and a role's pod at its first extra needing one; neither is built before; built places stay after everyone leaves
- [ ] 2.2 Failing tests: seat capacity under the current limits, the 90% line, and the line leaving when seats free up
- [ ] 2.3 Add the seat count to the state projection; failing test that a late window sees the same count

## 3. Labels (web model, pure)

- [ ] 3.1 Failing tests: the level for counts 4, 8, 9, 16, 17 and 30; a count held for under 2 seconds does not change the level
- [ ] 3.2 Failing tests: needs-you people and the picked teammate always get full tags, whatever the level
- [ ] 3.3 Failing tests: project and cloud text show only when they differ from the people around; a lone different tag shows it
- [ ] 3.4 Failing tests: ring crowd chips count each role in each place (home, hires wing, one pod, standing desks), appear only for two or more, and are named for screen readers; the name is always in the page's text

## 4. Scene (after the prototype is approved)

- [ ] 4.1 Prototype in 3D with the UX designer: wing and pods at full size, tag levels, floor signs, map, phone tap row. Owner approves before 4.2
- [ ] 4.2 Failing test (layout snapshot): the home office rooms keep their positions with and without wings
- [ ] 4.3 Build the hires wing and pods on first need; instanced desks, stools and rings; floor signs for room names
- [ ] 4.4 Fit all and the key F (ignored while typing), the one-time glide, camera limits from the built size, reduced motion jump
- [ ] 4.5 The map, shown only when a wing or pod exists, using the layout table
- [ ] 4.6 The phone tap row (Home, Hires, Extras, Park; Hires and Extras only when built) and the Fit all chip
- [ ] 4.7 The calm Control tower line and the "+N waiting" chip when the office is full

## 5. Checks

- [ ] 5.1 A scripted full office (50 people, every wing and pod): frame-time budget on the slowest computer and on a phone, written into the pull request
- [ ] 5.2 e2e: first hire opens the wing and the camera glides once; a busy day switches tag levels; a phone taps Hires
- [ ] 5.3 Design check screenshots of every state against the approved prototype, differences named in the pull request
- [ ] 5.4 `npm test`, `npm run typecheck`, `npm run spec:validate`, lint

## 6. Hand-off

- [ ] 6.1 Write the hand-off note for the Builder and the UX designer, including the mirrored-wings decision
