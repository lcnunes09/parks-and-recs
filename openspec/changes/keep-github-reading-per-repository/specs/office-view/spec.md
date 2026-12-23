# Spec Delta

## ADDED Requirements

### Requirement: Each repository's reading stands on its own
The office SHALL track how reading goes for each repository separately. A repository that cannot be reached three
reads in a row SHALL be marked unreachable on its own, and the pull request chips, notes and ready entries of every
other repository SHALL stay. The whole reading SHALL be marked old only when every repository that is not refused is
unreachable. A repository the token cannot see SHALL be handled as before.

#### Scenario: One repository is down, another is fine
- **WHEN** one repository cannot be reached for three reads in a row and another is read fine
- **THEN** the reading stays connected, the fine repository keeps its chips, notes and ready entries, and the
  unreachable repository is marked as such on its own line

#### Scenario: A pull request of the unreachable repository
- **WHEN** a row points to an open pull request in the unreachable repository
- **THEN** it shows no status and says "Reading this pull request failed. The office will try again."

#### Scenario: It comes back
- **WHEN** the unreachable repository answers again
- **THEN** it is read fine again and its pull requests return to their chips and notes

#### Scenario: Every repository is down
- **WHEN** every repository that is not refused is unreachable
- **THEN** the whole reading is marked old, as before

### Requirement: The check command covers repositories heard from notes
`npm run office:github-repos -- status` SHALL check every repository the office reads, including those it heard of
from thread notes, and label them "from notes". It SHALL learn their names from the running office on this
computer, using names only. When the office is not running it SHALL say so and check the saved repositories only.

#### Scenario: A repository known only from notes
- **WHEN** a thread named a pull request in a repository that is neither the clone nor added
- **THEN** the status command checks it and prints its result like the others

#### Scenario: The office is not running
- **WHEN** the office cannot be reached
- **THEN** the command says repositories heard from notes are not listed and still checks the saved ones
