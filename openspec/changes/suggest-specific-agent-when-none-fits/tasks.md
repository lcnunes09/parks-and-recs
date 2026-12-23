# Tasks

## 1. Rules and guide (guide version +1)
- [ ] 1.1 Failing tests: the rules count stays at 18; the checks lines are one; a rule says to propose a specific
      teammate before settling for Generalist and to wait for the owner's Hire; the version and changes entry rise
      by one; guide, cloud doc and copy-this block equal the rules
- [ ] 1.2 Update rules, version, changes list and docs; make the tests pass

## 2. Introduction and role label
- [ ] 2.1 Failing tests: an introduction with a feature topic is a suggestion; one without is as before; a bad topic
      drops only the topic; size limit unchanged
- [ ] 2.2 Failing tests: a job word outside the eight is sent as a plain label; an unsafe one is dropped; nothing
      else of the message is sent
- [ ] 2.3 Implement both

## 3. Seating on a hired teammate
- [ ] 3.1 Failing tests: a thread naming a hired job is seated on that teammate; busy waits with no extra; let go
      returns the thread to "no role"; matching ignores case and spacing only
- [ ] 3.2 Implement in the seating step

## 4. Office view
- [ ] 4.1 UX designer drawing and design check (light, dark, phone) for the choice and the "Suggested" mark
- [ ] 4.2 Failing tests: the choice appears on Generalist-fallback, "no role" and unmatched rows only; it opens a
      draft card that sends nothing until Hire; the suggestion mark; no change to the Needs you count of warnings
- [ ] 4.3 Implement

## 5. Close out
- [ ] 5.1 Republish the cloud reporter and `parks-update`; confirm with one real thread in the other project
