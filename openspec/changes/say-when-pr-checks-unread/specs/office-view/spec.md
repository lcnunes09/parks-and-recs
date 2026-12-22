# Spec Delta

## ADDED Requirements

### Requirement: A pull request that could not be read says so, quietly
A thread row with a pull request, and its entry on Board, SHALL show one short grey line, "Checks not read", in
place of the status chip when the pull request is open, not a draft, and its status could not be read. The line
SHALL be plain muted text with a dotted-circle icon, with no fill or edge, so it is never mistaken for a result.

#### Scenario: The token cannot see the repository
- **WHEN** a thread's open pull request is in a repository the read token cannot see
- **THEN** its row and Board card show "Checks not read", and the reason says the token cannot see this repository

#### Scenario: The token cannot read checks
- **WHEN** the pull request reads fine but the token cannot read checks
- **THEN** a conflict still shows as "Needs an update from main", and otherwise the row shows "Checks not read"
  with the reason that the token cannot read checks

#### Scenario: A failed read
- **WHEN** reading one pull request's details fails
- **THEN** that row shows "Checks not read" with the reason that the read failed, and no other row changes

#### Scenario: Not read yet
- **WHEN** a pull request is open and the office has not read it yet in this pass
- **THEN** its row shows "Checks not read" with the reason "not read yet", and the line goes away once it is read

#### Scenario: A read pull request
- **WHEN** the office read an open pull request and has a status for it
- **THEN** the status chip shows as before and no not-read line shows

#### Scenario: A draft, merged or closed pull request
- **WHEN** a pull request is a draft, merged or closed
- **THEN** no not-read line shows

### Requirement: The not-read line gives its reason in four fixed sentences
The reason SHALL be one of four fixed sentences: "The read token cannot see this repository.", "The read token
cannot read checks.", "Reading this pull request failed. The office will try again.", "Not read yet. It is next in
line." The line SHALL be a button named "Checks not read: <reason>". The reason SHALL show on hover and keyboard
focus, and on a phone a tap SHALL open it and a tap elsewhere or Escape SHALL close it. It SHALL float over the
next row and never change a height.

#### Scenario: Four reasons, four sentences
- **WHEN** pull requests are unread for each of the four reasons
- **THEN** each line shows exactly its own sentence and no text from GitHub

#### Scenario: Tap on a phone
- **WHEN** the owner taps the line on a phone, then taps elsewhere
- **THEN** the sentence opens over the next row, then closes, and no row moves

### Requirement: The not-read line appears only where a status could be
The line SHALL show only for an open pull request that is not a draft. A pull request with conflicts SHALL keep its
"Needs an update from main" chip even when its checks could not be read. When a thread shows one line per pull
request, each open line SHALL carry its own note, and a folded tail line SHALL NOT.

#### Scenario: Conflicts and unread checks
- **WHEN** an open pull request has conflicts and its checks could not be read
- **THEN** the conflicts chip shows and no not-read line shows

#### Scenario: A thread with several pull requests
- **WHEN** a thread shows several open pull request lines and a folded tail
- **THEN** each open line has its own note and the folded tail has none

### Requirement: The not-read line is silent and never claims a pull request is fine
The not-read line SHALL NOT count in Needs you, light the lantern or siren, make a sound, or change the row's height.
The office SHALL NOT show "Ready to merge" or any other status for a pull request it did not read.

#### Scenario: Never loud
- **WHEN** one or many rows show "Checks not read"
- **THEN** the Needs you count, the lantern, the siren and the sounds are unchanged

#### Scenario: Never called fine
- **WHEN** an open pull request was not read
- **THEN** it shows no "Ready to merge" or other status, only the not-read line

### Requirement: Ready to merge counts only pull requests whose checks were read
The list of pull requests ready to merge SHALL include only pull requests whose merge state and checks were read
and found clean and passing. When at least one pull request is ready and N is above zero, the last line of the
list SHALL read "N not read" with the dotted-circle icon, as plain text and not a link. When none is ready, the pill
and that note SHALL stay hidden.

#### Scenario: A pull request whose checks were not read
- **WHEN** an open pull request has no reading of its checks
- **THEN** it is not counted as ready to merge, and the list ends with "1 not read"

#### Scenario: Everything was read
- **WHEN** every open pull request was read
- **THEN** the list shows no "not read" count

#### Scenario: Nothing is ready
- **WHEN** no pull request is ready and one was not read
- **THEN** the pill and the "not read" note are hidden, and the row line still shows

### Requirement: The page says when it is older than the office
When the office reports a release different from the one the page was loaded under, the window SHALL show one quiet
note, "A new version is ready", with a Reload button. The note SHALL float at the top centre (full width on a phone)
over the office view without moving any panel, and SHALL NOT take focus. The window SHALL NOT reload by itself.

#### Scenario: The office was updated while the page was open
- **WHEN** the window was loaded under v0.19.2 and the office now reports v0.20.0
- **THEN** the top shows "A new version is ready" with a Reload button, and nothing reloads on its own

#### Scenario: The same release
- **WHEN** the office restarts and still reports the release the page was loaded under
- **THEN** no new-version line shows

#### Scenario: Running from a copy of the code
- **WHEN** the office reports "dev" before and after a restart
- **THEN** no new-version line shows

#### Scenario: Reload
- **WHEN** the owner presses Reload
- **THEN** the page reloads, shows the new release, and the note is gone

### Requirement: The new-version note is a quiet status
The note SHALL be announced politely to screen readers as a status, SHALL NOT count in Needs you or make any sound,
and SHALL stay until the page is reloaded. Reload SHALL be the same quiet outlined button as Dismiss. While the Chat
box has text, a second line SHALL read "Your unsent chat message will be lost.", and otherwise it SHALL NOT show.

#### Scenario: Text half typed
- **WHEN** the note shows and the Chat box has text
- **THEN** the second line about the unsent message shows, and it goes away when the box is empty

#### Scenario: Chat box empty
- **WHEN** the note shows and the Chat box is empty
- **THEN** only "A new version is ready" and Reload show
