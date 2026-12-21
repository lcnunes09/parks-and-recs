# Tasks

Built after the owner approved the spec.

## 1. Core and work layer (test first)

- [x] 1.1 Failing tests: a thread in line with a working note is classed working, not waiting; a thread with no work
      done is waiting; a replied thread in line is "answered"; an asking thread is Needs you
- [x] 1.2 Failing tests: line rows carry status, stage steps, role, project, cloud and model only where known
- [x] 1.3 Make them pass; seating order tests stay unchanged and green

## 2. Web

- [x] 2.1 Failing tests: row words ("Working · no desk yet", "Has an answer for you · no desk yet", quiet line plus
      "· no desk yet", "Waiting … first in line" only for no work yet); no minutes or place in line on working rows
- [x] 2.2 Failing tests: dashed portrait, role name, note, accessible name; silent swap when a desk frees (no Chat line)
- [x] 2.3 Failing tests: office label "N working, no desk yet" (hidden at zero, not animated, opens the panel); header
      shows working and waiting counts separately
- [x] 2.4 Failing tests: yellow dashed row with triangle for missing title or role, light and dark
- [x] 2.5 Make them pass; design check against section 20 (desktop and phone, light and dark)

## 3. Docs and check

- [x] 3.1 Update `docs/thread-seating.md` (the line section: working threads are shown as working)
- [x] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`
