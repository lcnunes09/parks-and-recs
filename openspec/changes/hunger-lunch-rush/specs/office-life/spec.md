# Spec Delta

## MODIFIED Requirements

### Requirement: Each agent has needs
Each agent SHALL have five needs, energy, coffee, hunger, fun and company, each from empty to full. Needs SHALL
slowly drop while the agent works and fill up while it does the matching activity: resting on the sofa or in
the park fills energy, the café fills coffee and a little hunger, the lunch table fills hunger, the game corner
fills fun, and time with another agent fills company.

#### Scenario: Needs fill up
- **WHEN** an agent spends time at the café
- **THEN** its coffee need goes up

#### Scenario: Lunch fills hunger
- **WHEN** an agent spends time at the lunch table
- **THEN** its hunger need goes up

#### Scenario: A snack at the café
- **WHEN** an agent spends time at the café
- **THEN** its hunger need goes up too, but more slowly than at the lunch table

#### Scenario: Work is tiring
- **WHEN** an agent works for an hour
- **THEN** all five of its needs are lower than when it started

### Requirement: Free agents spend their free time around the office
An agent that is free (its status is Free or Done) SHALL, after a short while at its desk, walk to one of the
office's spots (the café, the sofa corner, the game corner, the lakeside park or the lunch table in the park),
stay there for a while, and then go to another spot or back to its desk. Only free agents SHALL leave their
desks.

#### Scenario: A free agent gets up
- **WHEN** an agent has been free at its desk for a while
- **THEN** it walks to one of the office's spots and stays there for a while

#### Scenario: A working agent stays put
- **WHEN** an agent is working or thinking
- **THEN** it stays at its desk and does not wander

### Requirement: Needs and place on the agent card
The agent card SHALL show the agent's five needs as small labelled bars and say where the agent is now, in
plain words such as "At the café", "At the lunch table" or "Walking to the park". The bars SHALL carry their
level in words for screen readers.

#### Scenario: Reading needs
- **WHEN** you open the card of an agent at the café
- **THEN** it says "At the café" and shows its energy, coffee, hunger, fun and company bars

## ADDED Requirements

### Requirement: The lunch rush
From 12:00 to 1:30 PM on the computer's local clock, agents SHALL get hungry much faster than at other times,
so that free agents most often choose the lunch table. Outside those times, hunger SHALL drop like the other
needs.

#### Scenario: Lunchtime
- **WHEN** free agents spend the time from 12:00 to 1:30 PM in the office
- **THEN** the lunch table is their most common spot

#### Scenario: Mid-morning
- **WHEN** an agent works for an hour starting at 10:00 AM
- **THEN** its hunger drops about as much as its energy

#### Scenario: Work still wins at lunch
- **WHEN** an agent at the lunch table starts working
- **THEN** it walks straight back to its desk

### Requirement: Food bubbles
An agent eating at the lunch table SHALL show a small bubble with a sandwich, a bowl of ramen or sushi, which
goes away when it leaves. With reduced motion on, the bubble SHALL stay still.

#### Scenario: Eating lunch
- **WHEN** an agent sits down at the lunch table
- **THEN** a food bubble appears over it, and it goes away when the agent leaves
