# Spec Delta

## ADDED Requirements

### Requirement: Answered and quiet rows without a pull request leave after 45 minutes
A row that has an answer for the owner, or is quiet, and has no pull request, SHALL move to the Archive when its
thread has sent no news for 45 minutes. A row that waits on the owner (a question, an approval or a permission
prompt) SHALL keep today's 4 hours. A row that has a pull request SHALL be settled by that pull request, not by
quiet time.

#### Scenario: A closed thread with an answer
- **WHEN** a thread's row says "Has an answer for you", it has no pull request, and 45 minutes pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 45 minutes"

#### Scenario: A quiet row
- **WHEN** a row is "Quiet", has no pull request, and 45 minutes pass with no news
- **THEN** the row moves to the Archive

#### Scenario: A question is not rushed
- **WHEN** a row asks the owner a question and 3 hours pass with no news
- **THEN** the row stays at home, and it moves only after 4 hours

#### Scenario: A pull request still decides
- **WHEN** a quiet row has an open pull request and 2 hours pass
- **THEN** the row stays at home until the pull request merges or closes

#### Scenario: Speaking again brings it home
- **WHEN** an archived row's thread sends news
- **THEN** the row is home again, as for any archived row

### Requirement: An old pull request is looked up directly
When a row points to a pull request that is not among the ones the office reads in bulk, the office SHALL ask for
that pull request on its own, read-only. A pull request found merged or closed SHALL end the row like any ended pull
request. A pull request that cannot be read SHALL make no claim: the row stays as it is.

#### Scenario: A merged pull request that fell out of the newest ones
- **WHEN** a row shows a pull request merged days ago and it is not among the newest 100 of its repository
- **THEN** the office looks it up, finds it merged, and the row moves to the Archive as "Pull request merged"

#### Scenario: GitHub cannot say
- **WHEN** the look-up is refused or fails
- **THEN** the row stays and shows no health status for that pull request, and no row is archived by guessing

#### Scenario: A reasonable number of looks
- **WHEN** many rows point to old pull requests
- **THEN** the office looks up a limited number each reading and answers the rest in later readings, never sending
  titles, text or code of any pull request anywhere

### Requirement: Quiet time is counted from a thread's own news
The time a row has been quiet SHALL be counted from the last note of that row's own thread, never from another
thread of the same teammate or project.

#### Scenario: Another thread keeps talking
- **WHEN** a Spec writer row has been silent for an hour while another Spec writer thread sends notes
- **THEN** the silent row counts one hour of quiet and is archived by the quiet rule above
