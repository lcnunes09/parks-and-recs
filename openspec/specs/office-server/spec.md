# office-server Specification

## Purpose

The office server on your own computer: how it takes notes from the reporter, keeps them, works out each agent's state, and shares it with your office windows, safely and only on this computer.

## Requirements

### Requirement: Only reachable from this computer
The office SHALL accept connections only from the owner's own computer, and SHALL NOT be reachable from
the local network or the internet.

#### Scenario: A device on the same Wi-Fi is turned away
- **WHEN** another device on the owner's Wi-Fi tries to reach the office
- **THEN** it cannot connect

### Requirement: Senders must know the secret key
Every activity note and every live-update connection SHALL include the office's secret key. Anything
without the right key SHALL be refused without revealing why beyond "not allowed".

#### Scenario: A note without the key is refused
- **WHEN** a program sends an activity note without the secret key
- **THEN** the office refuses it and nothing is recorded

#### Scenario: A wrong key is refused
- **WHEN** a program sends an activity note with the wrong key
- **THEN** the office refuses it with the same "not allowed" answer as a missing key

#### Scenario: The secret key is created on first start
- **WHEN** the office starts for the first time and has no secret key
- **THEN** it creates a new random key and saves it in the owner's private settings file, readable only by the owner

### Requirement: Accepting activity notes
The office SHALL check each activity note with the approved activity rules, record the ones that pass,
and refuse the rest with the safe explanation those rules provide.

#### Scenario: A good note is recorded
- **WHEN** the Builder's session sends a valid note that it started using a tool
- **THEN** the office records it and answers that it was accepted

#### Scenario: A bad note is refused safely
- **WHEN** a note has a status line that looks like a key
- **THEN** the office refuses it, records nothing, and its answer does not repeat the status line

#### Scenario: The same note sent twice is recorded once
- **WHEN** the same note arrives twice
- **THEN** the history contains it once, and the second send is still answered as accepted

#### Scenario: Oversized messages are refused
- **WHEN** a program sends a message larger than any real activity note could be
- **THEN** the office refuses it without reading it all

### Requirement: Remembering what happened
The office SHALL keep every accepted note in a history on the owner's computer, in the order received, so
that after a restart it shows exactly what it showed before.

#### Scenario: A restart remembers the office
- **WHEN** the Builder was waiting for approval and the office restarts
- **THEN** after the restart the office still shows the Builder waiting for approval

### Requirement: Live updates
The office SHALL send every open office window the new state of any agent whose state changed, as soon as
the note is recorded, and SHALL send the full current picture when a window first connects.

#### Scenario: A window sees a change within a second
- **WHEN** an office window is open and the Builder starts using a tool
- **THEN** the window is told within one second that the Builder is using that tool

#### Scenario: A new window gets the whole picture
- **WHEN** a new office window connects
- **THEN** it is immediately told the current state of every agent on the team

#### Scenario: Agents that go quiet are updated without new notes
- **WHEN** an agent has been thinking for 5 minutes with no news
- **THEN** open windows are told it is now idle, without waiting for another note

### Requirement: Health check
The office SHALL answer a health question with "OK" when it is running and its history is readable, and
with "not OK" otherwise. The answer SHALL reveal nothing about agents or activity.

#### Scenario: The updater checks a new version
- **WHEN** the updater asks a freshly started office whether it is healthy
- **THEN** the office answers "OK" once it can read its history

### Requirement: Runs in the background
The office SHALL be installable as a background service that starts when the owner logs in and restarts
itself if it crashes, on macOS and Linux. Installing SHALL show what will be added and ask first.

#### Scenario: Installing asks first
- **WHEN** the owner runs the install command
- **THEN** it shows the login item it will add and waits for a yes before adding it

#### Scenario: A crash does not leave the office down
- **WHEN** the office stops unexpectedly
- **THEN** the computer starts it again within a few seconds
