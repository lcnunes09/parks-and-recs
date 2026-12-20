# Spec Delta

## ADDED Requirements

### Requirement: A Connections card says what is and is not connected
The Control tower SHALL have a Connections card listing, in plain words: this computer, each Claude app on it,
each project that has not reported, and each named cloud environment. Each row SHALL say whether it is
connected, when it last reported, and, when it is not connected, why and the exact fix.

#### Scenario: Everything connected
- **WHEN** every listed source has reported recently
- **THEN** the card shows one calm line, "Everything is connected", and the rows can be opened

#### Scenario: One computer app not connected
- **WHEN** the Windows desktop app was never connected
- **THEN** its row says "Not connected: the Windows app keeps its own settings" with the command that fixes it

### Requirement: Every fix can be copied in one tap
Every fix on the card SHALL be a short command or line with a Copy button, and the card SHALL say where to run or
paste it ("In Ubuntu", "In your cloud environment's setup script").

#### Scenario: Copy the cloud line
- **WHEN** she taps Copy on a cloud environment's fix
- **THEN** the signed setup line is copied and the row says where to paste it

### Requirement: A missing connection is not a request
The Connections card SHALL show a small count on its tab when something is not connected, but SHALL NOT add to the
Needs you count, the lantern, the tab title or the alert sound.

#### Scenario: Not connected but nothing to answer
- **WHEN** one cloud environment is silent and no teammate is waiting on her
- **THEN** the Connections tab shows a small count and the Needs you count stays at zero

### Requirement: Threads without a role show in the same place as every other thread
A thread from a project the office has never seen SHALL appear in the Threads panel like any other, with the
project's name, a "Role not chosen" mark when it has none, and the one-tap choice.

#### Scenario: A hub project thread
- **WHEN** a thread in a project the owner has never used before starts reporting with no role
- **THEN** it appears in the panel with that project's name and the one-tap role choice

### Requirement: A cloud project's standing rules can be copied in one tap
For each project the office has heard from that runs in the cloud, the Connections card SHALL offer a Copy button
for the standing rules, with the line "Paste into this project's instructions; cloud threads do not read your
personal file". The card SHALL NOT claim to know whether the rules are already there.

#### Scenario: Copy the rules for a cloud project
- **WHEN** she taps Copy on a cloud project's row
- **THEN** the standing rules are copied and the row says where to paste them
