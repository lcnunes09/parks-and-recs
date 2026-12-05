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
