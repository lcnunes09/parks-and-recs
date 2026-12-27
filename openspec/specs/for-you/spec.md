# for-you Specification

## Purpose

What the office shows you when an agent has something for you (a reply, a finished task) and how you mark it seen, so nothing waiting for you gets lost.

## Requirements

### Requirement: For you
The office SHALL show a For you section next to Needs you, listing every agent that has replied to you and
not been seen yet, with its project, where its session runs and how long ago it replied. Pressing "Got it"
SHALL remove the entry in this browser. An agent SHALL leave For you by itself when you write to that session
again or the session ends.

#### Scenario: A reply waits for you
- **WHEN** the Generalist finishes its turn with an answer for you
- **THEN** its name tag reads "Replied" and it is listed under For you, not under Needs you

#### Scenario: You answer it
- **WHEN** you send that session another message
- **THEN** the Generalist leaves For you and shows thinking

#### Scenario: Got it
- **WHEN** you press "Got it" on a For you entry
- **THEN** the entry goes away in this browser and comes back only after a new reply

### Requirement: Where the work comes from
The agent card, the team list and the Board SHALL say, for each session, its project, where it runs
(terminal, desktop app, editor, cloud or Remote Control, when Claude Code tells the hooks), its name when you
named it, and how long it has been going. When where it runs is unknown, the office SHALL leave it out rather
than guess.

#### Scenario: Two sessions told apart
- **WHEN** the Generalist thinks in a session you named "Fix login" in your terminal
- **THEN** its card shows "Fix login", the project, and "In your terminal"

#### Scenario: Remote Control
- **WHEN** you type to a Remote Control session from your phone and the agent starts thinking
- **THEN** its card says the session runs through Remote Control

### Requirement: The model
The agent card SHALL show the model each session started on, in plain words such as "Opus 5", and the model
the roster declares when the two differ. When the hooks did not say, it SHALL say "Not reported".

#### Scenario: Which model
- **WHEN** a session starts on claude-opus-5
- **THEN** the agent's card says "Started on Opus 5"

### Requirement: What it is thinking about is opt-in
The office SHALL show the first words of your prompt as the agent's topic only when you have switched this
on; by default no words of your prompts SHALL leave Claude Code.

#### Scenario: Off by default
- **WHEN** you send a prompt and the topic setting is off
- **THEN** no part of the prompt reaches the office

#### Scenario: Switched on
- **WHEN** the topic setting is on and you ask "Fix the login page on Safari please"
- **THEN** the card shows a topic made of the prompt's first words, and nothing that looks like a secret

### Requirement: Where the answer is
A For you entry SHALL have one "Show me" button that goes to where the work is: the pull request when the office
knows one, otherwise the Claude thread when it knows that, otherwise the teammate in the office. The office SHALL NOT
guess an address, and the entries SHALL NOT carry a separate "Open the thread" link.

#### Scenario: A pull request is waiting
- **WHEN** Sam opened a pull request and replied, and the office knows which pull request it is
- **THEN** Sam's For you entry has "Show me", and choosing it opens that pull request in a new tab

#### Scenario: Not a pull request
- **WHEN** a cloud thread replied with no pull request known
- **THEN** its entry has "Show me", choosing it opens that thread, and there is no "Open the thread" link

#### Scenario: Both are known
- **WHEN** a thread opened a pull request and the office knows its thread too
- **THEN** "Show me" opens the pull request and a small "Thread" link on the entry opens the thread

#### Scenario: Only a thread is known
- **WHEN** a cloud thread replied without opening a pull request
- **THEN** "Show me" opens the thread, so the thread is still one tap away

#### Scenario: No link known
- **WHEN** a session in your terminal replied and no pull request or thread is known
- **THEN** "Show me" brings up that teammate in the office, and the entry says plainly that there is no link yet (a
  note for For you only, since a Threads panel row simply shows no link)

#### Scenario: The teammate's card
- **WHEN** a cloud thread told the office its thread
- **THEN** the teammate's card still offers "Open the thread"

#### Scenario: Any project
- **WHEN** a thread in a project that is not code, such as email, replies to you
- **THEN** its entry follows the same rules: the thread when there is no pull request

#### Scenario: A look-alike address
- **WHEN** a note names a pull request or thread that is not in the expected shape
- **THEN** it is ignored and the entry falls back as if it were not known

### Requirement: Links on a row of the Threads panel
In the Threads panel, every row SHALL show a pull request as a badge with its number at the top right of the
row, with one "Thread" link beside it. A row with no pull request SHALL show only the "Thread" link. The office
SHALL show only the links it knows, and SHALL NOT add an "Open PR" button or a second button for the same thread.

#### Scenario: A piece of work with a pull request
- **WHEN** a thread has opened pull request 246 and the office knows its thread
- **THEN** its row shows a "PR 246" badge that opens the pull request, with one "Thread" link beside it

#### Scenario: No pull request
- **WHEN** a thread has not opened a pull request
- **THEN** its row shows only a "Thread" link, and no pull request badge

#### Scenario: Nothing known
- **WHEN** the office knows neither a pull request nor a thread for a row
- **THEN** the row shows no link at all
