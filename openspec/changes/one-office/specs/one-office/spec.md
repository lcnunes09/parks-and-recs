# Spec Delta

## ADDED Requirements

### Requirement: Computers share through your relay
When sharing is set up, each office SHALL send its own computer's activity notes to your relay and SHALL collect
the notes of your other computers from it, so every office shows the same work. No office SHALL open a port or
accept a connection from the network for this.

#### Scenario: Work on the laptop shows on the desk PC
- **WHEN** a Claude Code session on your laptop starts using the "Edit" tool
- **THEN** within about 5 seconds the office on your desk PC shows that agent working, with the same Needs you,
  For you, Board and Control tower as the laptop's office

#### Scenario: Relay down
- **WHEN** the relay cannot be reached
- **THEN** each office keeps showing its own computer's work, and catches up on the others when the relay is back

#### Scenario: Sharing not set up
- **WHEN** the relay settings are missing on a computer
- **THEN** that computer's office works on its own, exactly as before

### Requirement: You can tell where work runs
Each computer SHALL have a short name you choose. An agent's card and the Control tower SHALL say which computer
a session runs on.

#### Scenario: Runs on Laptop
- **WHEN** Leo works in a session on the computer named "Laptop"
- **THEN** Leo's card says "Runs on Laptop"

#### Scenario: One agent on two computers
- **WHEN** Sam works on the laptop and waits for your OK on the desk PC at the same time
- **THEN** Sam shows "Needs you" in every office, and Sam's card lists both sessions with their computers

### Requirement: Notes keep their origin
The relay SHALL mark notes sent with the cloud key as cloud work and notes sent with a computer key as coming
from the named computer. A note SHALL NOT be able to claim a different origin than its key allows. Notes SHALL
carry only the allow-listed activity facts, and the "what it's thinking about" topic SHALL never leave its
computer.

#### Scenario: A cloud note pretends to be your laptop
- **WHEN** a note sent with the cloud key says it comes from "Laptop"
- **THEN** the relay stores it as cloud work, without the computer name

#### Scenario: The topic stays home
- **WHEN** topic sharing is on for the laptop and a session there starts thinking
- **THEN** the note forwarded to the relay has no topic in it

### Requirement: Each office counts its own work once
An office SHALL NOT record a note twice when it reads its own forwarded note back from the relay. Two computers
SHALL NOT be able to share while using the same name.

#### Scenario: Reading its own note back
- **WHEN** the desk PC's office collects a note it forwarded itself
- **THEN** it skips that note, and the activity shows once

#### Scenario: Same name on two computers
- **WHEN** a second computer starts sharing with the name "Laptop", which another computer already uses
- **THEN** its office does not start sharing and says to choose a different name
