## ADDED Requirements

### Requirement: A published release shows whether it is ready to install
After a release is published, the office SHALL show one status for it: "Published, building the install file…"
while the install file or its checksum is missing, "Ready: run parks-update" once both are attached,
"The install file did not appear" when they are still missing long after the build should have finished, and
"Installed on this computer" once this computer runs that version. The status SHALL be quiet.

#### Scenario: Just published
- **WHEN** a release has just been published and the install file is not attached yet
- **THEN** the Release card and the Releases table both say "Published, building the install file…"

#### Scenario: The file arrives
- **WHEN** both the install file and its checksum become attached
- **THEN** both places change to "Ready: run parks-update" without the owner doing anything

#### Scenario: Only one of the two files is there
- **WHEN** the install file is attached but its checksum is not, or the other way round
- **THEN** the status still says "Published, building the install file…", because the release cannot be installed yet

#### Scenario: The build did not finish
- **WHEN** more than 20 minutes have passed since publishing and the files are still not attached
- **THEN** both places say "The install file did not appear", with one line saying the build may have failed, a link
  to the build on GitHub, and a Check again button

#### Scenario: A late file still counts
- **WHEN** the files appear after the status said "The install file did not appear", for example after the owner
  re-ran the build
- **THEN** the status changes to "Ready: run parks-update"

#### Scenario: Already installed
- **WHEN** this computer already runs the published version
- **THEN** both places say "Installed on this computer" and nothing suggests running `parks-update`

#### Scenario: The same words everywhere
- **WHEN** the same release is shown on the card and in the Releases table
- **THEN** the two always show the same status

### Requirement: The status never asks for attention
The release status SHALL NOT appear in Needs you, SHALL NOT light the lantern, play a sound or change the tab count,
and SHALL NOT use the orange of something that waits on the owner.

#### Scenario: Ready is quiet
- **WHEN** a release becomes "Ready: run parks-update"
- **THEN** nothing is added to Needs you, no sound plays and the tab count does not change

#### Scenario: Building is quiet
- **WHEN** the status is "Published, building the install file…"
- **THEN** it uses the quiet information look and shows no alert of any kind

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
- **WHEN** the owner presses Check again on a status that stopped looking
- **THEN** the office reads the release once, right away, and shows the result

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
- **THEN** it keeps showing the last status it knew, with "as of" and the local time of the last good look, and
  it looks again later

#### Scenario: GitHub refuses
- **WHEN** GitHub refuses the read, for example because Rosa's access was removed
- **THEN** the status says it cannot be checked right now, with the plain reason, and nothing is retried in a loop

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
