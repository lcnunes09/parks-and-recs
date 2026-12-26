## ADDED Requirements

### Requirement: A project has one live Release card, the newest
The office SHALL keep at most one Release card in a live state (ready, stopped or being checked) for each project.
When a new Release card opens for a project, every older live card for that project SHALL close at once as
"Replaced" and move to History. A card that is already publishing SHALL NOT be replaced until it finishes.

#### Scenario: A newer request replaces a stopped card
- **WHEN** a stopped card for v0.23.1 is open and a request opens a card for v0.23.2 in the same project
- **THEN** the v0.23.1 card closes, History says "v0.23.1 replaced by v0.23.2", and only the v0.23.2 card is open

#### Scenario: A card waiting for the owner is replaced too
- **WHEN** a ready card is waiting for the owner and a newer card opens for the same project
- **THEN** the older card is replaced the same way, and the owner sees only the newer one

#### Scenario: Projects are separate
- **WHEN** a card opens in one project
- **THEN** cards in other projects are not touched

#### Scenario: A release in progress is left alone
- **WHEN** a card is publishing and a newer card opens for the same project
- **THEN** the publishing card finishes first, and the newer card then follows the rules for a project whose latest release has just changed

#### Scenario: Quiet
- **WHEN** a card is replaced
- **THEN** there is no sound, nothing is added to Needs you or Chat, and the lantern does not change

### Requirement: Publishing a version closes the older cards that did not publish
When a version is published in a project, by any route, every older card for that project that is not that release
SHALL close as "Superseded" and move to History, naming the version that went out.

#### Scenario: Older cards close
- **WHEN** v0.23.2 is published and a stopped card for v0.23.1 is still open
- **THEN** the v0.23.1 card closes and History says "v0.23.1 superseded by v0.23.2"

#### Scenario: The card that published is not superseded
- **WHEN** a card publishes its own version
- **THEN** it closes as Published, as before, and is not also marked Superseded

#### Scenario: Held notes
- **WHEN** a version is published and held notes for an older version remain
- **THEN** the held notes follow the existing held rule and leave by themselves

#### Scenario: Published another way
- **WHEN** a version is published from a pull request or by hand rather than from a card
- **THEN** the older cards for that project close in the same way

### Requirement: A stopped card for an older version closes itself
A stopped card whose version is not newer than the project's latest published version SHALL close by itself, with the
reason "Superseded" in History, and SHALL NOT offer **Release** or **Check again**.

#### Scenario: Behind the latest release
- **WHEN** a stopped card is for v0.23.1 and the latest published version is v0.23.2
- **THEN** it closes by itself on the next time the office looks

#### Scenario: A newer version is still stopped
- **WHEN** a stopped card is for v0.24.0 and the latest published version is v0.23.2
- **THEN** it stays, because it is still the newest

#### Scenario: Cannot compare
- **WHEN** the office cannot tell whether the version is older, such as a version not in the plain style v1.2.3
- **THEN** the card stays, and the stopped-card expiry still applies

### Requirement: A stopped card nobody touches expires
A stopped card SHALL move to History as "Expired" when three days pass without the owner or the office changing it.
The count SHALL restart whenever someone presses **Check again**, edits the card, or the card is refreshed by a
resend. A card waiting for the owner's press (ready) SHALL NOT expire.

#### Scenario: Three quiet days
- **WHEN** a stopped card has not been touched for three days
- **THEN** it closes and History says "Expired: stopped with no action for 3 days", with the original stop reason

#### Scenario: Touched in time
- **WHEN** the owner presses **Check again** on day two
- **THEN** the count starts again from that press

#### Scenario: The office was off
- **WHEN** the office starts after being off longer than three days with a stopped card open
- **THEN** the card expires on the first look, quietly, and does not reopen on restart

#### Scenario: A ready card is never expired
- **WHEN** a ready card has waited for the owner longer than three days
- **THEN** it stays in Needs you until she answers or a newer card replaces it

### Requirement: History says why each card left
Every Release card that leaves the live list SHALL leave one History line with exactly one of four reasons, in words
as well as colour: **Published** (with the link), **Replaced by vX**, **Superseded by vX** and **Expired**. The line
SHALL carry the version, the project and when it left, and SHALL keep the stop reason a stopped card had.

#### Scenario: Four reasons
- **WHEN** cards leave for each reason
- **THEN** each History line reads with its own word and the right version, so no line needs the owner to open the card

#### Scenario: Not a failure
- **WHEN** a card is replaced, superseded or expired
- **THEN** its line uses the quiet information look, not the look of something that failed or needs her

#### Scenario: History stays short
- **WHEN** many cards leave in a row
- **THEN** the History rules already in place (three before the latest, Show older) still apply, and the lines count toward them like any other

#### Scenario: Closed cards cannot be reopened
- **WHEN** the owner opens a History line for a replaced, superseded or expired card
- **THEN** it offers no **Release**, and says which newer version to use instead where there is one

### Requirement: Cleaning up never publishes or deletes on GitHub
Every closing in this change SHALL change only the office's own cards and History. It SHALL NOT publish, edit or
delete anything on GitHub, including a draft release, and SHALL NOT count as an approval.

#### Scenario: A draft release remains
- **WHEN** a card is replaced, superseded or expired and a draft release exists on GitHub for its version
- **THEN** the draft is left exactly as it is
