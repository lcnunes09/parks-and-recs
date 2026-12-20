# Proposal: Chat entries that take less room

## Why

A one-word update such as "Started" from a teammate working in the cloud takes about four lines in Chat today.
The name, time and cloud marker wrap onto two lines, the project tag breaks in two ("parks-and-" / "recs"), and
the words sit on a line of their own. With a few teammates talking, the strip under the Threads panel fills with
layout instead of news, and fewer messages fit.

This change keeps every fact on a line and moves where each one sits, so a short update takes one line when it
fits and two when it does not. It costs **0 tokens** and adds or removes no line: it only changes how a line is
laid out. The layout was drawn in section 19 of the "Team Area Threads" prototype
(https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD), which compares three layouts in light and dark, on a
desktop column, a phone and the narrowest column, with the heights measured from what is drawn.

## What Changes

- **A Chat entry reads in one flow:** the teammate's picture, then their name, then a small cloud icon when the
  teammate works in the cloud, then the words, then the project tag, then the time. They continue onto a second
  line only when the first is full.
- **The cloud marker is an icon** right after the name. "In the cloud" shows on hover and is read aloud by screen
  readers. It is drawn only where the office already knows the teammate works in the cloud.
- **The project tag never breaks in two.** When it does not fit it moves whole to the next line. A project name
  wider than the whole line is cut with an ellipsis, and the full name stays on hover and for screen readers.
- **The time is always shown**, small and grey, after the tag.
- **Unchanged:** a line about a thread that still waits on you keeps its orange bar; café talk keeps its soft
  bubble and has no project tag; which lines are written; the 100-line limit; the thread link in a work line.

## Capabilities

### Modified Capabilities

- `office-chat`: where each fact of a Chat entry sits (new requirements), how the project tag and cloud marker behave, and how many
  lines a short update takes.

## Impact

- **Builds on** the `slim-chat-lines` change, which defines the three kinds of work line, the thread link and
  the project filter. This change only lays out what that change already puts on a line, so it is built after it.
- **Screen change:** the UX designer's check runs against section 19 of the prototype, in light and dark, on the
  column, a phone and the narrowest column.
- **Privacy is unchanged.** No new fact reaches Chat.
