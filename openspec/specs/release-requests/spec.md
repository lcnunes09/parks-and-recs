# release-requests Specification

## Purpose

How an agent in the cloud can ask for a release without touching the owner's computer: the owner's office opens the Release card, strangers are held, requests are limited and expire, and a request can only ask, never publish.

## Requirements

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
- **WHEN** the card opens from a request the office recognised
- **THEN** it has an "Asked by" section, before the version, showing the teammate who holds that thread and its role,
  a link to the thread, the thread's title, when it asked, and whether it asked for one version or for any version

#### Scenario: The card says how long the request waited
- **WHEN** a card opens from a request that waited more than five minutes for the owner's computer
- **THEN** the "Asked by" section also says how long it waited, in minutes and then hours, and a request that
  waited five minutes or less shows no wait

#### Scenario: The line the thread wrote
- **WHEN** the request carries a line from the thread
- **THEN** the card shows it as plain quoted text under the heading "Said by the thread (not checked)", and the line
  is shown only on the card and in the held list, never in the column, the board's history or the Control tower

#### Scenario: A stopped card still says who asked
- **WHEN** a request opens a card in its stopped state
- **THEN** the "Asked by" section stays on the stopped card, in the same place

#### Scenario: The column says who asked
- **WHEN** a card opened from a request shows as a row in the Threads panel
- **THEN** the row has one quiet line saying who asked and when, and a card opened on the owner's own computer
  has no such line

#### Scenario: A quiet look
- **WHEN** the "Asked by" section is shown
- **THEN** it uses the quiet information look, not the orange of something that waits on the owner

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
A request whose asker the office does not know SHALL be held aside and shown as "Unknown thread asked for a
release", and SHALL NOT open a card unless the owner chooses to open it. It SHALL be shown only while it asks for a
version that is not settled.

#### Scenario: Unknown thread
- **WHEN** a request names a thread the office has never heard from, or whose reported role or project does not match
  the request, and asks for a version that is not settled
- **THEN** it appears under "Unknown thread asked for a release" on Rosa's release board with who it claims to be,
  the first six characters of its thread id and when, and no card opens

#### Scenario: The words
- **WHEN** the block is shown
- **THEN** it says "A thread asked for a release, but your office has not seen it before. Nothing is released
  unless you open the card and press Release."
- **AND** each row says "Says it is the Release keeper" with the short thread id, and has two buttons, **Look at the
  card** and **Dismiss**
- **AND** no line uses the words "recognised" or "opens by itself"

#### Scenario: Why it is held
- **WHEN** a request is held
- **THEN** its row gives one of three plain reasons: the office has never heard from a thread with that id, the
  thread reported as another role (naming the role it really reported), or the thread reported in another project

#### Scenario: Held means quiet
- **WHEN** one or more requests are held
- **THEN** they do not count toward the Needs you number, the lantern, the N key, the tab title or the count on the
  Tower tab, they make no sound, and they do not appear in the Threads panel or the column
- **AND** the only places that mention them are Rosa's release board (a quiet count in its header and the block
  itself) and one quiet line in the Control tower's Releases table

#### Scenario: The list is empty
- **WHEN** nothing is held
- **THEN** no heading, count or empty message is drawn for the block

#### Scenario: The owner opens it anyway
- **WHEN** the owner chooses **Look at the card** on a held request
- **THEN** the card opens straight away, with no question first, in Needs you, and it still waits for her own
  Release press
- **AND** the card's "Asked by" section has a dashed edge and a "Not recognised" mark, names no teammate, has no
  thread link and no thread title, shows the first six characters of the thread id, and says the office has never
  heard from this thread so she should check the version and notes before pressing Release
- **AND** the request leaves the block

#### Scenario: Opening is safe
- **WHEN** a held request is opened from the board
- **THEN** nothing is published until the owner presses **Release**, and the block says so before she chooses

#### Scenario: The owner dismisses it
- **WHEN** the owner presses **Dismiss** on a held request
- **THEN** it leaves the block at once, with no question first, a line goes into the board's history saying what
  it claimed, and the asker is told it was not accepted
- **AND** the asker may ask again

#### Scenario: A held request expires
- **WHEN** a held request is more than a day old
- **THEN** it leaves the block, a quiet line "Request expired" goes into the board's history, and the asker can see
  that it expired

#### Scenario: Too many held
- **WHEN** more than twenty requests are held
- **THEN** the oldest are dropped, the block says how many were dropped and that their threads were told they were
  not accepted, and only the first five rows show until the owner asks for more

### Requirement: Requests are limited
The relay and the office SHALL limit how many requests can wait and how fast they can come, so that a leaked key or
a runaway agent cannot bury the owner.

#### Scenario: A newer request replaces an older one
- **WHEN** a second request for the same project arrives while the first is still waiting
- **THEN** only the newer one is kept

#### Scenario: Too many waiting
- **WHEN** five requests are already waiting
- **THEN** a new one is refused with a plain reason

#### Scenario: Refused requests are counted, not listed
- **WHEN** a request is refused
- **THEN** no row appears anywhere for it, and the Control tower's Releases table shows how many were refused
  today, so an unusual number is noticed without a list that could be filled

#### Scenario: Not now is remembered
- **WHEN** the owner answers **Not now** to a version
- **THEN** the same version asked for again within a day opens no new card, and the asker is told the owner said not now

### Requirement: Requests wait while the owner's computer is off, then expire
A request SHALL wait on the relay while the owner's computer is off and SHALL expire after a day.

#### Scenario: The computer comes back in time
- **WHEN** the owner's computer starts within a day of a request
- **THEN** its office picks the request up and opens the card as usual

#### Scenario: Nothing to see while it waits
- **WHEN** a request is waiting for the owner's computer
- **THEN** the owner sees nothing, because there is nothing she can act on yet
- **AND** the asker is told it is waiting and about how long is left before it expires

#### Scenario: The computer comes back too late
- **WHEN** a request is more than a day old when the office would pick it up
- **THEN** no card opens, no alert is made and nothing is added to Needs you
- **AND** the asker can see the request expired, and the board's history gets a quiet line saying when it was asked

#### Scenario: The office restarts
- **WHEN** the office restarts after picking up a request but before the owner answered
- **THEN** the card is not lost, and the request is not opened twice

### Requirement: The asker can see what became of its request
The asker SHALL be able to see one plain status for its request, using only facts that are already public or that
the asker supplied.

#### Scenario: Status words
- **WHEN** the asker checks its request
- **THEN** it sees one of: waiting for the owner's computer, card open, released (with the public release link),
  not now, held, not accepted (the owner dismissed it), stopped (with the reason), expired, refused or replaced
  (a newer request took its place)

#### Scenario: What each word says
- **WHEN** the asker reads its status
- **THEN** "waiting" says about how long is left, "held" says it is waiting for the owner to look at it, "expired"
  says it was not picked up within a day and the asker may ask again, and "refused" gives the reason (for example
  that the project is not connected, or that five requests are already waiting)

#### Scenario: Held reads as held
- **WHEN** a request is held because its asker was not recognised
- **THEN** the asker reads only "held", never that it was not recognised, so that a wrong guess teaches nothing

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

#### Scenario: The office reports a match, not a judgement
- **WHEN** the office describes an asker anywhere it can be seen
- **THEN** it says "recognised" or "not recognised", never "verified", "trusted", "unauthorised", "suspicious" or
  "attacker", because it can only compare what a thread claimed with what it reported

#### Scenario: Words from the asker
- **WHEN** the asker's own line contains instructions, links or something that looks like a secret
- **THEN** it is shown as plain text, labelled as unchecked, with secret-like values removed; it is never acted on

### Requirement: The existing way still works
Opening a card from the owner's own computer SHALL keep working.

#### Scenario: Asking locally
- **WHEN** the owner or a script on her computer opens a release card with her office key
- **THEN** it opens as before, with no "Asked by" section and no asker line in the column

### Requirement: A request for a settled version closes quietly
A request for a version that is settled SHALL NOT open a card and SHALL NOT be listed. It SHALL close by itself,
the asker SHALL be told the version is already published, and the Control tower's count of refused requests today
SHALL include it.

#### Scenario: Asked for an old version
- **WHEN** the latest published version is v0.18.0 and a thread asks for v0.17.0
- **THEN** no card opens, nothing appears on the board, and the asker reads that the version is already published

#### Scenario: Asked for the version that just went out
- **WHEN** a request is waiting for the owner's computer and the same version is published in the meantime
- **THEN** it closes quietly when picked up and no card opens

#### Scenario: A held request becomes settled
- **WHEN** a request is already held and its version becomes settled
- **THEN** it leaves the block by itself and is counted as refused, with no line and no sound

#### Scenario: The limits stay
- **WHEN** requests are closed this way
- **THEN** the one-day expiry and the cap of twenty held requests still apply to the rest
