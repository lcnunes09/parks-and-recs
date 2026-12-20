# Design: a draggable split between Threads and Chat

## Context: how the column is built

Checked against the code once the build starts; the names below come from the notes on the merged
`fixed-height-left-column` change and may have moved.

- The left column's sizes come from one pure function (`columnSizes` in `left-column-sizes.ts`) fed by constants
  for the floors (Threads 110, Chat 170, Free 100, folded rows 44) and a measuring hook (`use-threads-cap.ts`) that
  sets `--threads-max` from the waiting rows.
- `open: 'free' | 'chat'` lives in the left column component and is not stored.

## Decisions

1. **The split is a fraction, not pixels.** One value `threadsShare` between about 0.25 and 0.76 (the drawing's
   `aria-valuemin` and `aria-valuemax`), default 0.6, of the *room*: column height minus the header, the Free row,
   the handle row and gaps. Pixels are derived on every layout, so a window resize keeps the proportion.
2. **`columnSizes` gets the share and loses the waiting-row growth.** Inputs: window height, open part, share.
   Output: heights plus a flag `handleVisible` (false when the room cannot hold the floors). The share is clamped
   so Threads >= 110 px and the open lower part >= its floor; clamping happens here, in the tested pure function,
   not in the event handlers. The waiting-row measurement and `--threads-max` are removed.
3. **A small hook owns the interaction.** `useSplitHandle` (pointer events with pointer capture, keyboard, reset)
   returns the share and handlers. Pointer events cover mouse, pen and touch with one code path; the handle sets
   `touch-action: none` so only it takes the touch. Escape during a drag restores the share saved at drag start.
4. **Storage behind a tiny module.** `split-storage` reads and writes one key in local storage on this computer.
   Reading parses a number and checks the range; anything else returns "nothing saved". It never throws (storage
   can be blocked) and stores no other data. Reset removes the key. Nothing is sent to the server or other
   computers.
5. **Accessibility.** The handle is `role="separator"`, `aria-orientation="horizontal"`, `tabindex="0"`, labelled
   "Resize Threads and Chat", with `aria-valuemin`, `aria-valuemax` and `aria-valuenow` in percent. Arrow, Shift,
   Home, End and Enter keys follow the spec; `aria-valuenow` changes are announced by the browser. The readout chip
   is real text, not colour alone. No animation, so reduced motion needs no special case.
6. **One handle for Free and Chat.** The share belongs to the left column, not to Chat or Free, so folding or
   swapping them never touches it. The floor used for the maximum depends on which is open.
7. **Reconciling the earlier change.** `fixed-height-left-column` still says "up to 45%, more for waiting rows".
   Because that change is not archived there is no main-spec requirement to modify, so this change ADDS the new
   rules and states that they replace that one. The Release keeper removes the 45% statement when archiving.

## Trade-offs

- Dropping automatic growth means a thread that starts waiting may need scrolling if you made Threads small. The
  waiting rows are listed first, and the handle is one drag away.
- Not syncing between computers loses a little consistency but avoids a split that looks wrong on a different
  window size.
- Always-visible handle costs 16 px of height on desktop (44 px on phone), which is already inside the floors.

## Security and privacy

One number is stored on this computer. It is validated on read (finite, inside the range) and never used in
markup or sent anywhere. No new dependency.

## Testing

- Pure tests for `columnSizes`: default 60 / 40, clamping at both floors, folded and open variants, window too
  short (handle hidden), proportions kept when the window grows, no growth for waiting rows.
- Storage tests: round trip, missing, not a number, below range, above range, storage throws.
- Hook tests: drag moves both parts by the same amount, Escape restores, keyboard steps (16, 64, Home, End),
  Enter and double-click reset and clear storage, a new row or chat line changes nothing.
- Browser tests at 1440x900, 1024x600 and 390x844, light and dark: handle visible, 44 px on phone, readout shows
  while dragging, floors respected. The CI design check compares with section 21 of the drawing.
