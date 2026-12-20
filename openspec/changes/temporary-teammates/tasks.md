# Tasks

Spec first: nothing below starts before the owner approves this pull request. Any change the owner can see (a
card, a walk, a bubble, a queue summary) needs the **UX designer's prototype and design check** before and after
it is built. This change draws nothing.

## 1. Identity (core, pure)

- [ ] 1.1 Failing tests: the same session id gives the same name, look and trait; two sessions never share a name; a taken name moves on to the next free one
- [ ] 1.2 Add the trait table and `trait` on `ExtraTeammate`; a preferred name from the session hash
- [ ] 1.3 Failing tests: an extra has the role, sign-off rules, model and desk items of the role's main person, and never anything else
- [ ] 1.4 Failing tests: an extra's name never equals a main teammate's or a permanent hire's (PR #259)

- [ ] 1.5 Failing tests: the label of an extra (card, joined line, roster row, queue row) always carries the role (`queue.ts` today falls back to "Extra teammate" when the role is missing; the label now reads "Extra <role>", and "Extra, role not known" without one); one shared function builds the label so no screen can drop it, and the chat uses it too

## 2. Leaving and restart (core, pure)

- [ ] 2.1 Failing tests: an ended thread's extra leaves, and a leaving extra holds no seat and drops out of the count; a thread quiet for 30 minutes leaves; a thread waiting for the owner keeps its extra for hours
- [ ] 2.2 Failing tests: a quiet-then-back thread gets the same extra with a "return" event; an ended thread that "starts again" is a new thread and a new person
- [ ] 2.3 Presence events (`arrive`, `leave`, `return`) derived from two seatings; late windows see only the seat
- [ ] 2.4 Failing tests: an extra whose thread ends takes the next waiting thread of the same role and stays; with only another role waiting, they leave and a new extra of that role joins; an extra's day tokens are added to the role when they leave

## 3. Lines (core, scripted, 0 tokens)

- [ ] 3.1 Failing tests: join, stay, leave and return lines carry the role, the word "extra" and the thread title last, and no command or message text; the leave line says only that the thread ended; nobody speaks unless fun tokens are spent, and then the trait changes the wording, never the facts
- [ ] 3.2 The line table, written with the UX designer (drafted in the prototype's "What each line says")

## 4. Queue

- [ ] 4.1 Failing tests: `roleQueue` for one role with a person, two extras and one waiting; with the limit at zero; with two projects
- [ ] 4.2 Docs: the coordinator rule (new work for a busy role starts a new thread) in `docs/thread-seating.md` and `CLAUDE.md`, and the plain statement of what the office cannot see
- [ ] 4.3 Failing tests: the alert shows only once a thread has waited 3 minutes with all seats busy, and clears itself


## 5. Screens (needs the UX designer first)

- [x] 5.1 UX designer: prototype (drawn at https://claude.ai/artifact/ByD8eKAmYRgRpdEouD8n6s, pictures in `docs/design/temporary-teammates/`, awaiting the owner's approval) for the arrival, the "Joined for" card line, the leaving walk, the extras' chat lines (checked against bubble length) and the per-role queue summary, on desktop and phone, with reduced motion, an empty or missing title, a long title, and the count line while an extra leaves; the owner approves it
- [ ] 5.2 Build to the approved prototype; the UX designer's design check on the screenshots before the PR is ready
- [ ] 5.3 Reduced motion: arrival and leaving without walking animation, chat line still shown
- [ ] 5.4 A test that two computers show the same extra when notes arrive in a different order
- [ ] 5.5 Say where the owner learns the coordinator rule, so they know why a second thread appeared

## 6. Wrap up

- [ ] 6.1 `npm test`, `npm run typecheck` and `npm run spec:validate` pass; the change is archived into the living specs after the owner merges
