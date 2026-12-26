# Spec Delta

## ADDED Requirements

### Requirement: A project carries one permanent line that fetches the rules
The guide SHALL give every project one line to keep in its instructions. The line SHALL tell a thread to run the
reporter's rules command at the start of every thread and follow what it prints, and to carry on with the fixed rules
in the line itself if the command is missing or fails. The line SHALL hold no address and no key, and SHALL be the same
for every project and every rules change.

#### Scenario: The line never changes
- **WHEN** the rules change and the guide version rises
- **THEN** the line a project already carries is still correct and nothing needs pasting again

#### Scenario: No address, no key
- **WHEN** the line is read in the public guide, a pull request or a project's instructions
- **THEN** it holds no network address, key or library address

#### Scenario: The line arrives without pasting
- **WHEN** a cloud environment starts with the office's setup
- **THEN** the line is already in that computer's instructions and no project pastes anything

#### Scenario: The command is missing
- **WHEN** a thread starts where the reporter is not installed
- **THEN** it follows the fixed rules in the line and tells the owner once that this project is not connected

### Requirement: The only manual step is named
The guide SHALL name the single step that can remain manual and nothing else: for a project with no repository, adding
the cloud setup line to its environment once (already done for any environment the office can see), or, only where
cloud threads do not read the placed line, pasting the one permanent line once. It SHALL say nothing needs repeating
when rules change.

#### Scenario: A project with no repository
- **WHEN** the owner reads the guide for such a project
- **THEN** it names that one step and says no other step exists

#### Scenario: A rules change
- **WHEN** the rules change
- **THEN** the guide says no step is needed in any project

### Requirement: The safest rules stay in the line itself
The line SHALL itself state the rules that must hold even if the fetched text is missing, wrong or ignored: never
merge, never delete data or add a dependency without the owner's sign-off, never include keys, tokens or other secrets,
write pull requests, commits, code and specs in neutral product language, and keep every approval gate. Fetched text
SHALL NOT be able to loosen any of them.

#### Scenario: Rules cannot be fetched
- **WHEN** the fetch fails or the check fails
- **THEN** the thread still never merges, never includes a secret and still waits at every approval gate

#### Scenario: Fetched text tries to loosen a fixed rule
- **WHEN** fetched rules say a thread may merge
- **THEN** the line's own rule wins and the thread does not merge

### Requirement: The fetched rules are the one list of rules
The text the command prints SHALL come from the same single list of standing rules that the guide and the computer's
copy use, and SHALL keep today's line limit. The guide version SHALL rise to 9 with a change-list entry saying that
projects now carry one line, and what a project does about it (swap its old block for the line, once).

#### Scenario: One source
- **WHEN** a rule is changed in the one list
- **THEN** the guide, the computer's copy and what the command prints all show the change

#### Scenario: A project is on the old block
- **WHEN** a project still carries the old pasted block
- **THEN** the change list says to replace it with the line, and the project keeps working on the block until then

#### Scenario: The fetched text still fits
- **WHEN** the fetched rules are counted
- **THEN** there are no more lines than the limit before this change
