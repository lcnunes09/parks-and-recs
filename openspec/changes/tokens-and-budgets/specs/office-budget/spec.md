# Spec Delta

## Purpose

The office's own small, capped token budget: who may spend it, on what, how the limit holds, and how you see it.

## ADDED Requirements

### Requirement: A separate key, off without it
The office SHALL make model calls only with the fun API key from its settings file, and only from the office
server. Without a key it SHALL make no calls, SHALL use only written lines, and the Tokens tab SHALL say the
budget is off and how to turn it on.

#### Scenario: No key
- **WHEN** the settings file has no fun API key and two free agents sit at the café
- **THEN** they chat with written lines, no call is made, and the Tokens tab says "The fun budget is off"

#### Scenario: The page never holds the key
- **WHEN** the office page is open with a key set
- **THEN** nothing the page receives contains the key

### Requirement: The model never sees your work
A model call SHALL contain only office facts: agents' names, jobs and personalities from the roster, the place,
their moods, the time of day, the lines already said in that conversation, and for reflections the day's counts
(turns, tools used, number of projects, time worked). It SHALL NOT contain prompts, replies, code, commands, file
names, project names or anything from the activity notes beyond those counts.

#### Scenario: A reflection after a busy day
- **WHEN** Leo worked on two projects today and the evening reflection is written
- **THEN** the call names Leo, his job, his counts and "2 projects", and neither project's name

### Requirement: Never over the limit
Before a call the office SHALL check that every budget it would charge has room for the most that call could
use. If not, it SHALL NOT make the call. After a call it SHALL record what the model reported it used. Each
agent's fun wallet SHALL be 10k tokens a day, the shared growth pool 5k a day, and the Agent of the Week bonus
2k once per win. Days SHALL follow this computer's local time and reset at midnight.

#### Scenario: An empty wallet
- **WHEN** Priya has 40 tokens left today and sits with Leo at the café
- **THEN** their conversation uses written lines and no call is made

#### Scenario: A new day
- **WHEN** Priya's wallet was empty yesterday and the clock passes midnight
- **THEN** her wallet shows 0 / 10k used and model-written lines can return

#### Scenario: Counting what was used
- **WHEN** a call reports 120 tokens in and 30 out for a conversation between Leo and Priya
- **THEN** 150 tokens are recorded, split between their wallets

### Requirement: Model-written banter, with a safe fallback
When free agents start a conversation and every speaker's wallet has room, the office MAY ask the model for two
to four short lines, at most one call a minute. A line SHALL be one sentence of at most 80 characters with no
secret-looking text; otherwise, or when the call fails or takes longer than 10 seconds, the conversation SHALL use
written lines. A model-written line SHALL carry a "fun tokens" mark in the chat.

#### Scenario: A good answer
- **WHEN** the model returns three suitable lines for Leo and Priya at the café
- **THEN** they say them in turn as bubbles and in the log, each marked "fun tokens"

#### Scenario: The call fails
- **WHEN** the call times out
- **THEN** Leo and Priya chat with written lines and nothing is charged

### Requirement: Today's thought
Once each evening at 18:00 local time, or when the office starts later that day, each agent that finished at
least one turn today SHALL write one reflection of at most 160 characters from the growth pool, shown in the chat
and as "Today's thought" on its card until the next one. When the pool has no room, the remaining agents SHALL
skip that day.

#### Scenario: A quiet agent
- **WHEN** Rosa finished no turns today
- **THEN** she writes no reflection and nothing is charged for her

### Requirement: Agent of the Week
Each Monday, the agent that finished the most turns in the previous Monday-to-Sunday week SHALL get a ★ next to its
name for the week, a one-time 2k bonus usable after its wallet is spent, and one short thank-you line in the
chat. Ties SHALL go to the agent that finished its last turn earliest. An unused bonus SHALL end on Sunday at
midnight.

#### Scenario: Picking the star
- **WHEN** last week Leo finished 41 turns and Priya 37
- **THEN** on Monday Leo has a ★ and a 2k bonus, and says thank you in the chat

### Requirement: The Tokens tab
The office SHALL have a Tokens tab showing, for today, the whole team's fun wallet used against its total, the
growth pool used against 5k, the bonus used against 2k, and this month's fun use; each with a bar; and a table of
the last seven days. Each agent's card SHALL show its fun wallet as "used / 10k".

#### Scenario: Reading today
- **WHEN** the team has used 12.4k of 80k fun tokens and 3.1k of the growth pool
- **THEN** the Tokens tab shows "12.4k / 80k" and "3.1k / 5k" with matching bars
