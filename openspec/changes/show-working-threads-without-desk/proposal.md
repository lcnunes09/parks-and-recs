# Proposal: A thread that works without a desk says so, and never "Waiting"

## Why

When every desk for a role is taken, a new thread joins the line and its row says "Waiting 14 min for a Spec writer ·
first in line", even when the thread is already working. That is not what is happening. The thread runs on its own,
with or without a desk; a desk is only the way the office shows who it is. The case that raised this was a cloud Spec
writer thread of another project: it had replied, then worked again, and no desk was free, so its row looked stuck.

What was found in the code (no change made yet):

- A row in line carries only the waiting words. It has no stage bar, no teammate and no status of its own, so a
  thread in line cannot say "Working" or "Has an answer for you".
- The office already knows each thread's own state (working, replied, asking) and the time of its last note, so
  showing the real state needs no new information.
- The office view has no sign of threads that work without a desk, so a room with all desks taken looks like
  everyone is busy while more work is going on.

The change is drawn as section 20 of the Team Area Threads drawing (https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD)
and was approved in that form.

## What Changes

- **A working thread in line reads "Working · no desk yet".** A thread in line that replied reads "Has an answer for
  you · no desk yet"; one that went quiet reads the ordinary quiet line plus "· no desk yet". A thread that asks
  something is shown as Needs you, with no desk note.
- **"Waiting" is kept only for a thread that has not done any work yet.** Only then is the desk what it really waits
  for, so only then it shows the minutes and its place in line.
- **The card always has a status.** Every row in line carries a status line, the stage bar, the role, the project
  and, where the office knows them, the cloud mark and the model. Nothing is guessed: unknown parts are left out.
- **A row with no teammate yet looks like one.** A dashed portrait with a small desk and the role name stand where
  the teammate would be, with a quiet note: "It takes a seat when one frees up. Its work is not paused."
- **The office view gets one small label.** When N threads work without a desk the room shows "N working, no desk
  yet". No character is added, the limit on extras is unchanged, and clicking the label opens the Threads panel.
- **A desk freeing up is quiet.** The row swaps to the teammate's portrait, name and role. No sound, no Chat line,
  no movement.
- **Seating itself does not change.** Who gets the next desk, and in what order, stays as the seating specs say.
- **A missing title or role keeps the wording of `show-real-thread-titles`.** Only its look is set here: a row with a
  missing title or role is yellow with a dashed edge and a triangle mark, so colour is not the only sign.

## Out of scope

- The Board page (its Teammates list keeps its words for now).
- Guessing which teammate will take the desk, how long until one frees up, or the model of a thread that does not
  report one.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: how a thread in line is worded and drawn, the label in the room, the look of the missing-title warning.
- `agent-state`: which state decides "Working" versus "Waiting" for a thread in line.

## Impact

- Shows facts the office already has; no new data, no tokens, no new dependency.
- Touches the Threads panel rows for threads in line and the office view label. The Board is untouched.
- Builds on `free-seat-when-turn-ends` (who is really in line) and `show-real-thread-titles` (missing title or role).

## Sign-off points

Chosen in the approved drawing; say if any should change.

- **Words on the row.** "Working" and a quiet "· no desk yet", with the note about taking a seat.
- **Who the row shows.** A dashed portrait and the role name, no personal name (that would be a guess).
- **Minutes and place in line.** None for a working thread; kept for a thread that has not worked yet.
- **Office view.** A small label, no character.
- **Missing title or role.** One plain warning, no link, no count.
- **When the desk arrives.** A silent swap.
