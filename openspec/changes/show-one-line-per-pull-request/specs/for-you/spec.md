# Spec Delta

## ADDED Requirements

### Requirement: Two open pull requests of one thread are one ask
A thread with two or more open pull requests SHALL make one ask on the owner's list, counted once in the header
count, the lantern and the tab count. Its words SHALL be "Look at these N pull requests", and "Show me" SHALL open the
newest open one. Each other pull request is one tap away on its own line.

#### Scenario: Two open
- **WHEN** a thread has two open pull requests the owner is to look at
- **THEN** her list has one row reading "Look at these 2 pull requests", and the count rises by one

#### Scenario: Show me
- **WHEN** the owner taps "Show me" on that row
- **THEN** the newest open pull request opens

#### Scenario: One open
- **WHEN** a thread has one open pull request to look at
- **THEN** its row reads as it does today

### Requirement: "Ready to merge" on her list needs every open line ready
On the owner's list, "Ready to merge" SHALL replace the status chips of a row only when it is true for every open
pull request of that thread. Otherwise each line SHALL keep its own chip and the ask SHALL keep its words.

#### Scenario: Both ready
- **WHEN** both open pull requests of a thread are ready
- **THEN** the list line reads "Ready to merge" and the chips are not repeated

#### Scenario: One needs an update
- **WHEN** one open pull request needs an update and the other is ready
- **THEN** the ask reads "Look at these 2 pull requests" and each line keeps its own chip
