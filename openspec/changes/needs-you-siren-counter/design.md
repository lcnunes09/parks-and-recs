# Design: queue counter, wall screen and siren lamp

## Decisions

1. **One count.** The counter, siren, screen and glance all read `needsYouQueue` (the same list Needs you uses after
   stale clean-up). A test pins equality, and that model warnings, ready pull requests and "Checks running" change
   none of them.
2. **Green lamp reads the pill's selector** (`readyToMergePullRequests`); it never imports `needsYouQueue`.
3. **Scene props.** A small `QueueCounter` group (counter, number plane, screen, two lamps) placed by a fixed spot
   constant beside the CEO desk, clear of chairs and the door (reuse the seat-clearance test from Pixel's spot).
   Screen text is a canvas texture redrawn only when the list changes.
4. **Pulse and glance** are pure functions of time and a seeded clock, like `breath`: pulse 1 Hz, reduced motion = 1.
   The glance state (about 20 s, then once a minute) lives in office life, so every screen agrees.
5. **Switches.** Add "Chime" (off), "Quiet until" (timestamp) and "Green lamp" (on) to the alert settings kept in
   SQLite and sent over the live socket, like the four alert switches. A broken row falls back to defaults.
6. **Chime** plays only on a rise in the count, never on the first reading, never when quiet, in the page only.
7. **Step 2** (stand-ins) is a separate task group with its own flag, so dropping it is a deletion only.

## Security

Nothing new is read or sent. Screen text is drawn as canvas text, never HTML. Switch messages are validated like the
existing alert messages; anything else is ignored.

## Risks

- Drawn from a screenshot, not the live scene: the Builder checks placement and legibility in the live 3D office.
- A canvas screen holds three short lines; long titles are cut with an ellipsis.
