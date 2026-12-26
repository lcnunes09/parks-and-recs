# Spec Delta

## ADDED Requirements

### Requirement: A refused request says which piece of the connection is missing
When a release request is refused because the project is not connected, the asking thread SHALL read in plain words
which piece is missing and what happens next. It SHALL never contain a key, a token or anything from the owner's
computer.

#### Scenario: App not installed
- **WHEN** a thread asks for a release in a project where Rosa's App is not installed
- **THEN** its status reads that the owner needs to install Rosa's App on the project and that the office does the rest after

#### Scenario: Rule missing and not yet made
- **WHEN** the App is installed but the main-line rule is not in place yet
- **THEN** its status reads that the office is setting the main-line rule

#### Scenario: Rule cannot be made
- **WHEN** the office cannot make the rule, or a rule exists that lets Rosa's App skip it
- **THEN** its status reads what is wrong in plain words, and the card says the one thing the owner can do

#### Scenario: Only the first reason is named
- **WHEN** more than one piece is missing
- **THEN** the status names the first one the owner should deal with

### Requirement: One card for a project that is not connected
When a release request is refused for a missing connection, the office SHALL open one card for that project showing
the three pieces, ticking those in place, and offering one button for the single step only the owner can do. Asking
again SHALL reuse the same card. The card SHALL need no press other than that button.

#### Scenario: First refusal
- **WHEN** a request is refused for a missing connection and no card is open for the project
- **THEN** one card opens, listing the three pieces with their state and one button that opens the GitHub page for installing Rosa's App

#### Scenario: Asked again
- **WHEN** another request arrives for the same project while its card is open
- **THEN** no second card opens and the card is refreshed

#### Scenario: Owner says not now
- **WHEN** the owner dismisses the card
- **THEN** the same request does not reopen it for a day, and the asking thread reads that the owner chose not to connect the project yet

### Requirement: The asking thread is told when the connection is done
When every piece is in place, the office SHALL re-check by itself and send the waiting request again on the thread's
behalf, so that nobody has to ask a second time.

#### Scenario: Pieces completed
- **WHEN** the owner installs the App while the request is still waiting
- **THEN** within a few minutes the office completes the other pieces, the request moves on to the normal release card, and the asking thread reads "accepted"

#### Scenario: Still missing
- **WHEN** the office re-checks and a piece is still missing
- **THEN** the card keeps naming only what is still missing, and the request is not sent on

#### Scenario: Request too old
- **WHEN** the connection is completed after the request expired
- **THEN** the thread reads that it expired and may ask again, and the connected project needs nothing more
