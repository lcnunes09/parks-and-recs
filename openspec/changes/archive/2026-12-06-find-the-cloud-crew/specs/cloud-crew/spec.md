# Spec Delta

## ADDED Requirements

### Requirement: The Cloud crew in the Team list
The Team list SHALL show a Cloud crew group under the team, listing each active cloud session with its name,
state and the "In the cloud" chip. With no active session it SHALL say "No cloud sessions right now" when the
office has a relay set up, and "Not set up. See docs/cloud-crew.md" when it has none. The page SHALL learn only
whether a relay is set up, never its address or keys.

#### Scenario: Relay not set up
- **WHEN** office.env names no relay
- **THEN** the Cloud crew group says "Not set up. See docs/cloud-crew.md"

#### Scenario: Waiting for the first cloud thread
- **WHEN** a relay is set up and no cloud session is active
- **THEN** the Cloud crew group says "No cloud sessions right now"

#### Scenario: A cloud thread at work
- **WHEN** a cloud session is thinking
- **THEN** it shows in the Cloud crew group with its name, "Thinking" and the "In the cloud" chip

### Requirement: Go to the patio
Clicking the Cloud crew heading, a cloud session in the group, or the Patio camera button SHALL move the camera
so the patio is in view. Clicking a session SHALL also open its card. With reduced motion the camera SHALL jump
without animating.

#### Scenario: Finding the patio
- **WHEN** you press the Patio camera button
- **THEN** the camera shows the patio desks

### Requirement: Cloud sessions have names
Each active cloud session SHALL show a personal name from a list of its own, different from every roster name,
followed by its project in the place of a job title ("Nova | parks-and-recs"). The same session SHALL keep the
same name while it is active, and two sessions active at the same time SHALL NOT share a name while the list
has free names.

#### Scenario: Four cloud threads on one project
- **WHEN** four cloud sessions work on parks-and-recs at the same time
- **THEN** they show four different names, each followed by "parks-and-recs"

### Requirement: Restart after changing settings
The office SHALL offer `npm run office:restart`, which restarts the background office, waits for its health
check and reports the result. When `office:update` finds no new release it SHALL say how to restart after
changing office.env.

#### Scenario: A new setting
- **WHEN** you add a line to office.env and run `npm run office:restart`
- **THEN** the office restarts and the command says it is running again

### Requirement: The cloud session card
A cloud session's card SHALL show the model and permission mode the session reported, and "Not reported" when
it reported none. It SHALL say it starts with the project's CLAUDE.md and runs on Claude's cloud, and SHALL show
need bars that change with its work while it stays at its patio desk.

#### Scenario: Nothing reported
- **WHEN** a cloud session never reported its model
- **THEN** its card says "Not reported" for the model, not "Unknown"

#### Scenario: Need bars
- **WHEN** you open a cloud session's card
- **THEN** it shows the same need bars as a team member's card
