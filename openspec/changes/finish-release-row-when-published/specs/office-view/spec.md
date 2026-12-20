# Spec Delta

## ADDED Requirements

### Requirement: A published release finishes the row that asked for it
When a release is published, the office SHALL show the Ship step of the row that asked for it as done and SHALL
move that row to the Archive by itself, with the reason "Published" and the version (for example
"Published v0.17.0"). The row SHALL stop saying that it has an answer for the owner, SHALL leave the header count,
the lantern, the tab number and the N key, and SHALL NOT add a sound or an alert.

#### Scenario: The release goes out
- **WHEN** the owner presses Release on the card a release thread asked for and the release is published
- **THEN** that thread's row shows Ship done, moves to the Archive with "Published v0.17.0" and "Archived just now",
  and no longer shows "Has an answer for you"

#### Scenario: Quiet
- **WHEN** a row is finished by a published release
- **THEN** nothing is added to Needs you, the lantern stays as it was, no sound plays and the tab count does not
  change

#### Scenario: Links only
- **WHEN** the owner looks at the finished row in the Archive
- **THEN** it links to the published release and to its thread, and offers no Approve, Allow, Clear or Dismiss

#### Scenario: The Archive filter knows it
- **WHEN** the owner filters the Archive by reason
- **THEN** "Release published" is one of the choices, next to thread ended, no news for 4 hours, pull request merged
  and pull request closed

### Requirement: A row is tied to the release its thread asked for
The office SHALL finish a row only for the release that was asked for from that row's own thread, in that row's own
project, and for that version. A release of another project SHALL NOT finish the row, and neither SHALL a release of
a different version than the one the thread asked for.

#### Scenario: Asked through the relay
- **WHEN** a release card was opened because a thread asked for it, and that release is published
- **THEN** that thread's row, and only that row, is finished

#### Scenario: Another project
- **WHEN** a release is published for a different project than the row's
- **THEN** the row is not finished and does not change

#### Scenario: Several releases the same day
- **WHEN** two releases of the same project are published the same day, one asked for by each of two threads
- **THEN** each row finishes with its own version, and neither row finishes with the other's

#### Scenario: A replaced request
- **WHEN** a thread's request for a version is replaced by a newer request for another version and the newer one is
  published
- **THEN** the row finishes with the newer version, and the older version is never shown as published

#### Scenario: The card was opened some other way
- **WHEN** a card was opened on this computer, with no thread asking, and one release row in that project could be
  the one it belongs to
- **THEN** that row is finished by the publish

#### Scenario: Two rows could match
- **WHEN** a release is published without a known asker and two rows in that project could be the one it belongs to
- **THEN** neither row is finished, both stay as they were, and nothing is guessed

### Requirement: Only a published release finishes the row
A release that is not published SHALL NOT finish the row or move it to the Archive. The row SHALL keep showing its
real state in plain words.

#### Scenario: Stopped
- **WHEN** the release was stopped (a check failed, or GitHub refused it)
- **THEN** the Ship step stays open, the row stays at home and says the release was stopped with the card's reason,
  and nothing is archived

#### Scenario: Not now
- **WHEN** the owner puts the release aside with "Not now"
- **THEN** the row stays at home, says the release is on hold, and keeps the held note on Rosa's board

#### Scenario: Still waiting for the owner
- **WHEN** the card is open and Release has not been pressed
- **THEN** the row stays at home and says the release waits for the owner

#### Scenario: Only a draft
- **WHEN** the release was saved on GitHub as a draft and not published
- **THEN** the row stays at home and says it was saved as a draft, and it is not shown as "Published"

#### Scenario: Expired or dismissed
- **WHEN** the request expired, or the owner dismissed it, without a release
- **THEN** the row stays as it was, and nothing says the release went out

### Requirement: The install file does not hold the row open
A published release SHALL finish its row whether or not the install file is attached yet. The install status of the
release SHALL keep being shown on the Release card and in the Releases table, and SHALL NOT change the row.

#### Scenario: Still building
- **WHEN** a release is published and its install file is still being built
- **THEN** the row finishes and is archived as "Published v0.17.0", and the card and the Releases table say
  "Published, building the install file…"

#### Scenario: The install file does not appear
- **WHEN** the install status later says "The install file did not appear"
- **THEN** the row stays in the Archive, unchanged and quiet; the card and the table carry the message

#### Scenario: Ready
- **WHEN** the install file arrives
- **THEN** the card and the table say "Ready: run parks-update" and the row does not change

### Requirement: The record of what was published decides
The office SHALL decide that a release is published from its own record of what the release door published, and SHALL
NOT need a new reading of GitHub for it. The record SHALL be kept across a restart.

#### Scenario: The office restarts after a publish
- **WHEN** the office is restarted after a release was published
- **THEN** the row is still finished and archived as "Published v0.17.0", and the release is not published again

#### Scenario: No internet
- **WHEN** the office has no internet after a publish
- **THEN** the row is already finished from the record, and only the install status says "as of" its last good look

#### Scenario: The release was published elsewhere
- **WHEN** a release was published outside the office, for example by hand on GitHub
- **THEN** the office has no record of it, no row is finished, and nothing claims the release went out through the
  office

#### Scenario: The GitHub token is missing
- **WHEN** no GitHub read token is set but the release door published a release
- **THEN** the row still finishes, because the record is the office's own and needs no token

### Requirement: Finished work comes back when a new release is asked for
A row finished by a published release SHALL leave the Archive and show at home when its thread asks for another
release or starts new work. News from the thread within 15 minutes after the publish SHALL be counted as part of
finishing the release and SHALL NOT bring the row back.

#### Scenario: The thread says it is done
- **WHEN** the thread sends a closing note 2 minutes after the release was published
- **THEN** the row stays finished in the Archive

#### Scenario: A second release is asked for
- **WHEN** the same thread asks for another version after the first was published
- **THEN** the row leaves the Archive, shows the new request at home with Ship open, and the first version stays in
  the History of the release board

#### Scenario: Much later news
- **WHEN** the thread sends new work notes an hour after the publish
- **THEN** the row leaves the Archive and shows its real state at home, like any archived work that starts again
