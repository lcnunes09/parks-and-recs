# office-life Specification

## Purpose

What free agents, the pets and you do in the office between real work: needs, walking, activities, ping-pong,
shifts and your own look, and how this life always gives way to real work, to you and to reduced motion. It
costs no tokens.

## Requirements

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

### Requirement: Needs decide where they go
When a free agent picks a spot, the spot that fills its emptiest need SHALL be the most likely choice, with some
chance of another spot, so the office never looks scripted.

#### Scenario: A tired agent rests
- **WHEN** a free agent's energy is far lower than its other needs
- **THEN** over many free breaks it most often goes to the sofa or the park

#### Scenario: Not always the same choice
- **WHEN** a free agent picks a spot many times with the same needs
- **THEN** it does not pick the same spot every time

### Requirement: Work always wins
The moment an agent starts working, starts thinking, or needs you, it SHALL head straight back to its desk,
wherever it is. An agent that needs you SHALL never be shown away from its desk once it has walked back, and
its name tag, Needs you entry and status SHALL appear at once, without waiting for the walk.

#### Scenario: Called back from the park
- **WHEN** an agent sitting by the lake starts working
- **THEN** it walks straight back to its desk and starts typing when it arrives

#### Scenario: Needs you while away
- **WHEN** an agent at the café starts waiting for you
- **THEN** the Needs you tray shows it at once, and the agent walks back to its desk and waits there

### Requirement: Ping-pong takes two
An agent SHALL only play ping-pong when a second free agent is at the table. An agent at the table alone SHALL
wait a short while for a partner and then pick something else. When either player is called back to work, the
other SHALL stop playing too.

#### Scenario: Two players
- **WHEN** two free agents are at the ping-pong table
- **THEN** they play

#### Scenario: Nobody comes
- **WHEN** an agent has waited alone at the table for a while
- **THEN** it leaves for another spot

#### Scenario: Partner called away
- **WHEN** one of two players starts working
- **THEN** the game stops and the other player picks something else

### Requirement: Pets
The office SHALL have two pets, Pixel the dog and Mochi the cat, each with a name tag. The pets SHALL wander
between spots, nap, and sometimes follow you when you walk. The pets SHALL never block a desk or the door.

#### Scenario: Pets in the office
- **WHEN** the office opens
- **THEN** Pixel the dog and Mochi the cat are in the room with their name tags

#### Scenario: A pet follows you
- **WHEN** you walk across the office several times
- **THEN** a pet sometimes follows you for a while

### Requirement: Walk as the CEO
You SHALL be able to click or tap the floor to walk there as the CEO, and click your desk to walk back. Moving
the camera by dragging SHALL NOT make you walk. Walking SHALL be possible with the keyboard too, from your entry
in the team list: "Walk to" a named spot.

#### Scenario: Click to walk
- **WHEN** you click a spot on the office floor
- **THEN** your character walks there

#### Scenario: Dragging is not walking
- **WHEN** you drag to turn the camera
- **THEN** your character does not move

#### Scenario: Walk without a mouse
- **WHEN** you choose "Walk to: Café" from your entry in the team list with the keyboard
- **THEN** your character walks to the café

### Requirement: Choose your look
You SHALL be able to choose your character's hair style, hair colour, skin, shirt and accessory, from the same
choices the agents have, and see the change at once in the room and in your avatar. The office SHALL remember
your choice in this browser. Until you choose, your character SHALL have long dark hair.

#### Scenario: Change your hair
- **WHEN** you pick a bun and red hair for your look
- **THEN** your character in the room and your avatar in the team list both show a red bun

#### Scenario: Remembered
- **WHEN** you reload the office in the same browser
- **THEN** your character keeps the look you chose

### Requirement: Shifts you can see
A scheduled agent SHALL walk in through the front door when its shift starts and walk out through it when its
shift ends, instead of appearing or vanishing at its desk.

#### Scenario: Clocking in
- **WHEN** a scheduled agent goes from off shift to working
- **THEN** it walks in through the front door to its desk, and its status shows working from the start

#### Scenario: Clocking out
- **WHEN** a scheduled agent goes off shift
- **THEN** it walks out through the front door and its chair is empty

### Requirement: Needs and place on the agent card
The agent card SHALL show the agent's five needs as small labelled bars and say where the agent is now, in
plain words such as "At the café", "At the lunch table" or "Walking to the park". The bars SHALL carry their
level in words for screen readers.

#### Scenario: Reading needs
- **WHEN** you open the card of an agent at the café
- **THEN** it says "At the café" and shows its energy, coffee, hunger, fun and company bars

### Requirement: Calm with reduced motion
With reduced motion on, characters SHALL move to where they are going without the walking animation, ping-pong
SHALL show the players standing at the table without the ball, and the pets SHALL stay asleep. Where everyone is
SHALL still match the rules above.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and a free agent goes to the café
- **THEN** it appears at the café without walking across the room

### Requirement: Life is free and private
Office life SHALL run entirely in the office page, SHALL use no tokens and SHALL send nothing to the agents,
the office server or the internet. Two people looking at the same office MAY see agents at different spots;
status, Needs you and the Board SHALL always be the same for both.

#### Scenario: No tokens, nothing sent
- **WHEN** the office runs a whole afternoon of office life
- **THEN** no request leaves the page because of it, and no tokens are used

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

### Requirement: Agents show how they feel
Each agent SHALL show one mood at a time on its face, chosen from what it is doing and its needs: worried while
waiting for you, focused while working or thinking, proud when it has replied, then tired, hungry or bored when
that need is low, and happy otherwise. An agent playing ping-pong or eating lunch SHALL look happy. The agent
card SHALL also say the mood in words.

#### Scenario: Worried while waiting
- **WHEN** an agent asks for your approval
- **THEN** its face looks worried and its card says "Feeling: Worried"

#### Scenario: Tired when energy is low
- **WHEN** a free agent's energy is low and its other needs are fine
- **THEN** its face looks tired, with half-closed eyes

#### Scenario: Happy at play
- **WHEN** two agents play ping-pong
- **THEN** both faces smile, whatever their needs

#### Scenario: Mood in words
- **WHEN** you open an agent's card
- **THEN** it says how the agent feels in one word

### Requirement: Personal space
People and pets SHALL NOT walk through each other. A character about to bump into another SHALL step aside
around it, or wait briefly when there is no room, and then carry on. No two characters SHALL stand on the same
spot.

#### Scenario: Nobody walks through anyone
- **WHEN** an agent walks to the sofa and another agent stands in its way
- **THEN** it steps around that agent instead of through it

#### Scenario: Pets go around people
- **WHEN** a pet wanders across your path
- **THEN** you and the pet go around each other

#### Scenario: Never stuck
- **WHEN** two agents meet in a narrow gap with no room to step aside
- **THEN** one waits a moment and both carry on within a few seconds
