# release-install-status Specification

## Purpose

How the office tells the owner, quietly, whether a published release is ready to install yet, and how `parks-update` behaves while the install file is still being built.

## Requirements

### Requirement: A published release shows whether it is ready to install
After a release is published, the office SHALL show one status for it, as its own "Install file" section on the
done Release card, between the "Published" box and the link to the release, replacing the old line saying Rosa
cannot see whether the build succeeded. The status SHALL be quiet.

#### Scenario: Just published
- **WHEN** a release has just been published and the install file is not attached yet
- **THEN** the Release card and the Releases table both say "Published, building the install file…" with the line
  under it and a turning ring

#### Scenario: The old line is gone
- **WHEN** the done Release card is shown
- **THEN** it no longer says that Rosa cannot see whether the build succeeded, and the "Install file" section
  takes its place

#### Scenario: The file arrives
- **WHEN** both the install file and its checksum become attached
- **THEN** both places change to "Ready: run parks-update" without the owner doing anything

#### Scenario: Only one of the two files is there
- **WHEN** the install file is attached but its checksum is not, or the other way round
- **THEN** the status still says "Published, building the install file…", because the release cannot be installed yet

#### Scenario: The build did not finish
- **WHEN** more than 20 minutes have passed since publishing and the files are still not attached
- **THEN** both places say "The install file did not appear", with one line saying the build may have failed, a link
  to the build on GitHub, a Check again button from that minute on, and a last line saying the office is still
  looking every 2 minutes and when it last looked

#### Scenario: The office stops looking
- **WHEN** 30 minutes have passed since publishing and the files are still not attached
- **THEN** both places keep saying "The install file did not appear", and the last line says "Stopped looking at"
  and the time, with Check again still available

#### Scenario: A late file still counts
- **WHEN** the files appear after the status said "The install file did not appear", for example after the owner
  re-ran the build
- **THEN** the status changes to "Ready: run parks-update"

#### Scenario: Already installed
- **WHEN** this computer already runs the published version
- **THEN** both places say "Installed on" followed by this computer's own name, and nothing suggests running
  `parks-update`

#### Scenario: The same release on two computers
- **WHEN** the same office is open on a computer that has not installed the release yet
- **THEN** that computer says "Ready: run parks-update", and the one that has installed it says "Installed on"
  and its own name

#### Scenario: The same words everywhere
- **WHEN** the same release is shown on the card and in the Releases table
- **THEN** the two always show the same status, with the same icon, the same words and the same Check again
  button, which does the same thing in both places

#### Scenario: On a phone
- **WHEN** the Releases table is shown on a phone
- **THEN** it becomes one card per project, and the status sits under the version with its button at full touch
  size

### Requirement: Each status has its own words
The status SHALL be "Published, building the install file…" while the install file or its checksum is missing,
"Ready: run parks-update" once both are attached, "The install file did not appear" when they are still missing
long after the build should have finished, and "Installed on" followed by this computer's own name once this
computer runs that version.

#### Scenario: The words match the table
- **WHEN** a status is shown on the card or in the Releases table
- **THEN** it uses the heading, the line under it and the last line from this table

Each status has a heading, one plain line under it, and sometimes a last line:

| Status | Line under the heading | Last line |
|---|---|---|
| Building | The build usually takes about 3 minutes. The office looks again by itself. | Looking every 30 seconds, or every 2 minutes after 10 minutes |
| Ready | Both install files are attached. Run parks-update on your computer to install v0.17.0. | none |
| Did not appear | The build may have failed. Nothing is lost: re-running it on GitHub fixes it. | "Still looking every 2 minutes · last look 11:06", or "Stopped looking at 11:14" |
| Installed | This computer runs v0.17.0. Nothing to do. | none |

### Requirement: The status never asks for attention
The release status SHALL NOT appear in Needs you, SHALL NOT light the lantern, play a sound or change the tab count,
and SHALL NOT use the orange or red of something that waits on the owner. "Ready" and "Installed" are a soft green;
every other status is slate; "The install file did not appear" and "Can't check this release right now" have a
dashed edge. Every status also has its own icon, so colour is never the only clue.

#### Scenario: Ready is quiet
- **WHEN** a release becomes "Ready: run parks-update"
- **THEN** nothing is added to Needs you, no sound plays and the tab count does not change

#### Scenario: Building is quiet
- **WHEN** the status is "Published, building the install file…"
- **THEN** it uses the quiet information look and shows no alert of any kind

#### Scenario: Not by colour alone
- **WHEN** the status is shown in any look, light or dark
- **THEN** its icon and its words tell it apart from the others without colour

#### Scenario: Read out, not pushed
- **WHEN** the status changes while the owner is reading something else
- **THEN** a screen reader reads the change once, politely, and focus does not move

#### Scenario: A failed build is calm too
- **WHEN** the status is "The install file did not appear"
- **THEN** it is shown in plain words with the quiet look, never as an alert, because nothing is lost and a
  re-run fixes it

### Requirement: The office keeps looking without the owner asking
After a publish, the office SHALL keep reading the release (read only) until the status is final, closely at first
and less often later, and SHALL stop on its own after 30 minutes.

#### Scenario: Looking closely, then less
- **WHEN** a release was published less than 10 minutes ago and is not ready
- **THEN** the office checks every half minute; after 10 minutes it checks every two minutes; after 30 minutes it
  stops

#### Scenario: Check again
- **WHEN** the owner presses Check again, which is available from "The install file did not appear" at the 20th
  minute and when GitHub refused the read
- **THEN** the office reads the release once, right away, and shows the result

#### Scenario: Check again while it works
- **WHEN** a Check again read is running
- **THEN** the button keeps its size, shows a turning ring and "Checking…", and cannot be pressed a second time,
  and the last line says "Reading the release on GitHub…"

#### Scenario: What a press says
- **WHEN** the read finishes without the files being there
- **THEN** the last line says "Checked" with the time and "still not there"; when GitHub did not answer it says
  so and that what was known is still shown

#### Scenario: Nothing to look at
- **WHEN** no release was published in the last 30 minutes
- **THEN** the office makes no extra calls to GitHub for this

#### Scenario: The office restarts
- **WHEN** the office is restarted while a release is still "building"
- **THEN** it works out the status again from GitHub and carries on, with no wrong "Ready"

### Requirement: Looking is read only
Reading the release SHALL NOT change anything on GitHub. The office SHALL NOT upload, re-run or edit anything to
help a release along.

#### Scenario: Nothing is changed
- **WHEN** the office reads a release to see its files
- **THEN** it only reads, and Rosa's allowed actions stay "look at the project" and "publish this release"

### Requirement: Offline and refusals are not failures
When the office cannot reach GitHub, or GitHub refuses the read, it SHALL NOT claim the build failed or that the
release is ready.

#### Scenario: No internet
- **WHEN** the office cannot reach GitHub while a release is "building"
- **THEN** it keeps showing the last status it knew, with "As of" and the local time of the last good look and
  "cannot reach GitHub right now. Will look again.", shown for any status the office is still looking at; a final
  status never changes because of a failed read

#### Scenario: GitHub refuses
- **WHEN** GitHub refuses the read, for example because Rosa's access was removed
- **THEN** the status says "Can't check this release right now", gives the plain reason, and shows the time of
  the last look and a Check again button; nothing is retried in a loop

### Requirement: A newer release takes over
The status SHALL describe each project's latest published release.

#### Scenario: Two releases close together
- **WHEN** a second release is published while the first is still building
- **THEN** the card and the table show the newer one, and the older one stops being looked at

### Requirement: `parks-update` says when the install file is still being built
When `parks-update` finds that the latest release has no install file or checksum yet, it SHALL say whether the file
is still being built or the build did not finish, and SHALL NOT ask for the Release workflow to be re-run while the
build can still be running.

#### Scenario: Still building
- **WHEN** the latest release was published less than 20 minutes ago and the install file or its checksum is not
  attached
- **THEN** `parks-update` says "The install file is still being built, try again in a few minutes.", changes
  nothing and does not mention the Release workflow

#### Scenario: The build did not finish
- **WHEN** the latest release was published 20 minutes ago or more and the files are still not attached
- **THEN** `parks-update` says the build did not finish, names the version, and gives the steps: open the Release
  workflow on GitHub, choose Re-run all jobs, wait a few minutes, then run `parks-update` again

#### Scenario: Ready
- **WHEN** both files are attached
- **THEN** `parks-update` installs as it does today

#### Scenario: Nothing was changed
- **WHEN** `parks-update` stops because the files are not there
- **THEN** it says so in a closing line, and the installed version and the running office are unchanged

#### Scenario: Offline
- **WHEN** `parks-update` cannot reach GitHub
- **THEN** it keeps saying what it says today for that case, and never claims the install file is missing
