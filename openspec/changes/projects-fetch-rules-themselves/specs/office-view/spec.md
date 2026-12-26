# Spec Delta

## ADDED Requirements

### Requirement: Connections says which rules each project reads
For every project the office knows, the Connections card SHALL say one of: "Reading rules vN" when the project read
the current version, "Rules vN, M behind" when it read an older one, or "Not read yet" when threads from the project
have reported but none has read the rules. The words SHALL say these are reports from threads, not proof.

#### Scenario: Current
- **WHEN** a project's threads read the current rules version
- **THEN** its row says "Reading rules v9"

#### Scenario: Behind
- **WHEN** a project last read version 7 and the current one is 9
- **THEN** its row says "Rules v7, 2 behind" and what to do (usually nothing: a new thread reads the newest rules)

#### Scenario: Never read
- **WHEN** a project has reported threads but none has read the rules
- **THEN** its row says "Not read yet" with the one step left

### Requirement: A thread's row says when its project is behind
A thread's row SHALL show a quiet note only when the rules its project read are older than the current version. It
SHALL show nothing when the project is current or has not read the rules.

#### Scenario: Behind
- **WHEN** a thread's project last read an older rules version
- **THEN** its row carries a quiet "rules behind" note

#### Scenario: Current
- **WHEN** the project is current
- **THEN** the row shows nothing extra

### Requirement: The card names the one step left, and only that
Beside a project that is not reading the rules, the Connections card SHALL name the one step left: for a project with
no repository, adding the cloud setup line to its environment (with a Copy button for that line), or, only when the
placed line is not read, pasting the permanent line once (with a Copy button). It SHALL NOT offer a step for a
project with a repository beyond "a pull request is waiting for you" when one exists, and SHALL NOT claim a project
is set up until a thread has read the rules.

#### Scenario: Repo-less project
- **WHEN** a project with no repository has not read the rules
- **THEN** its row names the one step and offers Copy for it

#### Scenario: Repository project
- **WHEN** a repository project has not read the rules and its pull request is open
- **THEN** its row says a pull request waits for the owner to merge

#### Scenario: Not set up yet
- **WHEN** no thread of a project has read the rules
- **THEN** the row does not say the project is set up
