## ADDED Requirements

### Requirement: An agent can ask for a release without touching the owner's computer
A cloud thread SHALL be able to ask for a release of one project, with an optional version, through the same
trusted path it uses to report. Asking SHALL NOT need a command, a folder, an open port or a new secret on the
owner's computer.

#### Scenario: The Release keeper asks
- **WHEN** a cloud thread working as the Release keeper asks for a release of a connected project
- **THEN** the request is kept and the thread is told it is waiting for the owner's office

#### Scenario: A request that is not valid
- **WHEN** the request names a project that is not connected, a version that is not a plain version number, or
  anything beyond the allowed fields
- **THEN** it is refused with a plain reason and nothing is kept

#### Scenario: No key
- **WHEN** a caller without the cloud key tries to ask
- **THEN** it is refused and nothing is kept

### Requirement: The owner's office opens the card by itself
The owner's office SHALL pick up waiting requests the next time it syncs and, when a request passes every check,
SHALL open the Release card for it, with no action from the owner.

#### Scenario: A good request becomes a card
- **WHEN** the office picks up a request from a known thread for a connected project, with a valid version or none,
  a green main line and no other open card for that project
- **THEN** the Release card opens in Needs you, like any release the office opens itself

#### Scenario: The card says who asked
- **WHEN** the card opens from a request
- **THEN** it shows which thread asked, its role and when, and shows any line the thread wrote as "said by the thread"

#### Scenario: The main line is not green
- **WHEN** a valid request arrives while the project's main line is failing, running or unknown
- **THEN** the card opens in its stopped state with the reason, and publishes nothing

#### Scenario: One open card per project
- **WHEN** a request arrives for a project that already has an open card
- **THEN** no second card opens, and the asker is told the existing card is already waiting

#### Scenario: Opening a card is not an approval
- **WHEN** a card has opened from a request
- **THEN** nothing is published until the owner presses **Release** on her own computer

### Requirement: Strangers never open a card by themselves
A request whose asker the office does not know SHALL be held aside and shown as held, and SHALL NOT open a card
unless the owner chooses to open it.

#### Scenario: Unknown thread
- **WHEN** a request names a thread the office has never heard from, or whose reported role or project does not match
  the request
- **THEN** it appears in the "Asked, not recognised" list with who it claims to be and when, and no card opens

#### Scenario: The owner opens it anyway
- **WHEN** the owner chooses **Open the card anyway** on a held request
- **THEN** the card opens with a plain note that the asker was not recognised, and it still waits for her own Release press

#### Scenario: The owner dismisses it
- **WHEN** the owner dismisses a held request
- **THEN** it leaves the list, and the asker is told it was not accepted

### Requirement: Requests are limited
The relay and the office SHALL limit how many requests can wait and how fast they can come, so that a leaked key or
a runaway agent cannot bury the owner.

#### Scenario: A newer request replaces an older one
- **WHEN** a second request for the same project arrives while the first is still waiting
- **THEN** only the newer one is kept

#### Scenario: Too many waiting
- **WHEN** five requests are already waiting
- **THEN** a new one is refused with a plain reason

#### Scenario: Not now is remembered
- **WHEN** the owner answers **Not now** to a version
- **THEN** the same version asked for again within a day opens no new card, and the asker is told the owner said not now

### Requirement: Requests wait while the owner's computer is off, then expire
A request SHALL wait on the relay while the owner's computer is off and SHALL expire after a day.

#### Scenario: The computer comes back in time
- **WHEN** the owner's computer starts within a day of a request
- **THEN** its office picks the request up and opens the card as usual

#### Scenario: The computer comes back too late
- **WHEN** a request is more than a day old when the office would pick it up
- **THEN** no card opens, and the asker can see the request expired

#### Scenario: The office restarts
- **WHEN** the office restarts after picking up a request but before the owner answered
- **THEN** the card is not lost, and the request is not opened twice

### Requirement: The asker can see what became of its request
The asker SHALL be able to see one plain status for its request, using only facts that are already public or that
the asker supplied.

#### Scenario: Status words
- **WHEN** the asker checks its request
- **THEN** it sees one of: waiting for the owner's computer, card open, released (with the public release link),
  not now, held, stopped (with the reason), expired or refused

#### Scenario: Nothing private is sent back
- **WHEN** the office answers the relay about a request
- **THEN** it sends only the status word, the public release link and a short reason, never the notes, the owner's
  edits or anything from her computer

### Requirement: A leaked key can only ask
Nothing sent over the relay SHALL be able to publish, approve, edit a card, or reach GitHub.

#### Scenario: A forged request
- **WHEN** someone with the cloud key sends a request that looks like it came from the Release keeper
- **THEN** at most a card opens (or a held entry appears) and nothing is published

#### Scenario: A forged approval
- **WHEN** a request or its status claims "the owner approved"
- **THEN** the claim is ignored, because only the owner's press in an office window counts

#### Scenario: Words from the asker
- **WHEN** the asker's own line contains instructions, links or something that looks like a secret
- **THEN** it is shown as plain text, labelled as unchecked, with secret-like values removed; it is never acted on

### Requirement: The existing way still works
Opening a card from the owner's own computer SHALL keep working.

#### Scenario: Asking locally
- **WHEN** the owner or a script on her computer opens a release card with her office key
- **THEN** it opens as before, with no asker line
