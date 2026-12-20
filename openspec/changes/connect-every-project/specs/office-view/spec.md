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
- **WHEN** the Windows desktop app was never connected and its settings folder was found
- **THEN** its row says "Not connected: the Windows app keeps its own settings" with the command that fixes it

#### Scenario: Windows app with no settings folder
- **WHEN** the Windows desktop app is not connected and no Windows settings folder was found
- **THEN** its row says "Not connected yet: no Windows settings folder was found", counts as not connected, offers no command and no Copy, and says to start a thread in the app: if it shows in the office within a minute, nothing more is needed

#### Scenario: Hooks switched off in a project
- **WHEN** a project's own settings switch hooks off
- **THEN** its row says so, offers no Copy, and the office changes nothing

### Requirement: The card has five states, each with its own shape and words
Each row SHALL be one of: Connected, Not connected, Silent for N days, Not heard from yet, or Not on your list (an
environment seen reporting that is not on the owner's list). Each state SHALL have its own shape as well as its own
words, so none depends on colour, and none SHALL use the orange of an ask. When everything is connected the card SHALL
fold to one calm line with a button that opens the rows.

#### Scenario: An environment seen but not named
- **WHEN** an environment that is not on the list is seen reporting
- **THEN** its row says "Not on your list", offers "Add to my list", and is not counted as not connected

#### Scenario: Adding it
- **WHEN** the owner taps "Add to my list"
- **THEN** it becomes a Connected row, and the office never adds an environment on its own

### Requirement: Every fix can be copied in one tap
Every fix on the card SHALL be a short command or line with a Copy button, and the card SHALL say where to run or
paste it ("In Ubuntu", "In your cloud environment's setup script").

#### Scenario: Copy the cloud line
- **WHEN** she taps Copy on a cloud environment's fix
- **THEN** the signed setup line is copied and the row says where to paste it

### Requirement: A missing connection is not a request
The Connections card SHALL show a small count, on the Control tower tab and on the card's header, when something is
not connected, but SHALL NOT add to the
Needs you count, the lantern, the tab title or the alert sound.

#### Scenario: Not connected but nothing to answer
- **WHEN** one cloud environment is silent and no teammate is waiting on her
- **THEN** the Connections tab shows a small count and the Needs you count stays at zero

### Requirement: Threads without a role show in the same place as every other thread
A thread from a project the office has never seen SHALL appear in the Threads panel like any other, with the
project's name, a "Role not chosen" mark when it has none, and the one-tap choice. The mark is not orange and the
row is not a waiting row. On a phone these rows stay open until a role is chosen.

#### Scenario: A hub project thread
- **WHEN** a thread in a project the owner has never used before starts reporting with no role
- **THEN** it appears in the panel with that project's name and the one-tap role choice

### Requirement: A cloud project's standing rules can be copied in one tap
For each project the office has heard from that runs in the cloud, the Connections card SHALL offer a Copy button
for the standing rules, with the line "Paste into this project's instructions; cloud threads do not read your
personal file". The card SHALL NOT claim to know whether the rules are already there, and SHALL show no state mark
on these rows. Each row SHALL offer a folded "What it says" whose text is exactly what Copy puts on the clipboard,
taken from the same single source.

#### Scenario: Copy the rules for a cloud project
- **WHEN** she taps Copy on a cloud project's row
- **THEN** the standing rules are copied and the row says where to paste them
