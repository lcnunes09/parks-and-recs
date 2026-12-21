## MODIFIED Requirements

### Requirement: An update refreshes a rules block that is already there
When the owner updates the office, a computer whose personal instructions already hold the rules block SHALL get the
current rules in that block, in place, with no extra question. Her own lines SHALL stay exactly as they were, a backup
SHALL be kept, a computer without the block SHALL NOT be given one, and a damaged block SHALL be left untouched with a
plain note. When the refresh changes the block, the update SHALL say in one line that the rules were refreshed and how
many lines were added.

#### Scenario: An older block
- **WHEN** the owner updates and her block holds an earlier version of the rules
- **THEN** the block shows the current rules, including the five lean habits, every line outside it is unchanged, there is still only one block, and the update says "Refreshed the standing rules (5 lines added)."

#### Scenario: No block
- **WHEN** the owner updates on a computer where she never added the block
- **THEN** no block is added

#### Scenario: Already current
- **WHEN** the owner updates and the block already matches the current rules
- **THEN** the file is not rewritten and nothing is said about the rules

#### Scenario: A damaged block
- **WHEN** only one of the two markers can be found during an update
- **THEN** the file is left as it is and the update says "The managed block in your personal Claude instructions is incomplete, so it was left untouched."

#### Scenario: Disconnected computers
- **WHEN** she disconnected Claude from the office on a computer
- **THEN** an update does not add or refresh the block there
