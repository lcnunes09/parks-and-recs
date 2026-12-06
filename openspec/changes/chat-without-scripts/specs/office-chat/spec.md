## MODIFIED Requirements

### Requirement: Calm chat
Speech bubbles SHALL appear without movement when the system asks for reduced motion, and the same seed SHALL
give the same moves and the same meetings, so tests can check them.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and two agents chat
- **THEN** the bubbles appear and disappear without animating

## ADDED Requirements

### Requirement: A log of office life
The chat SHALL log what really happens in office life as plain facts: an agent arriving at a spot, a
ping-pong game starting, and an agent clocking out or back in. A life line SHALL be shown as a log line, never
as speech or a bubble, and SHALL show under Social. The same agent SHALL NOT get the same life line twice
within 10 minutes. Life lines SHALL cost 0 tokens.

#### Scenario: A coffee break
- **WHEN** Iris finishes her work and walks to the café
- **THEN** the chat shows "Iris went to the café" as a log line, and no bubble appears over her

#### Scenario: Back and forth
- **WHEN** Iris goes to the café, back to her desk and to the café again within 10 minutes
- **THEN** "Iris went to the café" shows once

### Requirement: Agents talk only with their own fun tokens
Every line an agent says in the chat SHALL be written by the model and paid from the fun budget. The office
SHALL hold no written lines for agents to say. When free agents meet at a spot and the budget is off, a wallet
has no room, or the call fails or takes longer than 10 seconds, they SHALL say nothing. Each request SHALL
include the time of day from this computer's clock: morning, lunch, afternoon, evening or night.

#### Scenario: No fun budget
- **WHEN** the fun budget is off and Iris and Kenji sit at the café
- **THEN** the chat shows that they went there, and neither says anything

#### Scenario: Late at night
- **WHEN** Leo and Priya meet at the café at 10:34 PM with the budget on
- **THEN** the request says it is night, and their lines are marked "fun tokens"

### Requirement: Invites
When office life sends a free agent to join another at a spot and the inviter's wallet has room, the office MAY
ask the model for one invite line from the inviter, charged to the inviter's wallet. The invited agent SHALL go
whether or not the line comes back, and SHALL NOT go if work starts first.

#### Scenario: Ping-pong?
- **WHEN** Kenji heads to the games corner and life sends Leo to join him, with room in Kenji's wallet
- **THEN** Kenji says a model-written invite to Leo, marked "fun tokens", and Leo walks over

#### Scenario: Work wins
- **WHEN** Leo is invited and starts working before he leaves his desk
- **THEN** Leo stays at his desk

### Requirement: Conversations read together in the log
The Chat section SHALL show the lines of one conversation together, under a small heading with the place, in
the order they were said, even while another spot is talking.

#### Scenario: Two spots at once
- **WHEN** a conversation runs at the café while another runs at the games corner
- **THEN** each conversation's lines show together under "at the café" and "at the games corner"

## REMOVED Requirements

### Requirement: Free agents chat
**Reason**: It made agents take turns saying written lines, which you asked to remove (2026-12-06).
**Migration**: Meetings at a spot still happen; the chat logs them, and only model-written, fun-token lines are said.
