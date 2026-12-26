# Spec Delta

## ADDED Requirements

### Requirement: Free choice is a second, separate switch
The office SHALL offer "Let agents do what they like in free time" as a separate switch that is off by default and can be
turned on only while Local fun is on. Turning Local fun off SHALL turn free choice off too.

#### Scenario: Off by default
- **WHEN** Local fun is on and the owner has not touched the free-choice switch
- **THEN** free agents decide where to go exactly as today

#### Scenario: Needs Local fun
- **WHEN** Local fun is off
- **THEN** the free-choice switch is greyed out and says why

#### Scenario: Local fun turned off
- **WHEN** the owner turns Local fun off while free choice is on
- **THEN** free choice turns off, agents go back to the usual dice at once, and the office says so in one line

### Requirement: Agents say in their own words what they want to do
When free choice is on and a free agent, one that is not working, is ready for its next break, the office SHALL show
the agent's character, needs, mood, the time of day and a short diary of its recent activities to the local model,
and SHALL let the model answer with one short sentence about what the agent wants to do. There SHALL be no fixed
list of activities.

#### Scenario: Any activity can be wished for
- **WHEN** the model answers with an activity the office has never shown
- **THEN** the office shows it as well as it can and does not reject it only because it is new

#### Scenario: No answer
- **WHEN** the model does not answer in time, or its answer is empty
- **THEN** the usual dice decide and no error is shown

### Requirement: The office decides how to show it
The office, not the model, SHALL decide where the agent goes and how it looks: it SHALL walk the agent to the nearest
place that fits the wish and has room, SHALL use the matching movement or pose if the office has one, and SHALL
otherwise show a plain "doing something" pose with a speech bubble carrying the agent's words.

#### Scenario: A place fits
- **WHEN** an agent wants a drink and the café has room
- **THEN** it walks to the café and sits, as agents do there today

#### Scenario: The fitting place is full
- **WHEN** the fitting place has no free seat
- **THEN** the agent goes to the next fitting place, or if none has room, does the activity in a free spot on the floor

#### Scenario: Nothing fits
- **WHEN** an agent wants something the office has no place or movement for
- **THEN** it stays in a free spot on the floor in a plain pose with its words in a speech bubble, and nothing is created

#### Scenario: Chatting
- **WHEN** an agent wants to talk to someone and a teammate is free
- **THEN** it walks to that teammate, and when it names a teammate who is free it goes to that one

### Requirement: The office may refuse or soften what it cannot or should not show
The office SHALL check every answer before showing it. It SHALL ignore answers that are unsuitable (abusive, sexual,
violent, about self-harm or about real people), SHALL turn wishes that reach outside the office (messaging someone,
reading files, opening pages, running commands, buying things) into a request for the owner instead of showing or
doing them, and SHALL drop text that holds links, commands, file paths or long codes.

#### Scenario: Unsuitable
- **WHEN** the model answers with unsuitable content
- **THEN** nothing is shown, the dice decide, and only a count of refusals is kept

#### Scenario: Reaches outside
- **WHEN** the model answers that the agent wants to send an email, read a file or browse a page
- **THEN** the office files it as a request for the owner, the agent carries on with something it can do in the
  office, and nothing leaves the office

#### Scenario: Tricky text
- **WHEN** the model answers with a command, a link or a path
- **THEN** it is ignored, the dice decide, and nothing leaves the office

### Requirement: Agents have their own needs and share them
Each free agent SHALL have its own wants besides the usual needs (coffee, food, rest and so on): things it feels
like having, doing or having help with, written by the agent in its own words and kept short. The office SHALL
make an agent's open wants known to the other free agents, so agents can notice what a teammate wants and react to it
in character, for example by joining a walk, sharing a break or talking about it. An agent's open wants SHALL be
visible to the owner on the agent's card.

#### Scenario: A want is stated
- **WHEN** an agent says it wants something, in its own words
- **THEN** the want is kept as one of its open wants and shown on its card

#### Scenario: A teammate notices
- **WHEN** a free agent has an open want and another free agent is ready for a break
- **THEN** the other agent is told about it and may choose to join, help or talk about it

#### Scenario: A want is met or let go
- **WHEN** an agent has done what it wanted, or has not mentioned a want for a long time
- **THEN** the want is closed and no longer shared

#### Scenario: Owner reads the wants
- **WHEN** the owner opens an agent's card
- **THEN** it lists the agent's open wants, in the agent's words

### Requirement: What the office cannot do becomes a request for the owner
When an agent wants something that is not possible inside the office, the office SHALL file it as a request for the
owner, shown in the same place as other things waiting for the owner, marked as a request from that agent in its own
words. The owner SHALL be able to accept it, decline it or snooze it. A request SHALL NEVER be carried out by the
model or by the office; accepting only records the owner's answer and tells the agent, and anything the owner
decides to do about it, the owner does outside the office.

#### Scenario: A request appears
- **WHEN** an agent wants something outside the office, such as to see a real place or to be given a new tool
- **THEN** a request from that agent appears for the owner, with the agent's words and when it asked

#### Scenario: Accept
- **WHEN** the owner accepts a request
- **THEN** the request is marked accepted, the agent is told in a short line and is pleased, and nothing else happens

#### Scenario: Decline
- **WHEN** the owner declines a request
- **THEN** the request closes, the agent is told, and it does not ask for the same thing again that day

#### Scenario: Snooze
- **WHEN** the owner snoozes a request
- **THEN** it leaves the list and comes back later, once, and the agent does not ask again meanwhile

#### Scenario: Never done on its own
- **WHEN** a request is left unanswered for any length of time
- **THEN** nothing is carried out, and it simply stays or expires after a few days

#### Scenario: Not a flood
- **WHEN** an agent has already filed several requests today or has one open for the same thing
- **THEN** no further request for it is filed

### Requirement: The chat shows what free agents talk about
When free agents talk to each other, the office chat SHALL show what they said, with who spoke, marked as made by the
local model, and SHALL keep what the agents say to short lines. The chat SHALL stay calm: a limited number of lines
per hour overall and per pair, and no new line while the previous one is still being read.

#### Scenario: Two agents meet
- **WHEN** two free agents meet and one has an open want
- **THEN** a short exchange about it appears in the chat, in character

#### Scenario: Too much talk
- **WHEN** the limit of chat lines for the hour is used up
- **THEN** agents still meet and gesture as today, and no more lines are written until the hour turns

#### Scenario: Unsuitable talk
- **WHEN** a line is unsuitable, holds a link, command or path, or is too long
- **THEN** it is dropped, the chat shows nothing, and nothing leaves the office

### Requirement: Words and length are limited
A wish SHALL be one short sentence of at most 80 characters, and the speech bubble SHALL show at most 60 characters,
as plain text only.

#### Scenario: Too long
- **WHEN** the model answers with several sentences or a long paragraph
- **THEN** only the first sentence is used and it is shortened to the limit

### Requirement: Agents remember what they did
The office SHALL keep a short diary for each agent of the activities it chose, merging repeats and keeping only the
most recent, SHALL use the diary to shape later choices, SHALL let the owner read and clear it, and SHALL store only
the cleaned activity, never the model's raw answer or the prompt.

#### Scenario: A new activity
- **WHEN** an agent does something the office has not seen it do before
- **THEN** the diary gains an entry for it

#### Scenario: A favourite
- **WHEN** an agent chooses the same activity again
- **THEN** its diary entry counts the repeat and the activity can become a favourite

#### Scenario: Clearing
- **WHEN** the owner clears an agent's diary
- **THEN** the diary is empty at once and later choices start fresh

### Requirement: Needs and work still come first
A free choice SHALL NOT override an agent's urgent needs. An agent that starts working, starts thinking, is called to
work or needs the owner SHALL stop the activity at once, clear its speech bubble and go to its desk.

#### Scenario: Very low need
- **WHEN** an agent's need is very low and the wish would not help it
- **THEN** the office picks a spot that fills the need, as it does today

#### Scenario: Work arrives
- **WHEN** an agent is on a chosen activity and gets work or is called to work
- **THEN** the activity stops and it heads straight back to its desk

#### Scenario: Late answer
- **WHEN** the model's answer arrives after the agent has become busy
- **THEN** the answer is dropped

### Requirement: Free choice follows the Local fun switch
When Local fun is turned off, the office SHALL turn free choice off at once, discard waiting requests and late
answers, clear speech bubbles from choices, and let the dice decide. Turning the free-choice switch off SHALL do the
same.

#### Scenario: Local fun turned off mid-activity
- **WHEN** the owner turns Local fun off while an agent is doing a chosen activity
- **THEN** the bubble clears, the agent finishes its walk, and the dice decide what comes next

#### Scenario: Diary after turning off
- **WHEN** free choice is off
- **THEN** the diaries stay readable but are not used for anything

### Requirement: Choices are limited and calm
The office SHALL ask the model for at most one wish at a time, SHALL NOT ask more often than agents leave their desks
today, SHALL leave a pause between one agent's wishes, SHALL stop asking when the daily limit is used up, and SHALL use
the dice whenever the model is slow or not available.

#### Scenario: Model is slow
- **WHEN** the model has not answered in time
- **THEN** the agent follows the dice and no error is shown

#### Scenario: Not a flood
- **WHEN** many agents are free at once
- **THEN** wishes are taken one after another, and agents that wait for their turn follow the dice

#### Scenario: Daily limit
- **WHEN** an agent has used its daily limit of local calls
- **THEN** it follows the dice for the rest of the day

### Requirement: Choices are visible
The office SHALL show what each agent chose, in the agent's card and in a "Free-time log" the owner can open, with the
agent, its words as shown, how the office showed them (as written, filed as a request, or not shown), the place and the time,
and SHALL mark those choices as made by the local model.

#### Scenario: Reading the log
- **WHEN** the owner opens the Free-time log
- **THEN** each entry names the agent, what it said, how the office showed it, the place and the time

#### Scenario: On the card
- **WHEN** an agent is on a chosen activity
- **THEN** its card says what it is doing, in one short line

### Requirement: A choice carries nothing out into the world
A free choice SHALL change only where an agent is, what it does inside the office, its diary and open wants, its
chat lines and requests filed for the owner, as text. It SHALL NOT send messages, read or write files, open pages, run commands or reach other projects,
and the local service SHALL have no internet and no folders.

#### Scenario: A tricky answer
- **WHEN** the model answers with a command, a link or a request to message someone
- **THEN** it is ignored or filed as a request for the owner, and nothing leaves the office

### Requirement: Choices cost no money and use no paid allowance
Free choices SHALL NOT use any paid allowance, SHALL NOT call the paid model and SHALL NOT make office life itself use tokens.

#### Scenario: Cost of talk and requests
- **WHEN** agents talk about their wants and file requests
- **THEN** it counts only as local calls under the same daily cap, never against any paid allowance

#### Scenario: Paid wallets
- **WHEN** a day of free choices has run
- **THEN** no agent's paid allowance, the growth pool or the Agent of the Week bonus has changed because of them
