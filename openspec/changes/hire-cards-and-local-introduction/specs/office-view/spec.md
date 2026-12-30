## ADDED Requirements

### Requirement: Hire card in Needs you
Waiting agent introductions SHALL appear in the Needs you area as orange rows in the "New teammates" group.
Each row SHALL show the agent's name, short job summary, and a single "Review and hire" button that opens the
Hire card. The Hire card SHALL show the proposed name, job, where it runs, model, project, and any claimed
permissions — each labelled as the creator's words — and SHALL let the owner rename the agent, press **Hire**,
or press **Decline**.

#### Scenario: Reviewing a waiting introduction
- **WHEN** an introduction is waiting and the owner clicks "Review and hire" in Needs you
- **THEN** the Hire card opens showing the proposed name, job, where it runs, model, project, and creator's words, with Hire, Decline, and a rename control

#### Scenario: Renaming before hiring
- **WHEN** the owner types a new unused name on the Hire card and saves or hires
- **THEN** the agent joins the office under the owner's chosen name

#### Scenario: Name already taken on rename
- **WHEN** the owner enters a name already used by another teammate or hired agent
- **THEN** the Hire card refuses the rename and says that name is already taken

#### Scenario: Model needing extra approval
- **WHEN** a waiting introduction names a bigger model that needs the owner's OK
- **THEN** the Hire card's Hire button clearly says that hiring also approves that model

#### Scenario: Declining a request
- **WHEN** the owner presses Decline on the Hire card
- **THEN** the card closes, the waiting row disappears from Needs you, and no character is added to the office

### Requirement: New mark for newly hired teammates
A hired teammate that has not yet sent a real report SHALL sit at its desk with a clear **New** mark and a
"New, has not reported yet" message on its card. It SHALL NOT be shown as working, healthy, late, or failed
until its first real note arrives.

#### Scenario: Newly hired teammate before first report
- **WHEN** the owner approves a Hire card for an agent that has not sent any notes yet
- **THEN** the teammate appears at its desk with a New mark and its card says "New, has not reported yet"

#### Scenario: First real report clears the new mark
- **WHEN** the newly hired teammate sends its first real activity note
- **THEN** the New mark is cleared and the teammate displays normal live status like any other teammate

### Requirement: Let go button on hired teammates' cards
Every hired teammate's card SHALL include a **Let go** button. Pressing **Let go** SHALL ask for one
confirmation that plainly says the real task keeps running until the owner pauses or deletes it where it was
created. Confirming SHALL remove the teammate from the office and free its desk while keeping its past notes
in history.

#### Scenario: Confirming Let go
- **WHEN** the owner opens a hired teammate's card, presses Let go, and confirms
- **THEN** the teammate leaves the office floor and Team list, its desk becomes free, and its past notes remain in history

#### Scenario: Cancelling Let go
- **WHEN** the owner opens a hired teammate's card, presses Let go, and cancels the confirmation
- **THEN** the teammate stays at its desk with no changes

#### Scenario: Built-in team member has no Let go button
- **WHEN** the owner opens the card of a teammate from the fixed team roster
- **THEN** no Let go button is shown

### Requirement: Every browser and computer sees the same hire state live
Any change to waiting requests, hired teammates, renames, or retirements SHALL update live across every
browser window watching the office and across other computers connected to the same office.

#### Scenario: Two browser windows watch the same office
- **WHEN** two browser windows are open to the office and a local project introduces a new agent
- **THEN** both windows show the waiting request in Needs you without refreshing the page

#### Scenario: Owner hires in one window
- **WHEN** the owner presses Hire in one browser window
- **THEN** the waiting row disappears and the new teammate appears at its desk in the other browser window without refreshing

#### Scenario: Owner lets a teammate go in one window
- **WHEN** the owner confirms Let go in one browser window
- **THEN** the teammate leaves both windows and its desk becomes free in both without refreshing

#### Scenario: Reopening a window after changes
- **WHEN** a browser window connects after an introduction or hire happened
- **THEN** it immediately shows the current waiting list and hired teammates
