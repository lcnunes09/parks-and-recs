# Proposal: A queue counter, wall screen and siren lamp in the office for what is waiting for the owner

## Why

Everything that needs the owner lives in the left column and the browser tab. Inside the office itself, the place
she looks at most, nothing says "someone is waiting for you". She asked for a visual in the room for what needs
her, a lamp that is on when something waits and off when nothing does, and for her own avatar to look at it. She
chose the drawing "E" in section 25 of the Team Area Threads page: a queue counter with a wall screen behind it
that lists the first three asks.

## What Changes

- **A queue counter on the open floor beside her "You · CEO" spot.** It shows a big number: how many asks wait
  for her. It is the same number as the Needs you count after stale clean-up, never a second calculation.
- **A wall screen above the counter.** It lists the first three asks by thread title and kind of ask ("Allow this
  action", "Asked you a question", "Needs you"), in the same order as Needs you, longest wait first. More than
  three end with "+N more". With none it shows a calm "Nothing is waiting".
- **A siren lamp.** Off when nothing waits. When something waits it glows orange with a slow pulse once a second.
  It is silent.
- **Her avatar looks at it.** When the siren comes on she turns toward the screen for about 20 seconds, then
  glances at it once a minute while asks still wait.
- **A chime, off by default.** One soft chime when the count goes up, as a switch on her card, with "Quiet for 1 h".
- **A steady green lamp for ready to merge.** A small second lamp, steady, never pulsing, no sound, no turn of her
  head. It counts exactly the pull requests the top-bar pill counts.
- **Built in two steps.** Step 1: counter, number, screen, siren, glance, switches. Step 2: the line of
  stand-ins who queue at the counter. Step 2 can be dropped without changing step 1.

## What counts

- Counts: the Needs you number after stale clean-up (questions, approvals, "look at this pull request").
- Never counts: model warnings, "Ready to merge", "Checks running", Release cards, Connections notes and anything
  else Needs you leaves out. Those never light the siren or add a row to the screen.
- Reduced motion: the lamp shines steadily and her head still turns; nothing moves across the room.

## Decisions (approved by the owner on 2026-12-20)

The owner picked drawing E and approved the recommended answers for the open choices. They are settled:

1. Place: the open floor beside "You · CEO".
2. Sound: silent siren; the chime is a switch, off by default, with "Quiet for 1 h".
3. Ready to merge: a steady green lamp, no sound.
4. Her look: about 20 seconds, then a glance each minute.
5. Build: two steps; the line of stand-ins is later and droppable.

## Out of scope

- The top-bar ready-to-merge pill (its own change, `ready-to-merge-pill`).
- The lantern over a waiting desk, Pixel and the N key (`add-needs-you-alert`); they carry on as before.
- Tickets on a rail (drawing F), the other drawn ideas (A to D).
- Any sound or message outside the page, any new read from GitHub, and any token use.

## Capabilities

### New Capabilities

- `office-siren`: the counter, wall screen, siren lamp, green lamp, her glance, chime and switches.

### Modified Capabilities

(none)

## Impact

- New 3D props near her spot, drawn in section 25 (E). Reuses the Needs you queue, the ready-to-merge selector and
  the alert switches kept by the office. No tokens. The Builder must check it in the live 3D office, because the
  drawing came from a screenshot.

## Open choices

None. The five decisions above are approved. One small detail stays with the Builder, with a recommendation:

- Exact spot beside the CEO desk. Recommended: where the drawing shows it, clear of every chair and the door,
  confirmed in the live 3D office.
