## ADDED Requirements

### Requirement: Team keeps its room
When Needs you, For you, Team and Chat are all open, the left column SHALL give Team more room than Chat and
enough for at least four people before it scrolls, and SHALL shrink Chat first.

#### Scenario: Something waits
- **WHEN** one agent needs you, an answer waits in For you, nine agents are on the team and the window is 900
  pixels tall
- **THEN** at least four team rows are visible without scrolling and Chat is shorter than Team

#### Scenario: Chat folded
- **WHEN** you fold Chat
- **THEN** Team uses the room Chat gave up

### Requirement: Needs you is one calm list
Every item in Needs you SHALL show the agent's face and name and its project, whether it is a gate, a question or
a model alert. How to answer SHALL be one short line under the list, shown once, never repeated per item.

#### Scenario: A model alert
- **WHEN** an agent runs on a model you have not approved
- **THEN** its item in Needs you shows that agent's face, name and project, in the same shape as a gate

#### Scenario: Help is one line
- **WHEN** two things wait for you
- **THEN** Needs you shows one line of help under both, not one per item

### Requirement: The office works on a phone
On a narrow screen (a phone) the office SHALL show the room, with the column folded to its summary line and one
tap away from opening. All views SHALL fit on one line at the bottom without cutting a name, the Needs you button
SHALL not cover them, and Board SHALL show one card per agent instead of a table that scrolls sideways.

#### Scenario: Opening on a phone
- **WHEN** you open the office on a 390 pixel wide screen
- **THEN** you see the room with the summary line and Needs you count above it, and tapping the summary opens the column

#### Scenario: Tabs fit
- **WHEN** the screen is 390 pixels wide
- **THEN** all five views show whole names in one row, with "Tower" for the Control tower

#### Scenario: Board on a phone
- **WHEN** you open Board on a 390 pixel wide screen
- **THEN** each agent is one card with its status, what it is doing, its project and how long, and nothing scrolls sideways

### Requirement: Quiet pages say so once
When no agent has reported a number (work tokens, fun budget), the page SHALL say so once in a note at the top and
rows SHALL show a dash. A row SHALL NOT show the same word as both its status and what it is doing.

#### Scenario: Nothing reports tokens
- **WHEN** no agent has reported work tokens
- **THEN** Board and Tokens show one note ("Nothing has reported tokens yet") and a dash in each row, not "Not reported" nine times

#### Scenario: A free agent
- **WHEN** an agent is free
- **THEN** Board shows "Free" as its status and a dash under Doing now

### Requirement: Tokens is called Tokens
The Tokens view SHALL be titled "Tokens", because it shows today, this week and the fun budget. A plan meter with no
reading SHALL take one line, not a full card.

#### Scenario: Unknown meters
- **WHEN** the plan meters have no reading
- **THEN** each shows as one line ("5-hour limit: unknown") with how to fill it in, and a meter with a reading keeps its full card

### Requirement: Words and buttons are readable
Text in the office SHALL meet a contrast of 4.5:1 against its background, in light and dark, including orange
text and the label on the Needs you button.

#### Scenario: Orange text
- **WHEN** a project card says "1 waiting for your OK"
- **THEN** the words are at least 4.5:1 against the card in light and in dark

#### Scenario: Needs you button
- **WHEN** the orange "Needs you 2" button shows
- **THEN** its label is at least 4.5:1 against its fill

### Requirement: Name tags stay readable
Where two name tags in the room would overlap, the office SHALL move them apart so each can be read. Speech bubbles
SHALL show for the agent you picked and for agents who need you, not for every working agent.

#### Scenario: Neighbouring desks
- **WHEN** three agents work at desks close together
- **THEN** their name tags do not overlap

#### Scenario: Bubbles
- **WHEN** four agents are working and none is picked or waiting for you
- **THEN** none shows a speech bubble; the tags still show what each is doing

### Requirement: The card tells one story
An agent's card SHALL show one model line, one "how long", and a need bar only once the office has something to
say about that need. It SHALL never show two different answers for the same fact.

#### Scenario: Model not reported
- **WHEN** a session did not report its model and the session log has none either
- **THEN** the card says "Model: not reported" in one place and never also shows the team default as if it were true

#### Scenario: One how-long
- **WHEN** an agent has been working for 3 minutes
- **THEN** the card shows "3 min" once

### Requirement: Projects say when and who
Each project card SHALL show when work last happened and, when something waits for you there, which agent is
waiting.

#### Scenario: Waiting
- **WHEN** Priya waits for you in project "parks-and-recs"
- **THEN** its card says "Priya is waiting for your OK" and "Last work just now"
