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
- **THEN** its row says "Not read yet" and offers the line to paste, or the repository request when it has a repository

### Requirement: A thread's row says when its project is behind
A thread's row SHALL show a quiet note only when the rules its project read are older than the current version. It
SHALL show nothing when the project is current or has not read the rules.

#### Scenario: Behind
- **WHEN** a thread's project last read an older rules version
- **THEN** its row carries a quiet "rules behind" note

#### Scenario: Current
- **WHEN** the project is current
- **THEN** the row shows nothing extra

### Requirement: A project with a repository can add the line itself
For a project with a repository, the Connections row SHALL offer a ready request, copied in one tap, that tells any
thread of that project to open a pull request adding a short Parks & Recs section with the permanent line to the
repository's own instructions file. The request SHALL say the thread never merges it, never overwrites existing text
(it adds a section and reports any difference), and holds no address or key.

#### Scenario: Copy the request
- **WHEN** the owner taps Copy on a repository project's row
- **THEN** the request is copied and the row says where to paste it: into a thread of that project

#### Scenario: The pull request
- **WHEN** a thread acts on the request
- **THEN** it opens one small pull request adding the section and waits for the owner to merge it

#### Scenario: No repository
- **WHEN** a project has no repository
- **THEN** the row offers the line itself to paste once, and says it never needs pasting again

### Requirement: The card says what still needs the owner
Beside each project that is not yet reading the rules, the Connections card SHALL name the one step left (paste the
line once, or merge the pull request) and SHALL NOT claim the project is set up until a thread has read the rules.

#### Scenario: Not set up yet
- **WHEN** no thread of a project has read the rules
- **THEN** the row says "One step left" with the step, and does not say the project is set up
