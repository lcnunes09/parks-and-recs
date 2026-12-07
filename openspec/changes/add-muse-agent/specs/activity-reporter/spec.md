## ADDED Requirements

### Requirement: The Muse helper sees only that Muse is there and busy
The office's Muse helper in the owner's browser SHALL notice only: that a Muse page is open and in front, that
Muse is doing a task in tabs it opened (each such task separately), and that a task or Muse has gone quiet. Each
Muse task SHALL be told apart only by a random label made by the helper.

#### Scenario: Opening Muse sits the teammate down
- **WHEN** the owner opens Muse in an Edge tab and that tab is in front
- **THEN** the office receives a note that Muse is open, with no project and no text

#### Scenario: A Muse task shows as working
- **WHEN** Muse opens its own tabs to do a task for the owner
- **THEN** the office receives a note that a Muse task is working in the browser, with that task's random label

#### Scenario: Two Muse tasks are two tasks
- **WHEN** Muse runs two tasks in Edge at the same time, each in its own tabs
- **THEN** the office receives working notes with two different labels

#### Scenario: Muse goes quiet
- **WHEN** a task's tabs close, or the Muse tab has not been in front for 10 minutes, or the owner closes Muse
- **THEN** the office receives a note that the task, or Muse, finished

#### Scenario: Other browsing is never reported
- **WHEN** the owner browses other sites in Edge, including in tabs next to Muse
- **THEN** nothing about those tabs is sent, not even that they exist

#### Scenario: Side panel and phone are not seen
- **WHEN** the owner chats with Muse only in its side panel, or uses Muse on her phone
- **THEN** the helper sends nothing

### Requirement: The Muse helper reads nothing private
The Muse helper SHALL NOT read page text, the owner's or Muse's messages, the addresses or titles of any tab that
is not a Muse page, form contents, cookies or sign-ins, and SHALL send nothing except to the office on the
owner's own computer.

#### Scenario: Nothing Muse shows is sent
- **WHEN** Muse works on a task in Edge
- **THEN** the notes carry no site address, page title, page text or message, only the task's random label

### Requirement: The Muse helper never gets in the way
The Muse helper SHALL never change, click, read or block anything in Muse or any page, and SHALL carry on
silently when the office is closed, slow or refusing notes, giving up on a note within half a second.

#### Scenario: The office is closed while Muse works
- **WHEN** the office is not running and the owner uses Muse in Edge
- **THEN** Muse works exactly as before and the owner sees no error

#### Scenario: Muse's own approvals are untouched
- **WHEN** Muse asks the owner to approve a purchase or a step
- **THEN** the owner answers in Muse as before, and the helper neither sees nor answers it

### Requirement: Connecting Muse is one key, one install
Connecting Muse SHALL be: one command that prints the Muse helper's key and where the helper is, and one-time
adding of the helper to Edge with that key pasted in. Removing the helper from Edge, or one command that
replaces the Muse key, SHALL disconnect it.

#### Scenario: Connecting shows what it needs
- **WHEN** the owner runs the Muse connect command
- **THEN** it shows the Muse key, the folder to load in Edge, and the exact steps, and changes nothing in Claude
  Code's or Codex's connection

#### Scenario: Turning Muse off
- **WHEN** the owner runs the Muse disconnect command
- **THEN** the old Muse key stops working at once and every Muse teammate becomes free
