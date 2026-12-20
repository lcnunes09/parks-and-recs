# Queue counter, wall screen and lamps: design check (step 1)

Screenshots of the real 3D office (browser test `apps/web/e2e/queue-counter-design.spec.ts`) against the approved
drawing, idea E of section 25 of the Team Area Threads page. Files are named
`<device>-<light|dark>-asks-<0|1|3|8>[-counter].png`; the `-counter` crops show the counter up close. The green lamp
has its own shot, `desktop-light-green-lamp-counter.png` (two pull requests ready, nothing asking).

## What the shots show

- **0 asks:** number "0" dim, screen reads "Nothing is waiting" in green, siren lamp dark.
- **1, 3 and 8 asks:** the big number in orange, the screen lists the first three asks (title, then the kind of ask)
  and "+N more" from the fourth, the siren lamp glows orange. Her avatar turns to the screen for about 20 seconds,
  then glances each minute (the shots are taken within the first seconds, so she is looking).
- **Green lamp:** a small steady green light at the other corner of the screen, separate from the siren and the number.
- The tab title carries the same number as the counter, and the test waits for it before each shot.

## Placement

On the open floor just outside the glass of her corner office, beside the Ship desks and clear of every chair, the
door and the plant. The unit test `QUEUE_COUNTER` keeps it clear of all seats, pet spots, the door and her spot, and
the counter is now a piece of furniture that people and pets walk round. It is turned a little towards the camera's
first view so the number and the screen read from the start.

## After review

The number and the screen were enlarged (bigger counter display, a wide wall screen, bigger text; titles are cut at 24
characters), and the shots were taken again. The same facts are also in a hidden polite status line in the room, for
screen readers.

## Deliberate differences from the drawing

1. **Drawn from the live scene, not the screenshot the drawing used.** The counter stands where the open floor is in
   the 3D room, turned 60 degrees (towards her, a little towards the first camera view).
2. **Phone:** the panels cover the room on a phone, as they do for everything in the room; the counter shows when the
   room is open. The same number is in the tab title and the Needs you button.
3. **Glance timing is this window's own.** Each window counts from the moment it saw the count leave 0, so two
   windows opened at different times glance at different moments. The design asked for office-wide timing; the
   office server keeps no per-ask clock yet, so this is the smallest honest version (the pure rule is shared and tested).
4. **Reduced motion:** the siren shines steadily and only her head turns; checked in unit tests, not photographed
   (the room does not move, so a still shot cannot tell it apart).
5. **Not photographed:** the chime (it is a sound; its rules are unit-tested) and the "Quiet for 1 h" button
   (a switch row on her card, covered by component tests).
6. Step 2 (the line of stand-ins) is not in this build.
