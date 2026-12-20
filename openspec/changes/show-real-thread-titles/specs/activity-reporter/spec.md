# Spec Delta

## ADDED Requirements

### Requirement: A thread's title is read from every available source, in order
The reporter SHALL give a thread the first plain title it finds in this order: the title the platform passes with the
note; the `Thread title:` line of the first message; a title recorded in the thread's own session log (newest wins).
A title SHALL be one line of at most 80 plain characters, and a later source SHALL NOT replace an earlier one. A branch
name or the first words of a prompt SHALL NOT be used as a title.

#### Scenario: Title passed with the note
- **WHEN** a note carries the thread's title
- **THEN** that title is sent

#### Scenario: Wrapped first message
- **WHEN** the note has no title and the thread's first message states `Thread title: "Builder: Fix export"`
- **THEN** "Builder: Fix export" is sent

#### Scenario: Title only in the session log
- **WHEN** a thread of a project without the wrapper reports no title and its session log records the name the app gave it
- **THEN** that name is sent from the next note on

#### Scenario: Renamed later
- **WHEN** the log records a newer name for a thread that was already titled from the log
- **THEN** the newer name is sent

#### Scenario: Nothing usable
- **WHEN** no source gives a plain one-line title
- **THEN** no title is sent and none is invented

### Requirement: The log is searched again until a title is found
For a thread with no title yet, the reporter SHALL look at the thread's session log on later notes until a title is
found, reading only a size-capped start and end of the log. Once a title is found from the log, the reporter SHALL stop
looking until the log changes the name. The once-only look for the role SHALL stay as it is.

#### Scenario: Title arrives after the first turn
- **WHEN** the log gets the thread's name only after its first reply
- **THEN** a later note carries that name

#### Scenario: Large log
- **WHEN** a log is far larger than the size cap
- **THEN** only its start and its end are read

### Requirement: Looking for a title sends nothing else
Only the title itself SHALL leave the computer or cloud environment; the log's other text, and any line that is not a
plain title, SHALL never be sent.

#### Scenario: Long log
- **WHEN** a log holds messages, commands and file text around its title
- **THEN** only the title is sent
