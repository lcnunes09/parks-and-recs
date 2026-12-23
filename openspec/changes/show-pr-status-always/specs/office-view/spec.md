# Spec Delta

## ADDED Requirements

### Requirement: "Ready to merge" replaces the status words on every row whose open pull requests are all ready
A thread row whose open pull requests are all ready (checks passed, merges cleanly, none a draft) SHALL read "Ready to
merge" in place of its status words, whether the row is working, quiet, answered or between steps. A working row SHALL keep what the
agent is doing after the words. The chip SHALL NOT be repeated on that row. This replaces the earlier rule that the
words show only on a row that is already on the owner's list.

#### Scenario: A quiet row with a ready pull request
- **WHEN** a quiet row's only open pull request becomes ready
- **THEN** the row reads "Ready to merge" in place of its status words, and no chip repeats it

#### Scenario: A working row with a ready pull request
- **WHEN** a row whose agent is still working has all its open pull requests ready
- **THEN** the row reads "Ready to merge" followed by what the agent is doing, and it keeps its working look

#### Scenario: The row's frame does not change
- **WHEN** a row starts reading "Ready to merge"
- **THEN** its border, background and place in the list are those of the same row without the words, and it does not take the orange frame of a question or an approval

#### Scenario: Several pull requests, all ready
- **WHEN** a row has two or more open pull requests and all are ready
- **THEN** the words show once, and no pull request line repeats a chip (each line shows only its badge)

#### Scenario: One pull request is not ready
- **WHEN** a row has two open pull requests and only one is ready
- **THEN** the row keeps its own status words, and each line shows its own status

#### Scenario: A row that waits on the owner for something else
- **WHEN** a row is waiting on a question or an approval and its pull requests are ready
- **THEN** it keeps that line, and the ready status shows as the chip on the pull request line

#### Scenario: Counts do not move
- **WHEN** a row starts reading "Ready to merge" in place of its status words
- **THEN** the Needs you count, the lantern, the siren, the tab count and the "ready to merge" pill's number are unchanged

### Requirement: The ready words are plain text with one look
The words SHALL be plain text, not a button: a check icon, then "Ready to merge" in the ready green, bold, in the place of
the status words. On a working row the activity follows after " · " on the same line, muted and regular weight, wrapping
when the column is narrow and never cut. Meaning SHALL NOT rest on colour alone.

#### Scenario: The look on a working row
- **WHEN** a working row reads "Ready to merge"
- **THEN** a check icon, the bold green words and then " · " with the muted activity show on one line, wrapping without cutting words

### Requirement: Later steps show the feature's newest open pull request
A feature row on the Review, QA or Release step SHALL show the badge and status of the feature's newest open pull
request, taken from any step of that feature, and not only from the current step's own thread. When no step has a
known pull request, the row has no badge.

#### Scenario: The Reviewer's thread names no pull request
- **WHEN** a Builder step opened a pull request and the Reviewer's thread names none
- **THEN** the row on the Review step still shows that pull request's badge and status

#### Scenario: A newer pull request
- **WHEN** a later step opens a newer pull request on the same feature
- **THEN** the row shows the newer one first, as it does today

#### Scenario: Nothing is known
- **WHEN** no step of the feature has a known pull request
- **THEN** the row shows no badge and no "not read" line

### Requirement: A pull request badge never sits silent
Every badge on an open pull request SHALL be followed by its status chip or the quiet "Checks not read" line. Two
reasons join the four fixed sentences, "The office is not reading GitHub right now." and "Draft: checks are not
read.", and a pull request with no record counts as "Not read yet. It is next in line." The line stays plain muted
text, never counted and never changing a row's height.

#### Scenario: The office is not reading GitHub
- **WHEN** no read token is set up, GitHub cannot be reached, or the last reading is old, and a row shows a pull request badge
- **THEN** the row shows "Checks not read" with the reason "The office is not reading GitHub right now."

#### Scenario: One line per badge, the fix lives elsewhere
- **WHEN** the office is not reading GitHub and several badges show, on rows and on Board cards
- **THEN** each badge carries the same quiet line once, no banner or alert is added, and the Control tower, not the row, carries the fix

#### Scenario: A draft
- **WHEN** a row's open pull request is a draft
- **THEN** the row shows "Checks not read" with the reason "Draft: checks are not read." and no status chip; its badge keeps its normal pill and the line is the only addition, and a draft is not counted in "N not read"

#### Scenario: No record for the pull request
- **WHEN** a row's pull request is open but the office holds no record of it, in a reading it can trust
- **THEN** the row shows "Checks not read" with the reason "Not read yet. It is next in line."

#### Scenario: A merged or closed pull request
- **WHEN** a pull request is merged or closed, or its work is in the Archive
- **THEN** no "Checks not read" line shows

#### Scenario: Conflicts keep their chip
- **WHEN** an open pull request has conflicts and its checks could not be read
- **THEN** only "Needs an update from main" shows

#### Scenario: Never loud
- **WHEN** many rows show "Checks not read" for any of the six reasons
- **THEN** the Needs you count, the lantern, the siren and every sound are unchanged, and no row changes height

#### Scenario: The ready-to-merge list counts only what was read
- **WHEN** the list of ready pull requests is shown while some pull requests show "Checks not read"
- **THEN** a draft is not counted in "N not read", and the reading rules of the list are unchanged

### Requirement: The six reasons are one set that opens the same way everywhere
The thread rows and the Board cards SHALL share one fixed set of six reasons. The reason SHALL show on hover, keyboard
focus or tap and close on Escape, and the line SHALL stay a button at least 24 px tall named "Checks not read: <reason>".

#### Scenario: Six reasons, six sentences
- **WHEN** each of the six reasons applies in turn, and the reason is opened by hover, keyboard focus or tap
- **THEN** its own fixed sentence shows, Escape closes it, and no text from GitHub appears
