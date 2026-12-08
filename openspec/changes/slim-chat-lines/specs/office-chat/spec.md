# Spec Delta

## REMOVED Requirements

### Requirement: Work lines come from real work
**Reason**: It listed hand-offs, helper finishes, replies and every free agent starting to work, which flooded the log; replaced by the three kinds below.
**Migration**: A step starting, a step wrapping up and a stop that needs you are the work lines now; replies and helpers show in the panel, For you and the teammate's card.

## MODIFIED Requirements

### Requirement: A chat log of the office
The office SHALL show a Chat section in the left column, folded like the Threads panel, listing the latest lines
with who said them, when, and the thread and project they are about when there is one. It SHALL offer All, Work
and Social filters, SHALL show only the projects the Threads panel shows, and SHALL keep at most the last 100
lines of the open window. Its lines SHALL scroll inside the section.

#### Scenario: Filtering to work
- **WHEN** the log holds work and social lines and you choose Work
- **THEN** only the work lines show

#### Scenario: A long day
- **WHEN** more than 100 lines have been said since you opened the office
- **THEN** the log keeps the newest 100

#### Scenario: A hidden project stays quiet
- **WHEN** the Threads panel shows only parks-and-recs and lakeshore-app says a step started
- **THEN** that line is not in Chat, and it comes back when the panel shows lakeshore-app again

#### Scenario: Social lines have no project
- **WHEN** the panel shows only parks-and-recs and two free teammates chat at the café
- **THEN** the café lines still show, because they belong to no project

## ADDED Requirements

### Requirement: Work lines are step starts, step wrap-ups and stops for you
The office SHALL add a work line in exactly three cases: when a thread's step starts, when a thread's step wraps
up, and when a thread stops for you. A work line SHALL use only what the office already knows (the step, the
teammate, the thread's title and the project) and SHALL NOT contain prompts, replies, code, commands or file names.
The office SHALL NOT add a work line for a reply, for a helper starting or finishing, or for a free teammate
starting to work again.

#### Scenario: A step starts
- **WHEN** Priya's Review thread for "Role seating" starts
- **THEN** the log shows Priya saying "Started Review in Role seating", marked as work

#### Scenario: A step wraps up
- **WHEN** Leo's Build thread for "Role seating" ends
- **THEN** the log shows Leo saying "Wrapped up Build in Role seating", marked as work

#### Scenario: Waiting for you
- **WHEN** Nova's thread stops to run a command
- **THEN** the log shows Nova saying "Allow this action · Run a command" with the thread named, in the panel's own
  words, and not the command's text

#### Scenario: A thread with no step name
- **WHEN** a Generalist thread, or a thread with no role yet, starts
- **THEN** the line says "Started" and names the thread, with no step word

#### Scenario: A long thread wakes up again
- **WHEN** a thread that was quiet for ten minutes starts working again
- **THEN** no new line is added, because its step already started

#### Scenario: A reply and a helper
- **WHEN** an agent ends a turn with an answer, or starts a helper and the helper finishes
- **THEN** no line is added for any of them

#### Scenario: Nothing private
- **WHEN** an agent runs a command
- **THEN** no line contains the command's text

### Requirement: A stop that needs you says so once, until answered
A thread that stops for you SHALL have one line, in the Threads panel's phrases: "Allow this action · <tool>",
"Asked you a question", "Needs you", or "Waiting for your approval" for a step with no pull request. While the
thread still waits, the line SHALL have an orange bar and a repeat stop on the same thread SHALL NOT add another
line. Once the thread is answered the bar SHALL go and the text SHALL stay as history; a later stop adds a new
line. Chat SHALL have no buttons.

#### Scenario: Stopping again before an answer
- **WHEN** a thread already waiting on you stops again
- **THEN** the log still holds one line for it, with the orange bar

#### Scenario: Answered
- **WHEN** you answer the thread in the panel
- **THEN** the orange bar leaves its line and the words stay

#### Scenario: Stopping again after an answer
- **WHEN** you answered a thread and it stops for you a second time
- **THEN** a new line is added

### Requirement: A line names its thread and opens it
A work line SHALL end with the thread's title as a quiet link carrying the project's colour dot, wrapping to up to
three lines when the title is long, with the full title and project name on hover or tap. Choosing the title SHALL
open the thread, as the Thread link on the panel's row does, and SHALL still work after the thread has closed and
left the panel. It SHALL be the only link on a line. When the office has no address for the thread, the title SHALL
show as plain text with the same dot.

#### Scenario: A long title
- **WHEN** a thread's title needs three lines
- **THEN** the sentence wraps and the title keeps its link and dot

#### Scenario: A closed thread
- **WHEN** you choose the title of a line whose thread has ended
- **THEN** the thread opens

#### Scenario: No address
- **WHEN** the office has no address for a thread on this computer
- **THEN** the line shows the title as plain text, not a link

### Requirement: Office-life lines are kept to rare facts
The office SHALL NOT add a line when a free teammate walks to a spot. It SHALL keep one quiet line each for a
ping-pong game starting, a teammate clocking in or out, and an extra joining or leaving. Café talk SHALL stay as
speech bubbles and social lines grouped under where it happened. The walking itself SHALL still be drawn in the
office, and a teammate's card SHALL still say where they are.

#### Scenario: Walking to the café
- **WHEN** Priya walks to the café
- **THEN** she is seen walking and her card says where she is, and Chat gains no line

#### Scenario: Ping-pong
- **WHEN** Remy and Sam start ping-pong
- **THEN** Chat shows one quiet line

#### Scenario: Clocking in
- **WHEN** Rosa clocks in
- **THEN** Chat shows one quiet line

### Requirement: A social line looks like speech
A social line SHALL show as a soft speech bubble with the "fun tokens" mark when the model wrote it, and SHALL NOT
carry a thread. A work line SHALL show as plain text with its thread.

#### Scenario: Telling them apart
- **WHEN** the log holds a café line and a work line
- **THEN** the café line is a bubble with no thread, and the work line is plain text ending in its thread

### Requirement: The folded phone Chat counts what is new
On a phone, where Chat is folded by default, its header SHALL show how many lines arrived since you last opened it.
Opening Chat SHALL clear the count.

#### Scenario: Lines while folded
- **WHEN** Chat is folded and three lines arrive
- **THEN** the header shows 3 new, and opening Chat clears it

#### Scenario: Nothing new
- **WHEN** Chat is folded and nothing arrived
- **THEN** the header shows no count
