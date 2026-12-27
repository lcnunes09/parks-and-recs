# cloud-crew Specification

## Purpose

How Claude Code sessions in the cloud join the office as the Cloud crew: a small relay they post to, the keys that guard it, and how the office reads it to show them on the patio.

## Requirements

### Requirement: Cloud sessions report to your relay
A Claude Code session running in the cloud, in a repository you connected, SHALL send its activity notes to
your relay, with the same details and the same rules as notes from your computer. If the relay cannot be
reached, the session SHALL carry on and the note is dropped.

#### Scenario: A cloud thread starts working
- **WHEN** a cloud session in Parks & Recs starts using the "Edit" tool
- **THEN** the relay holds a note saying so, with no prompt, code or file name in it

#### Scenario: Relay down
- **WHEN** the relay cannot be reached
- **THEN** the cloud session's work is not slowed down or stopped

### Requirement: Only your keys get in
The relay SHALL accept notes only with the write key and hand them out only with the read key. A note that
breaks the activity rules SHALL be refused. The relay SHALL keep notes for at most 24 hours.

#### Scenario: Wrong key
- **WHEN** someone without the write key sends a note
- **THEN** the relay refuses it and says nothing more

#### Scenario: Old notes go
- **WHEN** a note is more than 24 hours old
- **THEN** the relay no longer holds it

### Requirement: Your office collects from the relay
When a relay is set up, the office SHALL collect new notes from it every few seconds and treat them like notes
from your computer, marked as running in the cloud. Without a relay, the office SHALL work as before. Your
computer SHALL NOT accept connections from the internet for this.

#### Scenario: Live within seconds
- **WHEN** a cloud session starts thinking
- **THEN** the office shows it within ten seconds

#### Scenario: No relay
- **WHEN** no relay is set up
- **THEN** the office starts and works as before, with no Cloud crew

### Requirement: The Cloud crew
Cloud work SHALL show as the roster team at their own desks: a cloud thread's main session as the Generalist,
a roster helper as itself. No character SHALL exist only for cloud work. A cloud thread that has finished SHALL
free its teammate as described in "A finished cloud thread frees its seat"; a cloud session that never reports an
ending and is quiet for 30 minutes SHALL stop counting toward its teammate's status and free its teammate too.

#### Scenario: A thread on your phone
- **WHEN** you ask a cloud thread for something from the Claude app on your phone and it starts working
- **THEN** Sam goes to his desk and shows it thinking, then using tools, then Replied

#### Scenario: A helper in the cloud
- **WHEN** a cloud thread hands work to the Reviewer
- **THEN** Priya goes to her desk and works there

#### Scenario: Finished
- **WHEN** a cloud thread has reported back with no question and sent nothing for 2 minutes
- **THEN** its teammate no longer shows it and is free for the next thread

#### Scenario: Gone quiet
- **WHEN** a cloud session has sent nothing for 30 minutes and never reported back
- **THEN** it no longer keeps its teammate busy, and its teammate is free for the next thread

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
