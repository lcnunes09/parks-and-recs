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
