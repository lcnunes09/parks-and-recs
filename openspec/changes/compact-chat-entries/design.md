# Design notes: compact Chat entries

## Layout

- A Chat entry is a two-cell grid row: the portrait in a fixed 24 to 28 px cell, and a single flowing inline
  block in the second cell holding, in order, the name (bold), the cloud icon, the words, the project tag and a
  `<time>` element. The inline flow is what lets the tag and time continue under the words only when the line is
  full; no fixed header strip is used for them.
- The row keeps a minimum height of 24 px so a one-line entry stays tappable.
- The project tag is `display: inline-block; white-space: nowrap; max-width: 100%; overflow: hidden;
  text-overflow: ellipsis`. Because it is `inline-block`, the browser wraps it whole to the next line instead of
  breaking inside it. Its `title` and `aria-label` carry the full project name.
- The cloud icon is an inline SVG with `role="img"`, `aria-label="In the cloud"` and a `title`. It renders only
  when the chat line's existing `cloud` flag is set; nothing new is sent.
- A line that waits on you keeps its left bar and tint; the words take the stronger colour.
- A social line is a bubble after the name, with the time, and has no project tag.

## Measuring

The prototype measured seven sample lines: today 100%, option A (this layout) about 26% shorter, option B (two
lines always) about 12% shorter, option C (runs under one heading) about 23% shorter. The build checks the same
seven lines in a browser test at 330, 360 and 260 px wide and asserts: a one-word cloud update is one line at 330
and 360 px; the tag element is never split across lines (one client rect); the time is present on every line.

## Colours

Project tag colours and text pairs were checked in the prototype (lowest pair is reported there). The build
reuses the existing tokens and the CI design shots confirm light and dark.

## Order of work

Built after `slim-chat-lines`, which owns the line contents. Merge conflicts, if any, are limited to the Chat
line component and its styles.
