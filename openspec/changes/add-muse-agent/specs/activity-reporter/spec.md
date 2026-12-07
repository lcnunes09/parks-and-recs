## ADDED Requirements

### Requirement: The Muse helper sees only that Muse is there and busy
The office's Muse helper in the owner's browser SHALL notice only: that a Muse page is open, that Muse is doing
a task in tabs it opened, and that Muse has gone quiet. It SHALL NOT read page text, the owner's or Muse's
messages, the addresses or titles of any tab that is not a Muse page, form contents, cookies or sign-ins, and
it SHALL send nothing except to the office on the owner's own computer.

#### Scenario: Opening Muse sits the teammate down
- **WHEN** the owner opens Muse in Edge
- **THEN** the office receives a note that the Muse teammate started, with no project and no text

#### Scenario: A Muse task shows as working
- **WHEN** Muse opens its own tabs to do a task for the owner
- **THEN** the office receives a note that the Muse teammate is working in the browser

#### Scenario: Muse goes quiet
- **WHEN** Muse's task tabs close, or no Muse page has been used for 10 minutes, or the owner closes Muse
- **THEN** the office receives a note that the Muse teammate finished, and the teammate later goes back to office life

#### Scenario: Other browsing is never reported
- **WHEN** the owner browses other sites in Edge, including in tabs next to Muse
- **THEN** nothing about those tabs is sent, not even that they exist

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
- **THEN** the old Muse key stops working at once and the Muse teammate shows as away
