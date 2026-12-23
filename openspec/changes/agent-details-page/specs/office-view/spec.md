# Spec Delta

## ADDED Requirements

### Requirement: The Board has a Details view of every teammate
The Board SHALL offer a third view, **Details**, beside Threads and Teammates. It SHALL list every teammate once,
in team order: the work roles, standing agents, outside-tool teammates and hired teammates. Each entry SHALL show
the portrait, personal name, job, where it runs, the model where known, the description, and where the
description came from (the default, its creator, or the owner). Extra teammates SHALL NOT have entries of their own.

#### Scenario: Reading the team
- **WHEN** the owner opens Board and chooses Details
- **THEN** every teammate appears once with its description and the source of that description

#### Scenario: Extras
- **WHEN** an extra teammate is working for a busy role
- **THEN** the page shows only the role's entry

### Requirement: The owner can edit any description
Each entry SHALL offer Edit. Only one entry SHALL be open for editing at a time. Save SHALL keep the owner's words
for that teammate. **Use the default** SHALL appear where a shipped description exists and SHALL return to it.
Text that is too long, or looks like a secret, SHALL be refused with a plain message that does not repeat it.

#### Scenario: Saving an edit
- **WHEN** the owner edits a description and presses Save
- **THEN** the entry shows the new words marked "Edited by you" in every open window

#### Scenario: Going back
- **WHEN** the owner presses Use the default on an edited role
- **THEN** the shipped words return and the mark reads "Default"

#### Scenario: Refused text
- **WHEN** the text is over the limit
- **THEN** nothing is saved and a message says it is too long

### Requirement: A missing description is calm
A teammate with no description SHALL show "No description yet" and an Add choice. It SHALL NOT add to the Needs
you count, the lantern, the tab title or any sound.

#### Scenario: A hire without a description
- **WHEN** a hired teammate was introduced without a description
- **THEN** its entry shows "No description yet" and Add, and nothing else changes in the office
