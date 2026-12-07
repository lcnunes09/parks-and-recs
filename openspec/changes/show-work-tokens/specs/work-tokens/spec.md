## ADDED Requirements

### Requirement: Work tokens per agent, per day
The office SHALL add up each agent's work tokens per model and per day on this computer's clock, from the token
counts on activity notes. A session's counts SHALL go to the agent the session shows as, and a roster helper's
counts to that helper. Each answer SHALL be counted once, even when several notes repeat a session's totals. The
week SHALL run from Monday 00:00 to Sunday 24:00 local time.

#### Scenario: Counting a turn
- **WHEN** Leo's session reports 10k tokens so far, and later 25k so far, on the same day
- **THEN** Leo's work tokens today are 25k, not 35k

#### Scenario: A session that crosses midnight
- **WHEN** Leo's session reports 10k so far at 11:50 PM and 14k so far at 12:10 AM
- **THEN** 10k count for the first day and 4k for the second

#### Scenario: This week
- **WHEN** Iris used 30k on Monday and 20k on Wednesday, and today is Wednesday
- **THEN** Iris's work tokens this week are 50k

#### Scenario: The office restarts
- **WHEN** the office restarts after Leo used 25k today
- **THEN** Leo still shows 25k today, and a repeated note after the restart does not count again

#### Scenario: Cloud work counts too
- **WHEN** a cloud session that shows as Sam reports 8k through the relay
- **THEN** Sam's work tokens today include those 8k

### Requirement: Work and fun are never mixed
Work tokens (your Claude plan) and the fun budget (the office's own key) SHALL be shown under different names
and never added together. Office life SHALL still cost 0 tokens.

#### Scenario: Both on one card
- **WHEN** Leo used 1.2M work tokens and 1.9k fun tokens today
- **THEN** his card shows "Work today 1.2M" and, on its own line, "Fun wallet 1.9k / 10k"

### Requirement: Tokens on the name tag in the room
Each agent's name tag in the 3D room SHALL show a small token pill with today's work tokens, in short form
("850", "12k", "1.2M"), once the agent has used any today. With 3D off, the Team list shows the same number.

#### Scenario: A busy agent
- **WHEN** Leo used 1,234,000 work tokens today
- **THEN** his name tag shows a token pill "1.2M"

#### Scenario: A quiet agent
- **WHEN** Rosa used no work tokens today
- **THEN** her name tag shows no token pill

### Requirement: Tokens on the agent card
The agent card SHALL have a Tokens section with: work tokens today and this week; one line per model with that
model's chip and its tokens today; what today's number is made of (new, written to cache, re-read from cache,
and written by the model); "from the session log"; and the fun wallet on its own line when the fun budget is on.
An agent with no counts yet SHALL show "No work tokens reported yet".

#### Scenario: Reading one agent
- **WHEN** you open Leo's card after he used 1.1M on Sonnet 5.5 and 80k on Haiku 5.5 today
- **THEN** the Tokens section shows "Work today 1.2M", "This week" with its total, a Sonnet 5.5 line with 1.1M
  and a Haiku 5.5 line with 80k

#### Scenario: Nothing reported
- **WHEN** you open the card of an agent whose sessions have sent no counts
- **THEN** the Tokens section says "No work tokens reported yet", never 0 as if it were measured

### Requirement: Tokens in the Team list
Each Team row SHALL show the agent's work tokens today in small grey print, once it has used any today.

#### Scenario: Team row
- **WHEN** Iris used 42k work tokens today
- **THEN** her Team row shows "42k today"

### Requirement: Work tokens on the Tokens tab
The Tokens tab SHALL open with a Work tokens section: one row per agent with its model chip, work tokens today,
this week and fun tokens today, and a total row. The seven-day table SHALL gain a Work column. The fun budget
section SHALL keep its own heading and numbers. Work tokens SHALL show even when the fun budget is off.

#### Scenario: The whole team at once
- **WHEN** you open the Tokens tab
- **THEN** every agent has a row with today and this week, and the total row adds them up

#### Scenario: Fun budget off
- **WHEN** there is no fun key
- **THEN** the Work tokens section still shows, and the fun section says the fun budget is off

### Requirement: Work tokens on the Board
The Board tab SHALL show each agent's work tokens today in its own column, next to the fun wallet, as the
approved prototype already draws it.

#### Scenario: Board row
- **WHEN** you open the Board after Leo used 1.2M work tokens today
- **THEN** Leo's row shows 1.2M under "Work tokens today"

### Requirement: Work tokens follow the model rule
Each model line SHALL use the same chip as the rest of the office. Tokens on a model that breaks the house rule
(Opus or Fable without your OK) SHALL show the red "Not approved" chip.

#### Scenario: Unapproved model in the numbers
- **WHEN** Otto used 30k tokens on Fable 5.2 and you never approved Fable for him
- **THEN** his card and his Tokens tab row show a red "Not approved: Fable 5.2" chip next to 30k

### Requirement: Plan meter with real numbers only
When the office's status line is on, the Tokens tab SHALL show two meters, "5-hour limit" and "Weekly limit",
each with the percentage Claude Code reported, when it resets, and how old the reading is. A meter with no
reading SHALL say "unknown". The office SHALL NOT work out or guess a percentage, and a reading whose reset time
has passed SHALL go back to "unknown".

#### Scenario: A fresh reading
- **WHEN** your terminal session reports 42% of the 5-hour limit, resetting at 6:00 PM, at 3:10 PM
- **THEN** the 5-hour meter shows 42%, "resets 6:00 PM" and "as of 3:10 PM"

#### Scenario: No reading yet
- **WHEN** no status line reading has arrived
- **THEN** both meters say "unknown" and explain that they fill in from a terminal session with the office's
  status line

#### Scenario: Only one limit reported
- **WHEN** a reading has the 5-hour limit but not the weekly one
- **THEN** the weekly meter says "unknown"

#### Scenario: The limit has reset
- **WHEN** the 5-hour reading's reset time has passed and no new reading came
- **THEN** the 5-hour meter says "unknown"

### Requirement: The office's status line
Setting up the office SHALL offer to add its status line to Claude Code. It SHALL show one short line, such as
"Office · Plan 42% · week 18%", send only the two percentages and their reset times to the office on this
computer, and never send anything else from Claude Code's status information. If you already have a status
line, the office SHALL leave yours alone and say how to add the office's to it. The Control tower SHALL say
whether the plan meter is on.

#### Scenario: Saying yes
- **WHEN** you accept the status line during setup and have none
- **THEN** Claude Code's settings gain the office's status line, and the Control tower says "Plan meter: on"

#### Scenario: You already have one
- **WHEN** your settings already have a status line
- **THEN** setup leaves it unchanged and the Control tower says "Plan meter: off"

#### Scenario: Nothing else leaves
- **WHEN** the status line runs during a session in a folder with secrets
- **THEN** the office receives only the two percentages and reset times, never the folder, model, session or cost

#### Scenario: The office is closed
- **WHEN** the office is not running
- **THEN** the status line still prints its line and Claude Code carries on normally
