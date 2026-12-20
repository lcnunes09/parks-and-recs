# Design

This is the only technical part. Product language lives in the proposal and the spec.

## Where the words come from today

- Threads panel line rows are built by `lineRows` in `thread-panel.ts`. They carry only `inLineWords` (the "Waiting
  N min for a <role> · first in line" text): no stage steps, no holder and no status of their own.
- A waiting thread is already a `WaitingThread` ("still running"). It has project, role, `waitingSince` and the time
  of its last note. The thread's own phase (working, answered/replied, asking) is derived for seated rows by the same
  functions; line rows must call them too.
- "Replied" is the quiet "Has an answer for you" phase, separate from working.

## The change

- Give a line row the same status fields as a seated row (phase words, stage steps, role, project, cloud, model), plus
  a `noDesk: true` flag that appends "· no desk yet". `inLineWords` stays only for a line row whose thread has done no
  work yet. "No work yet" means the thread has reported nothing beyond its start.
- The holder of a line row is "none": the web draws the dashed portrait with the desk icon, the role name, and the
  note. The accessible name is "No teammate seated yet".
- Office view: count line rows whose phase is working or replied; draw one label (no animation) and make it open
  the Threads panel on the first such row. Do not touch the seat count, the extras cap or the 3D scene.
- Header: two counts, working and waiting, taken from the same classification.
- A row that is seated later keeps its identity, so the swap is a re-render of the same row with no event.
- Missing title or role: the warning text comes from `show-real-thread-titles`; this change only sets its colours
  (yellow tokens for light and dark), the dashed edge and the triangle.
- The Board's Teammates list is not changed here.

## Checks

- Contrast of the yellow warning words, the green "Working" and the grey notes at 4.5 : 1 or more on both looks.
- Design check screenshots against section 20 of the Team Area Threads drawing (images under
  `reviews/working-without-seat-2026-12-20/` in the project files), desktop and phone, light and dark.
