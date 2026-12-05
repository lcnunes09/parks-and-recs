# cloud-crew Specification

## Purpose

How Claude Code sessions in the cloud join the office as the Cloud crew: a small relay they post to, the keys that guard it, and how the office reads it to show them on the patio.

## Requirements

### Requirement: Cloud sessions report to your relay
A Claude Code session running in the cloud, in a repository you connected, SHALL send its activity notes to
your relay, with the same details and the same rules as notes from your computer. If the relay cannot be
reached, the session SHALL carry on and the note is dropped.

#### Scenario: A cloud thread starts working
- **WHEN** a cloud session in Parks & Recs starts using the "Edit" tool
- **THEN** the relay holds a note saying so, with no prompt, code or file name in it

#### Scenario: Relay down
- **WHEN** the relay cannot be reached
- **THEN** the cloud session's work is not slowed down or stopped

### Requirement: Only your keys get in
The relay SHALL accept notes only with the write key and hand them out only with the read key. A note that
breaks the activity rules SHALL be refused. The relay SHALL keep notes for at most 24 hours.

#### Scenario: Wrong key
- **WHEN** someone without the write key sends a note
- **THEN** the relay refuses it and says nothing more

#### Scenario: Old notes go
- **WHEN** a note is more than 24 hours old
- **THEN** the relay no longer holds it

### Requirement: Your office collects from the relay
When a relay is set up, the office SHALL collect new notes from it every few seconds and treat them like notes
from your computer, marked as running in the cloud. Without a relay, the office SHALL work as before. Your
computer SHALL NOT accept connections from the internet for this.

#### Scenario: Live within seconds
- **WHEN** a cloud session starts thinking
- **THEN** the office shows it within ten seconds

#### Scenario: No relay
- **WHEN** no relay is set up
- **THEN** the office starts and works as before, with no Cloud crew

### Requirement: The Cloud crew
Each active cloud session SHALL have a character in the Cloud crew corner, named after its session or
project, with an "In the cloud" card. A roster agent working in the cloud SHALL show at its own desk with an
"In the cloud" chip. A cloud session quiet for 30 minutes SHALL leave its Cloud crew desk.

#### Scenario: A thread on your phone
- **WHEN** you ask a cloud thread for something from the Claude app on your phone and it starts working
- **THEN** a Cloud crew member shows it thinking, then using tools, then Replied

#### Scenario: Gone quiet
- **WHEN** a cloud session has sent nothing for 30 minutes
- **THEN** its Cloud crew desk is empty
