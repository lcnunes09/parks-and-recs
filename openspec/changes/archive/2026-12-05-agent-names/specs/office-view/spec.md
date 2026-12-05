# Spec Delta

## ADDED Requirements

### Requirement: Agents have names
Each agent MAY have a personal name in the roster. Where it has one, the office SHALL show the name wherever it
names the agent: the name tag, the Team list, Needs you, For you, the Board and Projects. The agent's role
SHALL show in smaller text in the Team list, on the agent card and on the Board, and SHALL NOT show on the name
tag. An agent without a name SHALL show its role instead, as before.

#### Scenario: Name first, role in small print
- **WHEN** the Builder is named "Leo" in the roster and you open the Team list
- **THEN** the row says "Leo", with "Builder" in smaller text after it

#### Scenario: The card says who and what
- **WHEN** you click Leo
- **THEN** the card's heading is "Leo", with "Builder · Writes the code" underneath

#### Scenario: No name yet
- **WHEN** an agent has no name in the roster
- **THEN** the office shows its role, such as "Reviewer", wherever it would show the name

#### Scenario: A bad name is refused
- **WHEN** a name in the roster is longer than 40 characters or has more than one line
- **THEN** the office does not start, and says which roster field to fix
