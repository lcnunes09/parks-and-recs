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
by the end of the day), **Heads-up** (any allowance at half or more, or the pace passing 90%) or **Warning**
(any allowance at 80% or more). The pace rule SHALL apply only after the first three hours of the day.

#### Scenario: Half used
- **WHEN** today's rows read reach 52% of the allowance
- **THEN** the warning level is Heads-up

#### Scenario: Nearly out
- **WHEN** any allowance reaches 80%
- **THEN** the warning level is Warning

#### Scenario: A fast morning
- **WHEN** it is 04:00 UTC, 20% is used, and the same pace would pass 90% before midnight
- **THEN** the warning level is Heads-up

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

### Requirement: The office watches the relay and says how it is doing
When a relay is set up, the office SHALL ask for its health at most once every 10 minutes and show **Fine**,
**Heads-up**, **Warning** or **Unavailable** (the relay cannot be reached, answers with errors, or reports an
allowance used up), with today's counts against the allowances and the local time the counts start again. The
office only watches: what the relay reports SHALL NOT change how the office talks to the relay or behaves. A
refused read key keeps its own message and is not a level.

#### Scenario: Everything is quiet
- **WHEN** the relay reports 4% of its daily rows read used at 14:00
- **THEN** the office shows "Relay: Fine" with the day's counts

#### Scenario: Half used
- **WHEN** the relay reports 52% of the daily rows read used
- **THEN** the office shows "Relay: Heads-up" with the percentage and the time the counts start again

#### Scenario: The relay is down
- **WHEN** the relay cannot be reached or answers with errors
- **THEN** the office shows "Relay: Unavailable" and says the Cloud crew may be out of date

#### Scenario: The read key is wrong
- **WHEN** the relay refuses the office's read key
- **THEN** the office shows the refused-key message and no level

#### Scenario: Nothing else changes
- **WHEN** the relay's level goes from Fine to Warning
- **THEN** the office asks the relay, sends its notes and shows its crew exactly as before

#### Scenario: What the office cannot say
- **WHEN** the office shows any count
- **THEN** it says the count is from the relay and that Cloudflare's own numbers are in the Cloudflare dashboard

#### Scenario: No relay
- **WHEN** no relay is set up
- **THEN** the office shows no relay health and asks nothing

### Requirement: The office alerts you when the relay needs attention
When the relay's level rises to Heads-up, Warning or Unavailable, the office SHALL put one item in Needs you that
names the level, today's counts, the time the counts start again and where the guide is. It SHALL alert once for
each level reached in a day, SHALL NOT repeat while the level stays the same, and SHALL clear the item when the
level returns to Fine or the counts start again. It SHALL NOT start any work or change any setting by itself.

#### Scenario: A rising level
- **WHEN** the level goes from Fine to Heads-up
- **THEN** Needs you gets one item that names Heads-up, today's counts and the guide

#### Scenario: It gets worse
- **WHEN** the level then goes from Heads-up to Warning the same day
- **THEN** the item is updated once to say Warning

#### Scenario: Staying the same
- **WHEN** the level is still Heads-up at the next check
- **THEN** no new alert appears

#### Scenario: Clearing
- **WHEN** the counts start again at 00:00 UTC and the level is Fine
- **THEN** the item clears by itself

#### Scenario: An office restarts
- **WHEN** the office restarts while the level is still Heads-up and you have already seen the alert
- **THEN** it does not alert again for that day

#### Scenario: Where it shows
- **WHEN** the office alerts you
- **THEN** the item shows in the Needs you list, drawn in the Threads panel as an orange row in a Relay group, and its Show me opens the Control tower's Relay health card

#### Scenario: How loud it is
- **WHEN** the item is in Needs you
- **THEN** it counts in the Needs you number, and brings no lantern, no sound and no jump to a teammate, because no teammate is waiting

#### Scenario: The level eases
- **WHEN** the level goes from Unavailable to Heads-up on a day that already alerted for Heads-up
- **THEN** the item shows the current level without a new alert, and Fine clears it

#### Scenario: The refused key
- **WHEN** the relay refuses the office's read key
- **THEN** no relay item appears, because a refused key is not a level

### Requirement: The guide says what to do
The guide SHALL say what each level means and what to do about it: how to open Cloudflare's own usage numbers,
how to see which computers are asking, how to pause an office, when the counts start again, and when paying for a
plan is the answer. Every alert SHALL point to it.

#### Scenario: The alert shows
- **WHEN** Needs you shows a relay alert
- **THEN** it names the guide, and the guide's first step is the one to try first
