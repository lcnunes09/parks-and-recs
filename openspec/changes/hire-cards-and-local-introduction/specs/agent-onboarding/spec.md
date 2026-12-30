## ADDED Requirements

### Requirement: Local projects introduce agents directly to the local office
A project running on the same computer as the office SHALL be able to introduce a proposed agent directly to
the local office without needing a relay address or a computer key. A local introduction SHALL enter the exact
same waiting list as an introduction received from the cloud or a remote computer, and SHALL never add a
character to the office until the owner approves it.

#### Scenario: A local project introduces a new agent
- **WHEN** a project on the same computer introduces a proposed agent with its name, job, where it runs, model, and project
- **THEN** the local office accepts it as a waiting request in Needs you and draws no character yet

#### Scenario: No relay needed on the same computer
- **WHEN** the office has no relay connected and a local project introduces a proposed agent
- **THEN** the waiting request still appears in Needs you on this computer

#### Scenario: Relay stays the path for cloud and remote computers
- **WHEN** a cloud task or a remote computer introduces a proposed agent through the relay
- **THEN** it enters the same waiting list alongside local introductions and follows the same approval rules

#### Scenario: Local introduction with invalid details or secrets
- **WHEN** a local introduction includes missing required facts, overly long text, markup, or something that looks like a secret
- **THEN** the local office refuses it with a clear message and creates no waiting request

#### Scenario: Local introduction without the local office key
- **WHEN** a request tries to introduce an agent locally without presenting the local office key
- **THEN** the local office refuses it and creates no waiting request

### Requirement: An agent can never approve itself
Neither a cloud session nor a local project on the same computer SHALL be able to approve, decline, rename, or
let go of any agent. Only the owner acting inside an office window SHALL perform Hire, Decline, Rename, or
Let go.

#### Scenario: Local caller tries to approve a waiting agent
- **WHEN** a local project that introduced an agent attempts to approve it using only the local introduction path
- **THEN** the office refuses the approval and the agent remains waiting in Needs you

#### Scenario: Local caller tries to let go or rename a hired agent
- **WHEN** a local project attempts to rename or let go of a hired teammate without the owner pressing the button in an office window
- **THEN** the office refuses the change and the teammate stays unchanged

### Requirement: A reusable way for any project to introduce an agent
The office SHALL provide one reusable command and one short pasteable instruction block that any project can
use to introduce a proposed agent with its name, job, where it runs, model, and project. Using the command or
instruction block SHALL NOT require editing the team roster file by hand.

#### Scenario: Introducing with the reusable command
- **WHEN** a developer or project runs the reusable introduction command with a proposed agent's details
- **THEN** the office receives a waiting request with those details and confirms it was submitted

#### Scenario: Introducing without a relay configured
- **WHEN** the reusable introduction command runs on a computer that has only the local office running
- **THEN** it delivers the introduction to the local office using only the local office key

#### Scenario: Pasteable instruction block in another project
- **WHEN** another project copies the provided instruction block to introduce a proposed agent
- **THEN** it tells the creator exactly which details to send and reminds it that the owner approves every hire in the office

### Requirement: Waiting and hired limits are enforced everywhere
Both local and relay introductions SHALL respect the office limits of at most five waiting requests and at
most twelve hired teammates at a time. A request beyond the waiting limit SHALL be refused with a plain
message without pushing older requests out.

#### Scenario: Sixth waiting request arrives locally
- **WHEN** five introductions are already waiting and a local project sends a sixth new introduction
- **THEN** the local office refuses it with a plain message and keeps the five existing requests

#### Scenario: Re-introducing an agent that is already known
- **WHEN** a local project introduces an agent with the same identifier as one that is already hired or already let go
- **THEN** the local office refuses it as already known and leaves the existing record unchanged

#### Scenario: Updating a waiting request from the same agent
- **WHEN** a local project sends an updated introduction for an agent that is still waiting
- **THEN** it replaces that waiting request instead of taking a second waiting slot

#### Scenario: Thirteen cannot be hired
- **WHEN** twelve teammates are already hired and the owner opens a waiting Hire card
- **THEN** Hire is unavailable and says "12 of 12 hired. Let one go first"
