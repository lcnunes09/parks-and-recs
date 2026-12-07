## MODIFIED Requirements

### Requirement: Control tower
A "Control tower" tab, next to Projects and Board, SHALL list every agent with: where it runs, model, permission
mode, the tools it can use, what it always asks you before doing, and when the office last heard from it. Clicking
a name SHALL open the agent card. Agents not heard from for over an hour SHALL be marked "Quiet".

#### Scenario: Overview
- **WHEN** you open the Control tower tab
- **THEN** you see one row per agent with those six facts

#### Scenario: Quiet agent
- **WHEN** the office has not heard from the QA tester for two hours
- **THEN** its row says "Quiet, last heard 2 h ago"

## ADDED Requirements

### Requirement: A calm Control tower
The Control tower SHALL say that its rules are standing rules and that what waits for you right now is in Needs
you, and SHALL call that column "Asks you before", never "Needs your OK". Office-wide facts (the model rule, the
plan meter) SHALL show as one quiet line, not as banners. Each agent SHALL take one line: several tools SHALL fold
to their count ("6 tools") and open on request.

#### Scenario: Standing rules, not asks
- **WHEN** the Builder always asks before merging to main, deleting data or adding a dependency, and nothing waits
  for you
- **THEN** the Builder's row shows those three under "Asks you before", and nothing on the page says something
  needs you now

#### Scenario: Compact rows
- **WHEN** Iris can use six tools
- **THEN** her row shows "6 tools" on one line, and opening it lists the six
