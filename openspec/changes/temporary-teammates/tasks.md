# Tasks

Spec first: nothing below starts before the owner approves this pull request. Any change the owner can see (a
card, a walk, a bubble, a queue summary) needs the **UX designer's prototype and design check** before and after
it is built. This change draws nothing.

## 1. Identity (core, pure)

- [ ] 1.1 Failing tests: the same session id gives the same name, look and trait; two sessions never share a name; a taken name moves on to the next free one
- [ ] 1.2 Add the trait table and `trait` on `ExtraTeammate`; a preferred name from the session hash
- [ ] 1.3 Failing tests: an extra has the role, sign-off rules, model and desk items of the role's main person, and never anything else
- [ ] 1.4 Failing tests: an extra's name never equals a main teammate's or a permanent hire's (PR #259)

- [ ] 1.5 Failing tests: the label of an extra (card, joined line, roster row, queue row) always carries the role (`queue.ts` today falls back to "Extra teammate" when the role is missing); one shared function builds the label so no screen can drop it

## 2. Lay-off and restart (core, pure)

- [ ] 2.1 Failing tests: an ended thread's extra leaves; a thread quiet for 30 minutes leaves; a thread waiting for the owner keeps its extra for hours
- [ ] 2.2 Failing tests: a quiet-then-back thread gets the same extra with a "return" event; an ended thread that "starts again" is a new thread and a new person
- [ ] 2.3 Presence events (`arrive`, `leave`, `return`) derived from two seatings; late windows see only the seat

## 3. Lines (core, scripted, 0 tokens)

- [ ] 3.1 Failing tests: arrive, leave and return lines carry the thread title and no command or message text; the same seed gives the same lines; the trait changes the wording, never the facts
- [ ] 3.2 The line table, written with the UX designer

## 4. Queue

- [ ] 4.1 Failing tests: `roleQueue` for one role with a person, two extras and one waiting; with the limit at zero; with two projects
- [ ] 4.2 Docs: the coordinator rule (new work for a busy role starts a new thread) in `docs/thread-seating.md` and `CLAUDE.md`, and the plain statement of what the office cannot see

## 5. Screens (needs the UX designer first)

- [ ] 5.1 UX designer: prototype for the arrival, the "Joined for" card line, the leaving walk and the per-role queue summary; the owner approves it
- [ ] 5.2 Build to the approved prototype; the UX designer's design check on the screenshots before the PR is ready
- [ ] 5.3 Reduced motion: arrival and leaving without walking animation

## 6. Wrap up

- [ ] 6.1 `npm test`, `npm run typecheck` and `npm run spec:validate` pass; the change is archived into the living specs after the owner merges
