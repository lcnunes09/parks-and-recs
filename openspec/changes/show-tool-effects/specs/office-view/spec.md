## ADDED Requirements

### Requirement: Each kind of tool has its own effect
While an agent uses a tool at its desk, the office SHALL show a small effect for the kind of tool, decided from
the tool's name only: a radar while it searches the code or the web, sparks while it edits or writes a file, and
a dark terminal screen with a blinking cursor while it runs a command. Any other tool SHALL show the usual typing.

#### Scenario: Searching shows the radar
- **WHEN** Leo starts using the "Grep" tool at his desk
- **THEN** a radar sweeps on Leo's desk, and his bubble still reads "Searching the code"

#### Scenario: Editing shows sparks
- **WHEN** Iris starts using the "Edit" tool
- **THEN** sparks rise over Iris's keyboard

#### Scenario: A command shows the terminal
- **WHEN** Kenji starts using the "Bash" tool
- **THEN** Kenji's screen turns into a dark terminal with a blinking cursor

#### Scenario: Other tools just type
- **WHEN** Priya uses the "Read" tool
- **THEN** Priya types as before, with no radar, sparks or terminal

#### Scenario: Only the name decides
- **WHEN** a tool name the office does not know arrives, even one that contains the word "search"
- **THEN** the agent just types, and nothing about the tool's input is ever read

### Requirement: Effects follow whoever does the work
The effect SHALL show on the character the office shows doing the work, including your Codex teammate, roster
helpers and Sam for cloud work, and SHALL go away as soon as the agent stops using the tool.

#### Scenario: Codex's edits show sparks
- **WHEN** Remy, your Codex teammate, uses Codex's patch tool
- **THEN** sparks rise over Remy's keyboard

#### Scenario: The effect ends with the tool
- **WHEN** Leo finishes the "Grep" tool and goes back to thinking
- **THEN** the radar is gone from Leo's desk

### Requirement: A quiet glow while an answer waits
When an agent has replied and its answer waits for you, the office SHALL show a soft glow under its chair that is
calmer than the Needs you ring, and SHALL remove it when you mark the answer "Got it" in For you or the agent starts work again.

#### Scenario: An answer waits
- **WHEN** Sam replies and you have not seen the answer yet
- **THEN** a soft teal glow sits under Sam's chair, and no orange ring

#### Scenario: Needs you stays the loudest
- **WHEN** Priya waits for your OK and Sam's answer waits for you
- **THEN** Priya has the pulsing orange ring and Sam only the quiet glow

#### Scenario: Got it ends the glow
- **WHEN** you press "Got it" for Sam's answer in For you
- **THEN** the glow under Sam's chair goes away

### Requirement: Effects respect reduced motion
When the computer asks for reduced motion, every tool effect and the glow SHALL be shown without movement, and
SHALL still be visible.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and Leo is searching
- **THEN** the radar shows on Leo's desk with a still beam

### Requirement: Effects never replace words
Tool effects SHALL be decoration only. What the agent is doing SHALL still be said in words in its bubble, the
Team list and its card, exactly as before.

#### Scenario: Words stay
- **WHEN** Kenji runs a command and the terminal effect shows
- **THEN** the Team list still says "Running a command" for Kenji
