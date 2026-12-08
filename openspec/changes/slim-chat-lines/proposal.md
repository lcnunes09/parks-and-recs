# Proposal: A shorter, clearer Chat that names its thread

## Why

Chat was designed when a teammate was the main unit of the office. It now sits under a Threads panel where the
thread is the unit, a teammate changes at every step, and the panel grows when something waits on you. Three
problems follow:

- **Too many lines.** One thread can write a line every time it wakes up, replies or starts a helper, and every
  free teammate writes a line for each spot they walk to. Nine "went to the café" lines in six minutes is normal.
  The log keeps only the newest 100 lines, so a busy hour of free time pushes the day's work lines out.
- **A line does not say which piece of work it is about.** "Priya: Started" fits two threads as well as one.
- **Chat, the panel and the room disagree.** Chat ignores the panel's project filter, its words differ from the
  panel's for the same moment, and tapping a thread row does not pick its teammate.

This change keeps Chat for what is worth reading and makes each line say which thread it is about. It costs
**0 tokens** and draws on what the office already knows. The layout was drawn and approved in the "Team Area
Threads" prototype (section 3, https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD), and the owner settled the open
points on Dec 8.

## What Changes

- **Chat keeps three kinds of work line, and no others:**
  1. **A step started** ("Started Review in Role seating").
  2. **A step wrapped up** ("Wrapped up Build in Role seating").
  3. **A stop that needs you**, using the same phrases as the Threads panel ("Allow this action · tool", "Asked
     you a question", "Needs you", "Waiting for your approval"). One line per thread until it is answered.
- **These lines leave Chat:** replies ("I have a reply for you"), helper hand-overs ("Over to you", "Done, back
  to you"), wake-up lines ("Thinking", "Reading files") and arrival lines ("Priya went to the café").
- **Stays as one quiet line each:** a ping-pong game starting, a teammate clocking in or out, an extra joining or
  leaving, and the office's own calm notices. Café talk and its "at the café" grouping stay as they are.
- **A line names its thread in the sentence.** The thread's title ends the sentence as a quiet link with the
  project's colour dot, wrapping when it is long. Tapping the title opens the thread, the same as the row's
  Thread link, and keeps working after the thread has closed.
- **A line about a thread that still waits on you has an orange bar.** It goes when the ask is answered; the text
  stays as history. Chat never has buttons: you act in the panel.
- **Chat follows the Threads panel's project filter.** A project you hide stops talking. The project shows as the
  colour dot in the line (its name on hover). All / Work / Social stays.
- **Tapping a thread row also picks its teammate**, so their speech bubble shows in the room and the row, the room
  and Chat stay in step.
- **The squeezed strip shows two messages** (header and filters not counted), and a group heading does not count
  as a message.
- **The folded phone header shows how many lines arrived since you last opened Chat.**
- **Row order is picture, name, role, model**, on a panel row and in the step trail (Agent | Role | Model).

Nothing here changes the follow-the-newest-line behaviour, the 100-line limit or what café talk costs.

## Capabilities

### Modified Capabilities

- `office-chat`: which work lines exist and their wording, the thread title link, the project filter, the line's
  look, the folded count.
- `office-view`: the chat strip's size under the panel, tapping a row picks its teammate, row order.

## Impact

- **Depends on** the open Threads panel specs (pull requests 243, 246, 250), which define the panel's phrases, the
  project filter, the "panel makes room" requirement and the step track. This change reads from them and is built
  after them. Where their wording says Chat keeps "at least two lines", this change's "two messages" replaces it.
- **Touches existing code and tests:** `docs/design/` has no Chat prototype for these lines yet; the design check
  uses section 3 of the prototype. The full list of code and tests that change is in `design.md`.
- **Privacy is unchanged.** A line holds only the step, the teammate, the thread's title (already allow-listed
  and length-limited when it is sent) and the project. No prompt, reply, command or file name.
