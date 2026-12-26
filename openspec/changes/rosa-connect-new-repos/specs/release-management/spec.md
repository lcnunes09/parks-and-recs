# Spec Delta

## ADDED Requirements

### Requirement: Installing Rosa's App is the only step that stays with the owner
Installing Rosa's App on a project SHALL stay a step only the owner can do, on GitHub. The card SHALL name it exactly
and show one button that opens the right GitHub page. It SHALL ask for access to selected projects only and never
suggest giving the App access to every project.

#### Scenario: One link
- **WHEN** the App is not installed on the project
- **THEN** the card reads that the one step left is installing Rosa's App on that project, and shows one button that opens the page

#### Scenario: Seen without a press
- **WHEN** the owner installs the App on GitHub
- **THEN** the card ticks that piece on its next check, with no further press

### Requirement: The release list fills itself
Once Rosa's App is seen installed on a project that asked for a release, the office SHALL add the project to Rosa's
release list by itself, without the owner editing a file or restarting the office.

#### Scenario: Added after the install
- **WHEN** the App is seen installed on a project that asked for a release and is not on the list
- **THEN** the project is on the list from then on, including after the office restarts, and the card ticks that piece

#### Scenario: Never from a thread
- **WHEN** a thread, a note or the relay asks for a project to be added without the App being installed on it
- **THEN** nothing is added

#### Scenario: Not asked for
- **WHEN** the App is installed on a project that never asked for a release
- **THEN** nothing is changed and nothing is shown as missing

### Requirement: The main-line rule is made by the office with the owner's own sign-in
When the App is installed and the main line has no rule that needs a pull request, the office SHALL create the rule by
itself: a pull request is required and nobody is on the list of who may skip it. It SHALL use the owner's own GitHub
sign-in already on her computer, only for this, and SHALL never use Rosa's App to create or change a rule. It SHALL
never store or show the sign-in. The card SHALL say what was created.

#### Scenario: Rule created
- **WHEN** the App is seen installed on a project asked for a release and its main line has no pull-request rule
- **THEN** the rule exists with an empty skip list, the card ticks that piece, and says changes now reach the main line only through pull requests

#### Scenario: An unsafe rule already exists
- **WHEN** the main line has a pull-request rule but Rosa's App is on its skip list
- **THEN** the office does not edit it; the card says to remove the App from the skip list and links that page

#### Scenario: No usable sign-in
- **WHEN** the owner's own GitHub sign-in is missing or not allowed to change the project's rules
- **THEN** nothing is created, and the card says so plainly with the page where the owner can add the rule by hand

#### Scenario: Never Rosa's App
- **WHEN** the rule is created or any rule is read
- **THEN** Rosa's App is never the one that writes it, and her permissions are unchanged

### Requirement: The Connections card shows what is missing for a project
The Connections card SHALL show, for a project that asked for a release and is not connected, one line naming what is
left in the same words as the refusal, and SHALL open the project's card on a tap.

#### Scenario: Line on the card
- **WHEN** a project's request was refused for a missing piece
- **THEN** its row reads for example "Release: install Rosa's App on this project" and opens the card

#### Scenario: Connected
- **WHEN** all three pieces are in place
- **THEN** the line reads "Release: connected" and nothing asks the owner for anything
