## Purpose

Show which threads (Claude Code sessions) used the most work tokens, and make the plan meter say plainly where its
numbers come from and what it cannot know.

## ADDED Requirements

### Requirement: Threads using the most
The Tokens tab SHALL list threads by work tokens, most first, each with its title, its work tokens in short form
("1.1B", "91M") and its share of all work tokens in the same period, rounded to a whole percent. The period SHALL
be today or this week, using the same day and week as the rest of the Tokens tab. The list SHALL show the six
biggest threads and offer "Show all" for the rest.

#### Scenario: The biggest thread first
- **WHEN** this week "Make the office one continuous place" used 1.1B work tokens and "Add a louder needs-you alert" used 50M, out of 1.7B in all
- **THEN** the list shows "Make the office one continuous place · 1.1B · 65%" above "Add a louder needs-you alert · 50M · 3%"

#### Scenario: Today or this week
- **WHEN** you switch the list from "This week" to "Today"
- **THEN** each thread shows only today's work tokens and its share of today's total

#### Scenario: More than six threads
- **WHEN** nine threads used work tokens this week
- **THEN** six are listed, and "Show all" shows the other three

#### Scenario: A thread with no title
- **WHEN** a session reported tokens but never a title
- **THEN** it shows as "Untitled session" with the agent it showed as

#### Scenario: Helpers count for their thread
- **WHEN** a thread's helper used 20k tokens and the thread itself used 80k
- **THEN** that thread shows 100k

### Requirement: Threads show their agent
Each thread in the list SHALL show the small portrait of the agent it showed as. Clicking a thread SHALL open
that agent's card.

#### Scenario: A thread that showed as Leo
- **WHEN** "Show tool-specific effects on agents" showed as Leo
- **THEN** its row has Leo's portrait, and clicking it opens Leo's card

### Requirement: Only counts, nothing new sent
The thread list SHALL be built only from the titles and token totals sessions already send to the office. No new
data SHALL leave any computer or cloud thread, and the office SHALL NOT use any login, key or address to read
the Claude app's own usage panel.

#### Scenario: No new fields
- **WHEN** the thread list is on
- **THEN** the notes sessions send are the same as before this change

### Requirement: The plan meter says where its number came from
Each plan meter SHALL say where its reading came from and when ("From your terminal, as of 3:10 PM"). When no
reading has arrived since the last reset and only cloud threads have worked, the meter SHALL say "Open a terminal
session to read your plan limits" instead of a percentage.

#### Scenario: A reading from the terminal
- **WHEN** the terminal status line reported 10% of the 5-hour limit at 3:10 PM
- **THEN** the 5-hour meter shows 10% and "From your terminal, as of 3:10 PM"

#### Scenario: A cloud-only day
- **WHEN** only cloud threads worked since the 5-hour limit last reset
- **THEN** the 5-hour meter shows "Open a terminal session to read your plan limits" and no percentage

### Requirement: A weekly Fable row that never guesses
The Tokens tab SHALL show a "Weekly · Fable" row. Until Claude Code reports that limit to status lines, the row
SHALL say "Not reported by Claude Code yet" and show no bar.

#### Scenario: Fable limit not reported
- **WHEN** the status line readings carry no Fable limit
- **THEN** the "Weekly · Fable" row says "Not reported by Claude Code yet" with no percentage

#### Scenario: Fable limit reported later
- **WHEN** a status line reading carries a Fable weekly percentage of 6%
- **THEN** the row shows 6% and its reset time, like the other meters
