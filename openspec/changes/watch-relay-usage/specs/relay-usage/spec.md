## ADDED Requirements

### Requirement: Every relay request has a reading budget that a test enforces
Each kind of relay request SHALL have a written budget for how many rows of storage it may look at. The budget
SHALL NOT depend on how many notes are stored: a request that is cheap with 20 notes SHALL be just as cheap with
the full 5,000. The test suite SHALL fail when a request looks at the whole table of notes or when its work grows
with the table.

#### Scenario: The table grows
- **WHEN** the same request is made against a relay holding 100 notes and against one holding the full 5,000
- **THEN** it looks at no more rows in the second case than the first, up to its written budget

#### Scenario: A request reads the whole table
- **WHEN** any relay request is changed so that it looks at every stored note
- **THEN** the test suite fails and names the request

#### Scenario: A new kind of request
- **WHEN** a new kind of relay request is added without a written budget
- **THEN** the test suite fails until it has one

### Requirement: One written request budget per client
How often each kind of client may ask the relay SHALL be written down in one place: an office listening, an office
collecting, a computer sending its own notes, and a cloud session sending. It SHALL state how each one backs off
when the relay struggles. A test SHALL add up the worst case for the computers and cloud sessions you run and fail
when it passes a quarter of the daily allowance of any kind.

#### Scenario: Your usual setup
- **WHEN** the budget is added up for three computers and a busy day of cloud sessions
- **THEN** the total stays under a quarter of each daily allowance

#### Scenario: Someone speeds up the polling
- **WHEN** a client's asking rate is raised so the worst case passes a quarter of an allowance
- **THEN** the test suite fails and says which client and which allowance

#### Scenario: The relay struggles
- **WHEN** the relay answers with errors
- **THEN** each client asks less often, never more, as the written budget says

### Requirement: The relay counts its own work
From 00:00 UTC each day the relay SHALL count the requests it answered, the rows its storage looked at and the
rows it stored. It SHALL keep each day's totals for the last 14 days. Counting SHALL cost the relay almost nothing:
it SHALL NOT make a request more expensive by more than a few rows.

#### Scenario: A day of use
- **WHEN** the relay answers 200 requests during the day
- **THEN** today's count of requests is at least 200 after the relay next saves its counts

#### Scenario: A new day
- **WHEN** 00:00 UTC passes
- **THEN** a new day's counts start from zero and yesterday's totals move into the history

#### Scenario: Old days go
- **WHEN** a day's totals are more than 14 days old
- **THEN** the relay no longer holds them

### Requirement: The relay says what it counted, and what it cannot see
When asked with the read key, the relay SHALL answer with its status, warning level, today's counts against the
allowances, 14 days of totals, how often it may be asked, and a statement that the
counts are what the relay saw and may be lower than Cloudflare's own. Without the read key it SHALL answer only
that it is running, and it SHALL never contain a note or a key.

#### Scenario: A reader asks
- **WHEN** a reader with the read key asks for the relay's health
- **THEN** it gets the status, the warning level, today's requests, rows read and rows stored with their allowances, the history, the least time to wait between asks, and the line that Cloudflare's own numbers are in your Cloudflare dashboard

#### Scenario: Anyone else asks
- **WHEN** a request without the read key asks for the relay's health
- **THEN** the answer says only that the relay is running

### Requirement: The relay's warning level
The relay SHALL give one warning level: **Fine** (every allowance under half used and today's pace not passing 90%
by the end of the day), **Slow down** (any allowance at half or more, or the pace passing 90%) or **Almost out**
(any allowance at 80% or more). The pace rule SHALL apply only after the first three hours of the day.

#### Scenario: Half used
- **WHEN** today's rows read reach 52% of the allowance
- **THEN** the warning level is Slow down

#### Scenario: Nearly out
- **WHEN** any allowance reaches 80%
- **THEN** the warning level is Almost out

#### Scenario: Counts a little behind
- **WHEN** the relay was restarted by Cloudflare a moment ago
- **THEN** the counts may be slightly low, and the answer says they are a floor

### Requirement: Any reader can use the health answer
The health answer SHALL be self-explanatory: every figure SHALL carry its name and unit, the allowance it is
measured against and the day it belongs to, and the answer SHALL say in words what each warning level means and
when the counts start again. A reader that knows nothing else about the relay, such as an agent you create later,
SHALL be able to report the relay's health from the answer alone. Asking for it SHALL cost almost nothing, and
the answer SHALL say how seldom it may be asked.

#### Scenario: A reader that knows nothing else
- **WHEN** a plain reader fetches the health answer
- **THEN** it can say "requests today, rows read today, level, what the level means, and when the counts start again" using only the answer

#### Scenario: A reader asks too often
- **WHEN** a reader asks more often than the answer says it may
- **THEN** the relay still answers cheaply, and counts the asks like any other request

### Requirement: The office says how the relay is doing
When a relay is set up, the office SHALL ask for its health at most once every 10 minutes and show **Fine**,
**Slow down** (with "almost out" added at 80%) or **Unavailable** (the relay cannot be reached, answers with
errors, or reports an allowance used up), with today's counts against the allowances and the local time the counts
start again. A refused read key keeps its own message and is not a state.

#### Scenario: Everything is quiet
- **WHEN** the relay reports 4% of its daily rows read used at 14:00
- **THEN** the office shows "Relay: Fine" with the day's counts

#### Scenario: Half used
- **WHEN** the relay reports 52% of the daily rows read used
- **THEN** the office shows "Relay: Slow down" with the percentage and the time the counts start again, and a pointer to the guide

#### Scenario: A fast morning
- **WHEN** it is 04:00 UTC, 20% is used, and the same pace would pass 90% before midnight
- **THEN** the office shows "Slow down" before any allowance reaches half

#### Scenario: The relay is down
- **WHEN** the relay cannot be reached or answers with errors
- **THEN** the office shows "Relay: Unavailable" and says the Cloud crew may be out of date

#### Scenario: The read key is wrong
- **WHEN** the relay refuses the office's read key
- **THEN** the office shows the refused-key message and no health state

#### Scenario: What the office cannot say
- **WHEN** the office shows any count
- **THEN** it says the count is from the relay and that Cloudflare's own numbers are in the Cloudflare dashboard

#### Scenario: No relay
- **WHEN** no relay is set up
- **THEN** the office shows no relay health and asks nothing

### Requirement: The office slows down by itself
While the relay's state is Slow down, the office SHALL make its own asks to the relay less often, as the written
budget says, and SHALL go back to normal when the state returns to Fine. While it is Unavailable the office SHALL
keep to its longest back-off. Slowing down SHALL NOT drop notes from the office's own computer that are still
worth sending.

#### Scenario: Slow down appears
- **WHEN** the state changes from Fine to Slow down
- **THEN** the office asks the relay less often than before and says so once in its log

#### Scenario: Back to Fine
- **WHEN** the state changes back to Fine
- **THEN** the office returns to its normal rhythm and says so once in its log

### Requirement: The guide says what to do
The guide SHALL say what each state means and what to do about it: how to open Cloudflare's own usage numbers,
how to see which computers are asking, what the office already does by itself, how to pause an office, when the
counts start again, and when paying for a plan is the answer. Every message that asks you to slow down SHALL point
to it.

#### Scenario: The warning shows
- **WHEN** the office shows Slow down
- **THEN** it names the guide, and the guide's first step is the one to try first
