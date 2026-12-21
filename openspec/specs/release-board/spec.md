# release-board Specification

## Purpose

What the owner sees on the Release board: the latest release of each project shown once, only the versions that can still be released held, a short history, and no empty sections.

## Requirements

### Requirement: A version is settled once it is out
The office SHALL treat a version of a project as settled when its own record shows that version was published in
that project, or when it is not newer than that project's latest published version. Versions SHALL be compared
inside one project only. A version that cannot be compared SHALL be settled only by the record.

#### Scenario: In the record
- **WHEN** the record shows v0.18.0 was published in a project
- **THEN** v0.18.0 is settled there

#### Scenario: Older than the latest
- **WHEN** the latest published version of a project is v0.18.0
- **THEN** v0.17.2 and v0.18.0 are settled and v0.18.1 and v0.19.0 are not

#### Scenario: Projects are separate
- **WHEN** one project has published v0.18.0 and another has only published v0.3.1
- **THEN** v0.4.0 is not settled in the second project, whatever the first has published

#### Scenario: A version that cannot be compared
- **WHEN** a version is not in the plain style of v1.2.3 and is not in the record
- **THEN** it is not settled, and the board keeps showing it
- **AND** the release door still checks every version before anything is published

### Requirement: The board shows one Latest release block for each project
The Release board SHALL show, for each connected project that has a release, one block with the latest published
version, when it went out in the computer's own time zone, an Open link to it, and one line for each computer
the office has heard from.

#### Scenario: Install lines
- **WHEN** a project's latest release is shown
- **THEN** each computer's line says one of Installed, Ready: run parks-update, Did not appear, or Building the
  install file, in words as well as an icon, using the same four statuses as the "ready to install" status

#### Scenario: No release yet
- **WHEN** a project has no published release
- **THEN** it has no Latest release block

#### Scenario: Two projects
- **WHEN** two projects each have releases
- **THEN** each has its own Latest release block, in the same order as its other lines

#### Scenario: A quiet look
- **WHEN** the block is shown
- **THEN** it never counts in Needs you, never lights the lantern and makes no sound

### Requirement: Held lists only versions that can still be released
The Held list SHALL show only versions that are not settled. A held version that becomes settled SHALL leave the
list by itself, with no line, no sound and no question. The heading and the held count SHALL follow the same rule.

#### Scenario: Newer than the latest
- **WHEN** v0.19.0 is held and the latest published version is v0.18.0
- **THEN** it stays in Held with **Release this now**

#### Scenario: The held version goes out another way
- **WHEN** a held version is published from the card on another computer, from a pull request or by hand
- **THEN** it leaves Held by itself and the Latest release block shows it

#### Scenario: A held version is now older
- **WHEN** v0.17.2 is held and v0.18.0 has been published since
- **THEN** it leaves Held by itself and is never offered again

### Requirement: History is short
History SHALL NOT repeat the latest release. It SHALL show the three releases before it, newest first, and a
**Show older (N)** button, where N is how many more there are, which opens the rest up to the stored limit.

#### Scenario: More than three before the latest
- **WHEN** five releases came before the latest
- **THEN** three show and the button reads Show older (2)

#### Scenario: Three or fewer
- **WHEN** three or fewer releases came before the latest
- **THEN** all show and there is no button

#### Scenario: The button is a real button
- **WHEN** a person uses a keyboard or a screen reader
- **THEN** Show older is reachable and has a text name that includes the count

### Requirement: Empty sections stay out
Held, the unknown-thread block and History SHALL show no heading when there is nothing under them. The Now
section SHALL always show, with "Nothing waiting for you." when there is nothing.

#### Scenario: A calm board
- **WHEN** nothing is held, nothing is asked and there is no history
- **THEN** the board shows only Now and, where a release exists, Latest release

### Requirement: A Release card for a version that exists closes by itself
When the office learns that the version on an open Release card is settled, the card SHALL remove Release and Not
now, read **Already published** with the publish time and an **Open release** link, and close by itself after ten
seconds. It SHALL NOT join Needs you, SHALL make no sound and SHALL add no Chat line.

#### Scenario: Published elsewhere
- **WHEN** a card is open for v0.18.0 and v0.18.0 becomes settled
- **THEN** the buttons are removed at once, the line "Already published" shows, and the card closes after ten
  seconds

#### Scenario: Opened again
- **WHEN** the owner opens the card again during those ten seconds
- **THEN** it shows the same line with only **Open release**

#### Scenario: A newer version
- **WHEN** a card is open for v0.19.0 and an older version is published meanwhile
- **THEN** the card stays as it is

#### Scenario: Rosa's row
- **WHEN** the card closes this way
- **THEN** Rosa's row finishes as "Published" with the version, as the finished-release rule already says

#### Scenario: The reading fails or is old
- **WHEN** the office cannot tell whether the version is settled
- **THEN** the card stays as it is, and the release door still refuses a version that exists

#### Scenario: Nothing on GitHub changes
- **WHEN** a card closes this way
- **THEN** nothing is published, edited or deleted anywhere
