# Spec Delta

## ADDED Requirements

### Requirement: The top bar shows how many pull requests are ready to merge
The top bar SHALL show a soft green pill reading "N ready to merge" on every page whenever at least one pull request
has the status "Ready to merge", using exactly the rule the rows use. On a phone it reads "N ready". With none ready
there SHALL be no pill and no placeholder.

#### Scenario: Three ready on any page
- **WHEN** three pull requests are ready to merge and the owner is on Board, Archive, Tokens or the Office
- **THEN** the top bar shows "3 ready to merge"

#### Scenario: None ready
- **WHEN** no pull request is ready to merge
- **THEN** the top bar shows no pill and looks as it does today

#### Scenario: Same rule as the rows
- **WHEN** a pull request's row shows "Ready to merge"
- **THEN** it is counted in the pill, and a pull request that shows no such chip (draft, conflicts, failing or running checks, old reading) is not counted

#### Scenario: A phone
- **WHEN** the office is open on a phone
- **THEN** the pill sits in the header beside the menu and reads "N ready"

### Requirement: The pill opens a short list of the ready pull requests
Selecting the pill SHALL open a short list headed "Ready to merge" with the number of pull requests. It SHALL show
four entries and then "+N more" when there are more. Each entry SHALL show the pull request number, the owning
thread's title (or "Pull request N" when there is none), the repository, when the office last read it, and a link
that opens the pull request on GitHub.

#### Scenario: Four or fewer
- **WHEN** the owner selects the pill with three ready pull requests
- **THEN** the list shows all three entries, newest reading first, each with an "Open on GitHub" link

#### Scenario: More than four
- **WHEN** eight pull requests are ready and the owner opens the list
- **THEN** four entries show, followed by "+4 more" that reveals the rest

#### Scenario: Closing the list
- **WHEN** the list is open and the owner presses Escape or selects outside it
- **THEN** the list closes and focus returns to the pill

#### Scenario: Opening an entry
- **WHEN** the owner selects an entry's link
- **THEN** the pull request opens on GitHub and the office does nothing else

### Requirement: The pill is never part of Needs you, the lantern, the N key or any sound
The ready-to-merge count SHALL be its own soft green count. It SHALL NOT add to the Needs you count, light the
lantern, change what the N key does, or make any sound, and it SHALL NOT use the orange of something waiting for an
answer.

#### Scenario: Ready adds no ask
- **WHEN** a pull request becomes ready to merge
- **THEN** Needs you, the lantern, the N key and the sound are exactly as before

#### Scenario: Two counts stay apart
- **WHEN** two things need the owner and three pull requests are ready
- **THEN** Needs you shows two, the pill shows three, and no figure adds them together

### Requirement: The browser tab title carries the ready count
While the office page is open in a tab and at least one pull request is ready to merge, the tab title SHALL start with
a tick and the count, for example "✓ 3 · Parks & Recs", next to the existing tab count for things that need the
owner and never added to it. With none ready the title carries no ready count.

#### Scenario: Seen from another tab
- **WHEN** three pull requests are ready and the owner is in another tab
- **THEN** the office tab's title shows "✓ 3" before the office name

#### Scenario: Both counts
- **WHEN** two things need the owner and three pull requests are ready
- **THEN** the tab title shows both figures separately and each keeps its own meaning

#### Scenario: Back to none
- **WHEN** the last ready pull request is merged or stops being ready
- **THEN** the tab title drops the ready count

### Requirement: A new arrival gets one quiet pulse and nothing else
When a pull request newly becomes ready, the pill SHALL pulse once, softly, with no sound, pop-up or Chat line. The
first reading after the office opens SHALL NOT pulse for pull requests that were already ready. The pulse SHALL be
skipped when the owner asks for reduced motion.

#### Scenario: A new one turns green
- **WHEN** a pull request newly becomes ready while the office is open
- **THEN** the pill's number goes up and the pill pulses once, silently

#### Scenario: Already ready when opened
- **WHEN** the owner opens the office and pull requests are already ready
- **THEN** the pill shows the number with no pulse

#### Scenario: Reduced motion
- **WHEN** the owner has asked her computer to reduce motion
- **THEN** the number changes with no pulse

### Requirement: A merged pull request shows "Merged" once and then leaves
When the owner merges a ready pull request on GitHub, its entry SHALL read "Merged" for one refresh, then fold out
of the list and drop the number. A pull request that stops being ready for any other reason SHALL leave on the
next reading with no "Merged" word. At zero the pill fades out.

#### Scenario: She merges one
- **WHEN** a listed pull request is merged on GitHub and the office reads it
- **THEN** its entry says "Merged" for one refresh and the number drops

#### Scenario: Folding away
- **WHEN** the refresh after "Merged" arrives
- **THEN** the entry is gone, and at zero the pill fades out

#### Scenario: It stops being ready
- **WHEN** a listed pull request gains conflicts, starts new checks or is closed without merging
- **THEN** it leaves the list on the next reading and is not shown as merged

### Requirement: The pill says what the office can and cannot know
The list SHALL carry one short line saying that it shows only pull requests the office reads from GitHub, refreshed
every couple of minutes, so a new one can take a few minutes to appear. When GitHub cannot be read, or the last
reading is old, the pill and the tab count SHALL go away and never show last-known numbers.

#### Scenario: The honest line
- **WHEN** the owner opens the list
- **THEN** it says the office only knows pull requests it has read from GitHub and that a new one can take a few minutes

#### Scenario: Cannot read GitHub
- **WHEN** the office cannot read GitHub or its last reading is old
- **THEN** no pill and no tab count show, and the Control tower says what is missing as it does today

#### Scenario: Missing is not zero
- **WHEN** the pill is missing because GitHub cannot be read
- **THEN** the office does not claim that no pull request is ready
