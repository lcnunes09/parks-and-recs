## ADDED Requirements

### Requirement: The cloud setup line is pasted once and never changes again
The cloud setup line SHALL NOT change when the cloud reporter changes. Only a change of your relay's address, of
the signing identity (see the signed note requirement), or of the line's own method SHALL require a new line, and
each of those SHALL be announced as one named action.

#### Scenario: The reporter changes
- **WHEN** a new cloud reporter is published
- **THEN** the setup line you already pasted stays valid, and the update never asks you to paste again

#### Scenario: The line is the same on every computer
- **WHEN** you set up a second computer, or print the line on any computer that shares your relay
- **THEN** it shows the identical line

### Requirement: New cloud threads install the current reporter
When a cloud thread starts in an environment that has the line, it SHALL fetch the current reporter from your relay
and install it, so a reporter published today is used by cloud threads started after it.

#### Scenario: A new thread after a new reporter
- **WHEN** a cloud thread starts after a new reporter was published
- **THEN** it reports in using the new reporter

#### Scenario: The relay cannot be reached during setup
- **WHEN** the relay does not answer while the thread sets up
- **THEN** the thread starts normally without reporting, nothing is installed, and nothing it does is blocked

### Requirement: A reporter is trusted only after its signature is checked
A cloud thread SHALL install a reporter only when it carries a valid signature made by your computer, and that
matches the file's fingerprint. A reporter that fails any check SHALL NOT be installed or run.

#### Scenario: A genuine reporter
- **WHEN** the current reporter is signed by your computer and matches its fingerprint
- **THEN** it is installed

#### Scenario: A reporter that was changed or forged
- **WHEN** the file does not match the signed fingerprint, or the signature is missing or from someone else
- **THEN** nothing is installed, the thread starts normally, and the setup output says plainly why

#### Scenario: An older signed reporter is offered
- **WHEN** the relay offers a reporter older than one the thread already has
- **THEN** the older one is not installed

### Requirement: The signing key stays on your computer
The key that signs reporters SHALL be created on your computer, kept only there, and never sent to the relay,
printed, logged or committed. Only the public half appears in the setup line.

#### Scenario: First publish on a computer with no key
- **WHEN** a reporter is published and no signing key exists
- **THEN** one is created, and the office says that a new key was made and what that means for the setup line

#### Scenario: A second computer
- **WHEN** another of your computers publishes a reporter
- **THEN** it uses the same identity as the first one (the key travels only by a step you do yourself) or it says one
  clear action: the key has not been copied to this computer yet

### Requirement: Cloud threads keep their reporter current
A cloud thread that is already set up SHALL refresh its reporter at the start of each session when a newer
verified one exists, without delaying or blocking the session.

#### Scenario: The environment was prepared long ago
- **WHEN** a session starts in an environment whose saved setup holds an older reporter
- **THEN** it switches to the newer verified reporter for that session

#### Scenario: Refresh fails
- **WHEN** the refresh cannot reach the relay or fails a check
- **THEN** the session keeps the reporter it has and nothing is shown to the agent

### Requirement: Only fixed information is sent
Cloud threads SHALL send the same allow-listed information as before plus the version of the reporter that ran, and nothing about your words, code or files.

#### Scenario: A cloud thread reports in
- **WHEN** a cloud thread sends its first note
- **THEN** the note names which reporter version produced it, and no other new information
