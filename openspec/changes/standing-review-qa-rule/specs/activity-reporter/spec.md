# Spec Delta

## ADDED Requirements

### Requirement: The standing rules include review and testing steps
For a project that has a build step, the standing rules SHALL tell sessions that after a Builder finishes a build, a
Reviewer checks the pull request and its findings are fixed before the owner hears about it; that before each
release, and after merges the owner will test by hand, a QA tester checks the main branch; that a quick fix still
gets a Reviewer; and that the coordinator starts these steps without being asked.

#### Scenario: A session reads the review and testing rules
- **WHEN** a session on this computer finishes a build for a project that has a build step, after the rules were added
- **THEN** its instructions tell it to start a Reviewer on the pull request before the owner is told

### Requirement: The rules are kept in one place
The standing rules SHALL exist as one list. The block on the owner's computer, the text the Connections card copies
for a cloud project, and the cloud guide SHALL all show that same list, so a change to the list changes all three.

#### Scenario: Editing the list once
- **WHEN** a rule is added to the list
- **THEN** the block, the card's copy and the cloud guide all show it

### Requirement: An update refreshes a rules block that is already there
When the owner updates the office, a computer whose personal instructions already hold the rules block SHALL get the
current rules in that block, in place. Her own lines SHALL stay exactly as they were, a backup SHALL be kept, a
computer without the block SHALL NOT be given one, and a damaged block SHALL be left untouched with a plain note.

#### Scenario: An older block
- **WHEN** the owner updates and her block holds an earlier version of the rules
- **THEN** the block shows the current rules and every line outside it is unchanged

#### Scenario: No block
- **WHEN** the owner updates on a computer where she never added the block
- **THEN** no block is added

#### Scenario: Already current
- **WHEN** the owner updates and the block already matches the current rules
- **THEN** the file is not rewritten

#### Scenario: A damaged block
- **WHEN** only one of the two markers can be found during an update
- **THEN** the file is left as it is and the update says so in one line

#### Scenario: Disconnected computers
- **WHEN** she disconnected Claude from the office on a computer
- **THEN** an update does not add or refresh the block there
