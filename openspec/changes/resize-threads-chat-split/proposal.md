# Proposal: A draggable split between Threads and Chat

## Why

The left column shares its height between Threads and Chat automatically. Threads takes up to 45% of the column,
a little more when rows wait on you, and Chat takes the rest. On a tall window that leaves Threads short of rows
to look at while Chat has more room than a few short lines need, and there is no way to change it.

This change starts Threads larger and adds a handle so you can move the boundary yourself, and remembers where
you left it. It costs **0 tokens** and changes no data and no wording. It is drawn in section 21 of the "Team
Area Threads" prototype (https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD) and in full, with a live mock, at
https://claude.ai/artifact/Koy1zpUFWmxwthr7YBvy2e.

## What Changes

- **Threads starts at 60% and the lower part at 40%** of the room under the header and above the Free row. This
  replaces "Threads up to 45%, more for waiting rows".
- **A handle sits on the lower edge of Threads.** Dragging it moves the boundary; one part grows as the other
  shrinks. It works with mouse, pen and touch, and with the keyboard.
- **The smallest sizes stay:** Threads 110 px, Chat 170 px, Free list 100 px. Free and Chat still take turns, and
  one handle serves whichever is open.
- **Reset:** double-click, double-tap or Enter on the handle returns to 60 / 40.
- **Remembered on this computer** as a percentage, so it keeps its proportions when the window changes size.
  Not shared between computers.
- **The handle is always visible**, in the light and dark looks, and is 44 px tall on a phone.
- **The old growth for waiting rows is removed.** The column no longer resizes by itself; extra rows scroll.

## Out of scope

- What rows and Chat lines say, who is listed, and the turns Free and Chat take.
- Sharing the split between computers.
- Resizing anything else in the column.

## Sign-off points for the owner

All seven small choices in the drawing were approved as recommended: start 60 / 40; remembered per computer as a
percentage; handle on the lower edge of Threads; waiting-row growth removed; reset by double-click, double-tap or
Enter; always-visible handle; keyboard steps of 16 px (64 px with Shift), Home and End for the limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-view`: the left column's split between Threads and Chat.

## Impact

- **Reconciles with `fixed-height-left-column`** (merged, not yet archived). That change says Threads takes up to
  45% and more for waiting rows. This change replaces that one statement; its other rules (full window height,
  turns, folded rows, floors, phone) stay. The new requirements are written to apply on top of it, and the
  Release keeper notes the replacement when archiving both.
- **Screens:** the left column only. The CI design check compares against section 21.
- **Privacy and security:** the only new thing stored is one percentage, on this computer. A saved value that
  cannot be read or is out of range is ignored.
