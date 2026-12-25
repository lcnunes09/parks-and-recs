# Spec Delta

## ADDED Requirements

### Requirement: Choosing free time is a second, separate switch
The office SHALL offer "Let agents choose their free time" as a separate switch that is off by default and can be
turned on only while Local fun is on. Turning Local fun off SHALL turn choices off too.

#### Scenario: Off by default
- **WHEN** Local fun is on and the owner has not touched the choices switch
- **THEN** free agents decide where to go exactly as today

#### Scenario: Needs Local fun
- **WHEN** Local fun is off
- **THEN** the choices switch is greyed out and says why

#### Scenario: Local fun turned off
- **WHEN** the owner turns Local fun off while choices are on
- **THEN** choices turn off, agents go back to the usual dice at once, and the office says so in one line

### Requirement: Agents choose from a fixed menu
When choices are on and a free agent is ready for its next break, the office SHALL offer the agent's character, needs,
mood and the time of day to the local model along with a fixed menu, and SHALL carry out the entry the model picks.
The menu SHALL be only things agents can already do in the office.

#### Scenario: A valid choice
- **WHEN** the model picks an entry on the menu
- **THEN** the agent walks to the right spot and does that activity with the usual animation

#### Scenario: Not on the menu
- **WHEN** the model answers with something that is not on the menu, or does not answer
- **THEN** the answer is ignored and the usual dice decide

#### Scenario: Cannot invent
- **WHEN** the model asks for a place, an object or an action that does not exist
- **THEN** nothing is created and nothing happens beyond the fallback

### Requirement: The menu only offers what is possible right now
The menu shown to the model SHALL leave out entries that cannot happen at that moment, such as a spot that is full
or a chat with a teammate who is not free.

#### Scenario: Spot is full
- **WHEN** the sofa corner has no free seat
- **THEN** it is not on the menu for that choice

#### Scenario: Nobody to chat with
- **WHEN** no other agent is free
- **THEN** "chat with a teammate" is not on the menu

### Requirement: Needs and work still come first
A choice SHALL NOT override an agent's urgent needs and SHALL NOT keep an agent away from its desk when it starts
working, starts thinking, or needs the owner.

#### Scenario: Very low need
- **WHEN** an agent's need is very low and the choice would not help it
- **THEN** the office picks a spot that fills the need, as it does today

#### Scenario: Work arrives
- **WHEN** an agent is on a chosen break and gets work
- **THEN** it heads straight back to its desk

### Requirement: Choices are limited and calm
The office SHALL ask the model for at most one choice at a time, SHALL NOT ask more often than agents leave their
desks today, and SHALL use the dice whenever the model is slow or not available.

#### Scenario: Model is slow
- **WHEN** the model has not answered in time
- **THEN** the agent follows the dice and no error is shown

#### Scenario: Not a flood
- **WHEN** many agents are free at once
- **THEN** choices are taken one after another, and agents that wait for their turn follow the dice

### Requirement: Choices are visible
The office SHALL show what each agent chose, in the agent's card and in a "Last choices" list the owner can open,
and SHALL mark those choices as made by the local model.

#### Scenario: Reading the list
- **WHEN** the owner opens "Last choices"
- **THEN** each entry names the agent, what it chose, the place and the time

#### Scenario: On the card
- **WHEN** an agent is on a chosen break
- **THEN** its card says what it chose, in one short line

### Requirement: A choice carries nothing out into the world
A choice SHALL change only where an agent is and what it does inside the office. It SHALL NOT send messages, read
or write files, open pages, run commands or reach other projects.

#### Scenario: A tricky answer
- **WHEN** the model answers with a command, a link or a request to message someone
- **THEN** it is ignored, the dice decide, and nothing leaves the office

### Requirement: Choices cost no money and use no paid allowance
Choices SHALL NOT use any paid allowance, SHALL NOT call the paid model and SHALL NOT make office life itself use tokens.

#### Scenario: Paid wallets
- **WHEN** a day of choices has run
- **THEN** no agent's paid allowance, the growth pool or the Agent of the Week bonus has changed because of them
