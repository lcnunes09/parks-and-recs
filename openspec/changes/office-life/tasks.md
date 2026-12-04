# Tasks

## 1. Life model (no browser needed)

- [x] 1.1 Test then build needs: four levels that drop while busy and fill with the matching activity, clamped to empty..full (verify: "Needs fill up", "Work is tiring")
- [x] 1.2 Test then build the spots table (café, sofa, game corner, park, desk) with words, need filled, capacity and pose (verify: unit tests for words and capacity)
- [x] 1.3 Test then build `chooseSpot` with an injected seeded random source; check frequencies over 1,000 picks (verify: "A tired agent rests", "Not always the same choice")
- [x] 1.4 Test then build hallway paths between desks, spots and the door so walks never cross walls (verify: unit tests that every path stays inside the room's walkable areas)
- [x] 1.5 Test then build `step` with rule 1, work wins, including Needs you while away (verify: "A working agent stays put", "Called back from the park", "Needs you while away")
- [x] 1.6 Test then add rule 3, free time with dwell timers (verify: "A free agent gets up")
- [x] 1.7 Test then add ping-pong pairing, the lone-player timeout and the partner leaving (verify: "Two players", "Nobody comes", "Partner called away")
- [x] 1.8 Test then add rule 2, shifts through the front door (verify: "Clocking in", "Clocking out")
- [ ] 1.9 Test then add pets wandering, napping and sometimes following the CEO, never on a desk or the door (verify: "Pets in the office", "A pet follows you")
- [ ] 1.10 Test then add the CEO's walk to a point or a named spot (verify: unit test for arriving at the café)

## 2. Your look

- [ ] 2.1 Test then build the CEO look store: save and read in browser storage, every field checked, blocked storage falls back to the default (verify: "Remembered", plus tests for bad and blocked storage)
- [ ] 2.2 Test then add "Your look" to the CEO card and use the chosen look in the room and the avatar (verify: "Change your hair")

## 3. Drawing life

- [ ] 3.1 Test then add the life store and once-a-second clock, with clock and seed injected at the composition root (verify: store tests with fake timers)
- [ ] 3.2 Draw characters at their life positions with walking, sitting and playing poses, interpolated in the room (verify: screenshot at a fixed seed)
- [ ] 3.3 Draw Pixel the dog and Mochi the cat with name tags (verify: screenshot)
- [ ] 3.4 Test then add click-to-walk for the CEO, ignoring drags, and the keyboard "Walk to" menu (verify: "Click to walk", "Dragging is not walking", "Walk without a mouse")
- [ ] 3.5 Test then add need bars and the place line to the agent card (verify: "Reading needs")
- [ ] 3.6 Test then make reduced motion jump to targets, freeze the ball and keep the pets asleep (verify: "Reduced motion")
- [ ] 3.7 Browser test: the CEO walks on click, and an agent that starts working while away ends at its desk (verify: e2e passes in CI)
- [ ] 3.8 Check no request leaves the page because of life during a simulated afternoon (verify: "No tokens, nothing sent")

## 4. Design and docs

- [ ] 4.1 Fix the life seed in the design check so its screenshots stay comparable; compare with the prototype and note differences in `docs/design/README.md` (verify: design-shots in CI)
- [ ] 4.2 Update the install docs' "what you will see" section with office life and your look (verify: docs reviewed in the pull request)

## Workflow follow-up

- Owner checks office life on her computer after the next release.
- Next proposals, in the order the owner chose: chat, answering from the office, tokens, hiring and the scenery picker; plus the Harness proposal (run badges, permissions, gates).
