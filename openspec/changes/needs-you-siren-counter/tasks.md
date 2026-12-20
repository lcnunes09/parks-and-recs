# Tasks

Test first in every task: write the failing test, make it pass, then tidy.

## 1. Step 1: counter, screen, siren

- [x] 1.1 Failing tests, then code: the counter number equals the Needs you count; model warnings, ready pull requests and "Checks running" change nothing
- [x] 1.2 Failing tests: the screen lists three asks in Needs you order, "+N more", and "Nothing is waiting"
- [x] 1.3 Failing tests: siren off at 0, 1 Hz pulse when asks wait, steady with reduced motion, no sound
- [x] 1.4 Failing tests, seeded clock: her avatar looks about 20 s, then glances each minute, stops at 0; head only with reduced motion
- [x] 1.5 Failing tests: the counter spot is clear of every chair and the door

## 2. Switches

- [x] 2.1 Failing tests: Chime (off), Quiet for 1 h and Green lamp (on) are saved, sent to every window, survive a restart, and a broken row falls back to defaults
- [x] 2.2 Failing tests: the chime plays only on a rise, never first reading, never when quiet

## 3. Green lamp

- [x] 3.1 Failing tests: steady while the pill's selector is non-empty, off when empty or unreadable, never counted anywhere else

## 4. Check

- [x] 4.1 Design check in the live 3D office: 0, 1, 3 and 8 asks, light and dark, desktop and phone, against section 25 E
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run lint`, `npm run spec:validate`

## 5. Step 2: line of stand-ins (droppable)

- [ ] 5.1 Failing tests, then code: a stand-in per waiting agent in Needs you order, four name tags, agents keep working, line moves up when one is answered
