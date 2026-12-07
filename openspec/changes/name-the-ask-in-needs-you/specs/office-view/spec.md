# Spec Delta

## ADDED Requirements

### Requirement: Needs you names the thread, the ask and the place to act
Every Needs you entry SHALL show, in this order: the thread it belongs to, the kind of ask, one plain line
saying what to do, and one button that goes to the place to do it. The thread SHALL be shown by its own title
when the office has it, otherwise by project, teammate and where it runs, never an invented title. The kind of
ask SHALL be one of "Allow this action", "Answer this question", "Needs you" or "Approve this stage", each with
its own icon and colour.

#### Scenario: A permission prompt in a named terminal session
- **WHEN** a session you named "Fix login" in your terminal stops for permission
- **THEN** its entry shows "Fix login", the label "Allow this action", and a line saying to answer in your terminal
- **AND** when answering from the office is on, the entry shows Approve and Deny instead of that line

#### Scenario: A question in a cloud thread
- **WHEN** a cloud thread titled "Plan the export" asked you a question and ended its turn
- **THEN** its entry shows "Plan the export", the label "Answer this question", and a line saying to open the thread and answer
- **AND** its button opens that thread

#### Scenario: A thread that was never named
- **WHEN** a session without a name stops for permission in Parks & Recs in the desktop app
- **THEN** its entry shows the project, the teammate and "In the desktop app", and no made-up title

#### Scenario: A stage waiting for your tap
- **WHEN** a feature's proposal stage waits for your approval
- **THEN** its entry shows the feature, the label "Approve this stage", and the tap that approves it

#### Scenario: Claude Code asked without a reason
- **WHEN** Claude Code asks for you and the office was told nothing more
- **THEN** the entry shows the label "Needs you" and where the session runs, and does not claim to know what it wants

### Requirement: The ask that blocks work comes first
Needs you SHALL list entries by how much they hold up work, then by how long they have waited, longest first.
The order SHALL be: an agent stopped for permission, an agent that asked a question, a session that asked for
you without a reason, a stage waiting for your approval. The jump key and the tab count SHALL use the same order.

#### Scenario: Blocking before waiting
- **WHEN** one agent has waited 5 minutes for a question to be answered and another stopped for permission 1 minute ago
- **THEN** the agent stopped for permission is listed first

#### Scenario: Same kind, longest first
- **WHEN** two agents both stopped for permission, one 10 minutes ago and one 2 minutes ago
- **THEN** the one waiting 10 minutes is listed first

#### Scenario: The jump key follows the list
- **WHEN** you press the jump key with two entries waiting
- **THEN** the office opens the card of the first entry in the list

### Requirement: The office never claims more than it knows
An entry SHALL only state what the office learned from the session's activity. It SHALL NOT describe what a
question or reply says, SHALL NOT say a pull request is ready, green or to be merged, and SHALL NOT point to a
place it has no address for; where it lacks an address it SHALL say where the session runs instead.

#### Scenario: A terminal session has no link
- **WHEN** a terminal session needs you
- **THEN** the entry says "In your terminal" and shows no button that opens a page

#### Scenario: No pull request wording beyond what is known
- **WHEN** a session opened a pull request and ended its turn
- **THEN** the entry says the pull request was opened and links to it
- **AND** it does not say the pull request is ready or should be merged
