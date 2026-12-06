# Spec Delta

## ADDED Requirements

### Requirement: Life keeps going between page loads
The office on your computer SHALL run office life all the time, with or without a page open. A page that opens,
or reloads, SHALL show life as it is at that moment: everyone's place, plan and needs, the pets, you, and any
meeting under way. When the office itself restarts the same day, it SHALL pick up today's life where it was.

#### Scenario: A refresh
- **WHEN** Iris is at the café and Leo and Kenji are playing ping-pong, and you reload the page
- **THEN** the page shows Iris at the café and Leo and Kenji at the ping-pong table, not everyone at their desks

#### Scenario: Away for an hour
- **WHEN** you close the office page, and open it again an hour later
- **THEN** the agents are where an hour of office life took them, and their needs have moved on by an hour

#### Scenario: After an update
- **WHEN** parks-update restarts the office in the afternoon
- **THEN** the office shows the same afternoon's life, not a new morning

### Requirement: Every open page shows the same moment
All pages open on the same office SHALL show the same people at the same spots, the same bubbles and the same
chat. When you walk somewhere, every open page SHALL show you walking there. Each page SHALL keep its own
camera and your look as chosen in that browser.

#### Scenario: Two tabs
- **WHEN** the office is open in two tabs and Priya walks to the lunch table
- **THEN** both tabs show Priya walking to the lunch table

#### Scenario: You walk
- **WHEN** you click the café in one tab
- **THEN** the other tab shows you walking to the café too

### Requirement: The same day on every computer
With one-office sharing on, every computer's office SHALL play the same day of office life from the same
facts: all computers' work, the time, the same morning start, your walks and the shared fun-token lines. Two
computers SHALL show the same people at the same spots within a few seconds. A computer that was asleep or off
SHALL catch up to the shared day when its office runs again. With sharing off, each office SHALL run its own
life, as today.

#### Scenario: Two computers
- **WHEN** the office is open on Ahsoka and on Beskar, and Leo finishes work on Beskar and goes for coffee
- **THEN** both screens show Leo walking to the café within a few seconds

#### Scenario: Back from sleep
- **WHEN** Beskar wakes from sleep at noon while Ahsoka's office ran all morning
- **THEN** Beskar's office shows the same noon as Ahsoka's, not a new morning

#### Scenario: Sharing off
- **WHEN** one-office sharing is off
- **THEN** each computer's office runs its own life and nothing about life leaves the computer

### Requirement: Fun-token lines are written once
With sharing on, only the office that holds the fun key SHALL ask the model for lines. It SHALL share those
lines through your relay, and every computer SHALL show the same words, marked "fun tokens", at the same
meeting. A shared line SHALL pass the same checks as one written on this computer. No page SHALL ask for lines.

#### Scenario: One key, two screens
- **WHEN** Beskar holds the fun key and Iris and Sam meet at the café
- **THEN** Ahsoka and Beskar both show the same lines from Iris and Sam, marked "fun tokens", charged once

#### Scenario: The page cannot ask
- **WHEN** a page sends a request for model-written lines
- **THEN** the office ignores it and no call is made
