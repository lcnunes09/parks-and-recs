# Spec Delta

## ADDED Requirements

### Requirement: The owner creates and edits agents on Details
The Details view SHALL offer **New agent** beside the view switch and an editor for every agent, one agent at a time,
in the agent's pop-up (a bottom sheet on a phone). The editor fields SHALL be, in order: Name, Short line,
Description, Rules, Model, Recommended for, and Share with all projects, with live character counts.

#### Scenario: Create
- **WHEN** the owner presses New agent, fills the fields and saves
- **THEN** the agent is in the list at version 1 and no approval card is made

#### Scenario: Rules in one box
- **WHEN** the owner edits the Rules
- **THEN** one text box has an **Add the four headings** button (Role, Mission, Core directives, Workflow) and a size
  count (n KB / 8 KB), and pasting a real agent file works

#### Scenario: Save is off
- **WHEN** the owner opens the editor and changes nothing
- **THEN** Save is off

#### Scenario: Save and cancel
- **WHEN** the owner changes something
- **THEN** Save reads "Save as version N", Cancel discards, and **Use the default** shows only for agents with
  shipped words

#### Scenario: A refused save
- **WHEN** the description is 241 characters
- **THEN** the page says "Too long. 240 characters at most." and the text stays in the field

### Requirement: Each agent card shows version and state
Each agent card SHALL show the short line, a version chip (for example "v4"), a mark (Default, Edited by you, or From
the retrospective), "Shared" or "Only here", and "Recommended for n projects" when set. A grey line "A newer default
exists" and a blue chip "1 suggestion" SHALL appear only when true, and neither SHALL be counted anywhere else.

#### Scenario: A card
- **WHEN** the owner has edited the Builder to version 4 and shared it
- **THEN** its card shows the short line, "v4", "Edited by you" and "Shared"

#### Scenario: Nothing extra when not true
- **WHEN** an agent has no newer default and no suggestion
- **THEN** its card shows neither the grey line nor the blue chip

### Requirement: The pop-up reads in a fixed order
The pop-up header SHALL read the version, the mark and when it changed (for example "v4 · Edited by you · Today
09:12"). Its body SHALL read, in order: In one line, Description, Rules (in four parts), Library, Suggestions, Facts.
Its foot SHALL hold Edit, History and Close.

#### Scenario: The note under Rules
- **WHEN** the owner reads the Rules
- **THEN** a line says "Threads that start from now on will read this version. A thread follows an agent only if it
  reads the library address."

### Requirement: The library address is on Details
Details SHALL show a quiet strip at the top with the library address, **Copy** and **Replace address**. Replace SHALL
ask first and say that the old address stops working at once and that every cloud project must paste the new line.

#### Scenario: Copy
- **WHEN** the owner presses Copy
- **THEN** the address is on the clipboard and the strip says so

### Requirement: Model, sharing and recommendations are set in the editor
The Model field SHALL default to Sonnet 5.5 and show a note for costlier models. **Share with all projects** SHALL be
a switch, on for a new agent. **Recommended for** SHALL list the projects the office knows as removable chips plus
an add menu. A read-only **What a thread reads** preview SHALL show the list and one agent's text for a chosen project.

#### Scenario: A costlier model
- **WHEN** the owner picks Opus or Fable for an agent
- **THEN** the field says "Needs your OK each time it is used" (the model rule itself is enforced elsewhere)

#### Scenario: The sharing warning
- **WHEN** the owner sees the Share switch
- **THEN** it says "Anyone with the library address can read this. Keep private details out."

#### Scenario: Recommending
- **WHEN** the owner adds a project in Recommended for
- **THEN** it appears as a chip and the card says "Recommended for 1 project"

### Requirement: History compares and restores without asking
History SHALL list the latest twenty versions; each line SHALL show the version, the source (Default, Edited by you,
Accepted from the retrospective, or Restored from a version), the date, **Compare** and **Restore**. Compare SHALL
show removed and added lines against the current version. Restore SHALL make the next version at once, with no
confirmation, and say "Saved as version N with version M's words".

#### Scenario: Compare
- **WHEN** the owner presses Compare on version 2 of an agent now at version 4
- **THEN** the lines removed and added since version 2 are shown

#### Scenario: Restore
- **WHEN** the owner presses Restore on version 2 of an agent at version 4
- **THEN** the agent is version 5 and the page says "Saved as version 5 with version 2's words"

### Requirement: Rows say which version a thread ran
A thread's row and a Board entry SHALL show one quiet line "Agent: name · reported vN" for a thread that named an
agent, labelled as reported. When the library has a newer version, the line SHALL add "vM is newer". It SHALL show
nothing when no agent was named, and SHALL never be an alert, never appear in Needs you and never be counted.

#### Scenario: Newer version
- **WHEN** a thread reported version 3 and the library is at 5
- **THEN** its row says "Agent: iOS builder · reported v3" with a quiet note that v5 is newer

#### Scenario: No report
- **WHEN** a thread names no agent
- **THEN** the row shows nothing extra

### Requirement: Connections gives the owner's copy with the library line
The Connections card's copy for a cloud project SHALL hold the rules block with its guide version and then the line
"Agent library: address". Each row SHALL say "Rules v6 of 7" and "Library line missing" until the owner marks the
project as pasted. A line below SHALL say that each cloud project pastes this once.

#### Scenario: Copy
- **WHEN** the owner copies the rules for a cloud project
- **THEN** the copy has the library line and the current guide version

#### Scenario: Not yet pasted
- **WHEN** a project's rules are older than the current version
- **THEN** its row says "Rules v6 of 7" and "Library line missing"

## REMOVED Requirements

### Requirement: Ask for a specific teammate
**Reason**: Threads start working without waiting, so an approval card changes nothing and makes the owner say the same thing twice.
**Migration**: None; never built. The owner creates agents on Details.
