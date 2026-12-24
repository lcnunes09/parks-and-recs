# Spec Delta

## ADDED Requirements

### Requirement: Every agent has a definition with rules
Every agent in the office SHALL have a name, a short line, a description and rules. The rules SHALL be written as a
role, a mission, core directives and a workflow. The eight work roles SHALL be in the library from the start with
their shipped words.

#### Scenario: A shipped role
- **WHEN** the owner opens the Reviewer
- **THEN** it shows a short line, a description and rules, marked "Default"

#### Scenario: A new agent
- **WHEN** the owner creates an agent and saves it
- **THEN** it appears in the library as version 1, marked "Edited by you", and it starts shared with all projects

### Requirement: Words are checked before they are kept
The name, short line, description and rules SHALL be plain text within fixed lengths, and the library SHALL hold at
most 40 agents. Text that looks like a secret, holds markup or is too long SHALL be refused with fixed words that
never repeat the text.

#### Scenario: The limits
- **WHEN** the owner saves an agent
- **THEN** the name is 1 to 40 characters, the short line 1 to 90, the description 1 to 240 and the rules up to 8 KB

#### Scenario: The refusal words
- **WHEN** a save is refused
- **THEN** the page says one of "Too long. 90 characters at most.", "Too long. 240 characters at most.",
  "Too long. 8 KB at most.", "That looks like a secret, so nothing was saved.",
  "Plain text only. Remove the markup and try again.", "Cannot be empty.", "Too long. 40 characters at most.",
  "Pick a Sonnet or Haiku model. Others need your OK first.", "Only known tools are allowed.",
  "The library holds 40 agents at most.", "Give the agent a name." or "A name cannot be changed here."

#### Scenario: A secret-looking line
- **WHEN** the owner saves rules that contain something that looks like a key
- **THEN** the save is refused with "That looks like a secret, so nothing was saved." and nothing is kept

#### Scenario: A short line that is too long
- **WHEN** the owner saves a short line of 91 characters
- **THEN** the save is refused with "Too long. 90 characters at most." and nothing is kept

#### Scenario: Pasting a real agent file
- **WHEN** the owner pastes rules within 8 KB that hold no secret or markup
- **THEN** they are kept as typed, whatever headings they use

### Requirement: Each real change is a new version
A save that changes the short line, description or rules SHALL make the next whole-number version. A save that
changes nothing SHALL NOT. Earlier versions SHALL be kept (the latest twenty) and any of them SHALL be restorable as
a new version. "Use the default" SHALL return the shipped words as a new version.

#### Scenario: Editing
- **WHEN** the owner edits version 3 and saves
- **THEN** the agent is version 4 and version 3 is still listed

#### Scenario: No change
- **WHEN** the owner presses Save without changing anything
- **THEN** the version does not change

#### Scenario: Restoring
- **WHEN** the owner restores version 2 of an agent now at version 4
- **THEN** the agent becomes version 5 with version 2's words, at once and without a confirmation, and the page says
  "Saved as version 5 with version 2's words"

### Requirement: A newer shipped default is offered, never applied
When the shipped words of an agent the owner has edited get newer, the office SHALL tell the owner calmly and offer
to compare; it SHALL NOT change the owner's version.

#### Scenario: A newer default
- **WHEN** a release ships newer words for an agent the owner edited
- **THEN** the agent's page says a newer default exists and the owner's words stay

### Requirement: Only the owner changes the library
Only the owner, from the office, SHALL create, edit, restore or remove an agent. No thread, note or introduction
SHALL be able to.

#### Scenario: An agent tries
- **WHEN** a note or introduction carries new rules for an existing agent
- **THEN** the library is unchanged

### Requirement: One address lets any project read the shared agents
The owner SHALL have one unlisted, read-only address for the library. It SHALL list the shared agents with their
short line and version, mark those recommended for the project that asks, and give the rules of one agent as plain
text with its version first. Agents the owner has not shared SHALL NOT be served.

#### Scenario: A project asks
- **WHEN** a thread of the project "Pocket game" reads the list
- **THEN** it sees the shared agents and which are recommended for "Pocket game"

#### Scenario: Not shared
- **WHEN** someone asks for an agent the owner has not shared
- **THEN** the answer is a plain "not found"

### Requirement: New agents start shared, with a plain warning
A new agent SHALL start shared with all projects. The switch SHALL carry the words "Anyone with the library address
can read this. Keep private details out." An agent that is not shared SHALL NOT be readable by any cloud thread.

#### Scenario: A new agent
- **WHEN** the owner creates an agent
- **THEN** sharing is on and the warning is next to the switch

#### Scenario: Switching off
- **WHEN** the owner turns sharing off for an agent
- **THEN** a cloud thread asking for it gets a plain "not found"

### Requirement: The address can be replaced and stays out of the public guide
The owner SHALL be able to replace the address, which stops the old one. The address SHALL be given to the owner's
cloud projects only through the Connections copy, never in the public guide.

#### Scenario: Replacing the address
- **WHEN** the owner replaces the address
- **THEN** the old address stops working and the Connections copy shows the new one

#### Scenario: Asking first
- **WHEN** the owner presses Replace address
- **THEN** a short confirmation says the old address stops working at once and every cloud project must paste the new
  line, and nothing changes until the owner confirms

### Requirement: An agent can be recommended for projects
The owner SHALL be able to mark which projects an agent is recommended for. A thread of such a project SHALL see
that recommendation when it reads the list.

#### Scenario: A ready-made agent
- **WHEN** the owner recommends "iOS builder" for the project "Pocket game"
- **THEN** a new thread in that project, reading the list, sees the iOS builder recommended

### Requirement: The library is honest about its limits
The office SHALL say plainly, where the owner edits, that a change reaches threads that start after it, and that a
thread follows an agent only if it reads the address.

#### Scenario: The note
- **WHEN** the owner saves an edit
- **THEN** the page says "Threads that start from now on will read this version"
