# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
