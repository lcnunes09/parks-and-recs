# Proposal: A fixed-height left column where Free and Chat take turns

## Why

The left column grows with what is inside it. A list of free teammates, one row each, sits between the Threads
panel and Chat, and with seven free teammates it takes about a third of the column. The Threads panel takes what
it needs, and Chat is left with a couple of lines, which is too little to follow what the office is saying. The
free list is the least urgent part of the column, yet it is always fully open.

This change makes the column one box with the height of the window and lets Free and Chat take turns. It costs
**0 tokens** and changes no data. The layout is drawn in section 11 of the "Team Area Threads" prototype
(https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD), in a tall, a laptop and a short window, in the light and
dark looks, with none, one and four threads waiting on you, and on a phone.

## What Changes

- **The left column has the height of the window, top to bottom.** It does not grow or shrink with its content.
  Each part scrolls inside the box, so the column itself does not scroll.
- **Free and Chat take turns.** Exactly one is open and takes all the height Threads does not need. The other is
  a single row. Tapping a folded row opens it and folds the other. Both are never open together and both are
  never folded.
- **Free starts folded, as one row:** the count ("7 free"), up to five portraits and a "+N" for the rest. The
  full list, one row per teammate, shows when it is opened.
- **Folded Chat is one row:** the newest line and a count of the lines that arrived while it was folded. Opening
  it clears the count, and open Chat follows the newest line as before.
- **Threads takes what its rows need, up to 45% of the column.** When threads wait on you it takes what their rows
  need instead, and they are listed first. It is held back only by the smallest sizes of the parts below it: Chat
  keeps its header, filters and two newest messages, and Free keeps its header and two rows. Past that, Threads
  scrolls inside itself, with the waiting rows at the top.
- **Nothing opens or folds by itself.** A thread starting to wait on you, or a message arriving, changes no
  choice. Free starts folded every time the office opens, and the choice is not remembered.
- **Phone:** the same two rows, 44px tall, under the Threads summary line. Waiting threads stay open and the
  others fold, as already specified.

## Out of scope

- The contents of the Threads panel, of Chat and of the Free list (who is listed, what a line says).
- Whether the CEO belongs in the Free list: the drawing leaves her out, and the owner decides.
- Remembering the choice between visits, and any automatic opening or folding.
- The bigger office and its camera.

## Sign-off points for the owner

1. The drawing in section 11 (layout, sizes, words).
2. Free starts folded and the choice is not remembered (recommended).
3. Nothing opens or folds by itself when a thread starts waiting on you (recommended).
4. Whether the CEO is listed in Free.

## Capabilities

### Modified Capabilities

- `office-view`: the left column's height, the turn-taking of Free and Chat, the folded rows and the Threads
  panel's size.

## Impact

- **Replaces two earlier statements, once those changes are archived:** "the panel grows to fit every waiting
  thread with no cap and the rest of the column scrolls" (name-the-ask-in-needs-you), and "an open Team and an
  open Chat share the space evenly" (tidy-office-panels), as far as Free and Chat are concerned. Chat's
  two-message minimum (slim-chat-lines) stays.
- **Screens:** the left column only. The CI design check compares against section 11 of the drawing.
- **Privacy and security:** nothing new. No data is read, sent or stored.
