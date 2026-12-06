## MODIFIED Requirements

### Requirement: The Cloud crew
Cloud work SHALL show as the roster team at their own desks: a cloud thread's main session as the Generalist,
a roster helper as itself. No character SHALL exist only for cloud work. A cloud session quiet for 30 minutes
SHALL stop counting toward its teammate's status.

#### Scenario: A thread on your phone
- **WHEN** you ask a cloud thread for something from the Claude app on your phone and it starts working
- **THEN** Sam goes to his desk and shows it thinking, then using tools, then Replied

#### Scenario: A helper in the cloud
- **WHEN** a cloud thread hands work to the Reviewer
- **THEN** Priya goes to her desk and works there

#### Scenario: Gone quiet
- **WHEN** a cloud session has sent nothing for 30 minutes
- **THEN** it no longer keeps its teammate busy

### Requirement: The cloud session card
A teammate's card SHALL show where its deciding session runs ("Claude's cloud · <environment>" or a
computer's name) and "Started from" for cloud work. When it has more than one busy session, in the cloud or on
your computers, its status SHALL come from the most urgent one and its card SHALL list each with where it runs.

#### Scenario: Two cloud threads
- **WHEN** two cloud threads are busy, one thinking and one waiting for your OK
- **THEN** Sam shows "Needs you" and his card lists both, each with "Claude's cloud"

#### Scenario: Cloud and laptop
- **WHEN** a cloud thread is thinking and a session on Home-PC is running a command
- **THEN** Sam's card lists "Claude's cloud: Thinking" and "Home-PC: Running a command"

#### Scenario: Nothing reported
- **WHEN** a cloud thread never reported its model
- **THEN** Sam's card says "Not reported" for the model while that thread decides his status

#### Scenario: Need bars
- **WHEN** you open the card of a teammate doing cloud work
- **THEN** it shows the same need bars as for work on your computers, because they are the same teammate

### Requirement: The Cloud crew in the Team list
The Team list SHALL end with one line saying whether cloud work can reach the office: "Cloud work: on" when
office.env names a relay, and "Cloud work: not set up · see docs/cloud-crew.md" when it doesn't. The page SHALL
learn only whether a relay is set up, never its address or keys.

#### Scenario: Relay not set up
- **WHEN** office.env names no relay
- **THEN** the line says "Cloud work: not set up · see docs/cloud-crew.md"

#### Scenario: Waiting for the first cloud thread
- **WHEN** office.env names a relay and no cloud thread is busy
- **THEN** the line says "Cloud work: on"

#### Scenario: A cloud thread at work
- **WHEN** a cloud thread is thinking
- **THEN** Sam's row in the Team list says "Thinking" with the small cloud chip, and no separate group appears

## REMOVED Requirements

### Requirement: Go to the patio
**Reason**: The patio is gone; cloud work happens at the team's own desks.
**Migration**: Nothing to do. Click a teammate to see where their work runs.

### Requirement: Cloud sessions have names
**Reason**: Cloud work shows as the roster team, so separate cloud names (Nova, Juno…) aren't needed.
**Migration**: The thread's own title still shows on the teammate's card.
