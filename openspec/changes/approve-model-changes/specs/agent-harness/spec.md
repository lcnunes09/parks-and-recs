## MODIFIED Requirements

### Requirement: How it runs, on the agent card
The agent card SHALL have a "How it runs" section with: runs on, started by (for a helper), model, permission
mode, the instructions it starts with (its definition and the project's instructions file), and when the office
last heard from it. The model line SHALL say where the model comes from (team default, set for this agent, or
approved by you on a date) and whether it follows the house rule. A fact the office does not have SHALL read
"Unknown".

#### Scenario: Card for a helper
- **WHEN** you open the card of the Reviewer started by the Generalist
- **THEN** "How it runs" says it runs on your computer, was started by the Generalist, names its definition, and
  says how long ago the office last heard from it

#### Scenario: Missing model
- **WHEN** an agent's definition and roster entry name no model
- **THEN** the card says "Model: Sonnet 5.5 (team default)"

#### Scenario: Approved model
- **WHEN** Leo works on Opus 5.5 with your standing approval from Dec 8
- **THEN** the card says "Model: Opus 5.5 (approved by you, Dec 8)"

#### Scenario: Nothing heard yet
- **WHEN** the office has never received a note from an agent
- **THEN** the card says "Last heard: Never" and permission mode "Unknown"

### Requirement: Control tower
A "Control tower" tab, next to Projects and Board, SHALL open with the house rule and list every agent with: where
it runs, model, permission mode, the tools it can use, what needs your OK, and when the office last heard from
it. A model that breaks the rule SHALL be marked "Not approved" in words. Below the agents it SHALL list your
standing model approvals. Clicking a name SHALL open the agent card. Agents not heard from for over an hour SHALL
be marked "Quiet".

#### Scenario: Overview
- **WHEN** you open the Control tower tab
- **THEN** you see the house rule, one row per agent with those six facts, and your standing model approvals

#### Scenario: Quiet agent
- **WHEN** the office has not heard from the QA tester for two hours
- **THEN** its row says "Quiet, last heard 2 h ago"

#### Scenario: Model off the rule
- **WHEN** Otto's Daily report is set to Fable 5.2 without your approval
- **THEN** Otto's row shows "Fable 5.2, Not approved"
