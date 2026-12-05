# agent-harness Specification

## Purpose

How the office shows each agent's harness, meaning how it is set up to work: where it runs, what it may do
alone, what needs your OK, the gates it stops at, the helpers it starts, the tool it is using, and whether the
office can hear it. Facts only; anything unknown is shown as unknown.

## Requirements

### Requirement: Where each agent runs
Every name tag SHALL carry a small run badge: your computer (Claude Code sessions and their helpers), a cloud
schedule (scheduled agents), or a helper (while it was started by another agent). The badge SHALL have a text
label for screen readers.

#### Scenario: Scheduled agent
- **WHEN** you look at the Inbox Manager's name tag
- **THEN** it shows the schedule badge, read aloud as "Runs on a schedule"

#### Scenario: Helper badge
- **WHEN** the Generalist has started the Reviewer as a helper
- **THEN** the Reviewer's name tag shows the helper badge, read aloud as "Helper of Generalist"

### Requirement: How it runs, on the agent card
The agent card SHALL have a "How it runs" section with: runs on, started by (for a helper), model, permission
mode, the instructions it starts with (its definition and the project's instructions file), and when the office
last heard from it. A fact the office does not have SHALL read "Unknown".

#### Scenario: Card for a helper
- **WHEN** you open the card of the Reviewer started by the Generalist
- **THEN** "How it runs" says it runs on your computer, was started by the Generalist, names its definition, and
  says how long ago the office last heard from it

#### Scenario: Missing model
- **WHEN** an agent's definition names no model
- **THEN** the card says "Model: Default (set in Claude Code)"

#### Scenario: Nothing heard yet
- **WHEN** the office has never received a note from an agent
- **THEN** the card says "Last heard: Never" and permission mode "Unknown"

### Requirement: Permission colours
The agent card SHALL show the agent's permissions as chips in three colours, each with words as well as colour:
green for tools in its definition ("Can use"), amber for actions in its sign-off rules ("Needs your OK"), and
red for common tools not in its definition ("Can't use"). An agent with no tool list in its definition SHALL
show "All tools (no list set)" in green.

#### Scenario: Builder's permissions
- **WHEN** you open the Builder's card
- **THEN** Read, Edit and Bash are green "Can use", "Merge to main" is amber "Needs your OK", and web search is
  red "Can't use"

### Requirement: Desk traffic light
Each desk SHALL have a small traffic light: green while the agent is working or thinking, amber while it waits
for your OK, and dark when it is free or off shift. The light SHALL change at the same moment as the status.

#### Scenario: Waiting turns amber
- **WHEN** an agent asks for approval
- **THEN** its desk light turns amber at the same moment its status shows waiting for you

### Requirement: Gates you can see
When an agent stops for permission, its desk SHALL show a padlock and its Needs you entry SHALL name the tool it
wants to use, in plain words ("wants to run a command"). The padlock SHALL go when the agent moves on.

#### Scenario: Stopped at a gate
- **WHEN** the Reviewer asks for permission to run a command
- **THEN** a padlock appears on its desk and Needs you says "Reviewer wants to run a command"

#### Scenario: Gate passed
- **WHEN** the Reviewer's next note shows it working again
- **THEN** the padlock is gone

### Requirement: Helpers on a dotted line
While a roster helper is working for another agent, the office SHALL draw a dotted line between their desks. The
line SHALL go when the helper finishes.

#### Scenario: Hand-off
- **WHEN** the Generalist starts the Reviewer
- **THEN** a dotted line joins the Generalist's and the Reviewer's desks until the Reviewer finishes

### Requirement: Tool in use
While an agent uses a tool, a small icon SHALL float over its desk for the kind of tool: reading or searching
files, editing files, running a command, the web, or other. The agent card SHALL say the tool in words, as the
doing-now line already does.

#### Scenario: Editing
- **WHEN** the Builder starts editing a file
- **THEN** a pencil icon floats over the Builder's desk

### Requirement: Control tower
A "Control tower" tab, next to Projects and Board, SHALL list every agent with: where it runs, model, permission
mode, the tools it can use, what needs your OK, and when the office last heard from it. Clicking a name SHALL
open the agent card. Agents not heard from for over an hour SHALL be marked "Quiet".

#### Scenario: Overview
- **WHEN** you open the Control tower tab
- **THEN** you see one row per agent with those six facts

#### Scenario: Quiet agent
- **WHEN** the office has not heard from the QA tester for two hours
- **THEN** its row says "Quiet, last heard 2 h ago"

### Requirement: Facts only
The office SHALL show only harness facts it read from the roster, the agents' definitions or activity notes.
It SHALL NOT show prompts, commands, file names or contents, and SHALL NOT guess missing facts.

#### Scenario: No command text
- **WHEN** an agent runs a command
- **THEN** the office shows that it is running a command, never the command itself
