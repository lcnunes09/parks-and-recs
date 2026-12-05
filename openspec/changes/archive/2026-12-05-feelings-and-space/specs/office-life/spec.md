# Spec Delta

## ADDED Requirements

### Requirement: Agents show how they feel
Each agent SHALL show one mood at a time on its face, chosen from what it is doing and its needs: worried while
waiting for you, focused while working or thinking, proud when it has replied, then tired, hungry or bored when
that need is low, and happy otherwise. An agent playing ping-pong or eating lunch SHALL look happy. The agent
card SHALL also say the mood in words.

#### Scenario: Worried while waiting
- **WHEN** an agent asks for your approval
- **THEN** its face looks worried and its card says "Feeling: Worried"

#### Scenario: Tired when energy is low
- **WHEN** a free agent's energy is low and its other needs are fine
- **THEN** its face looks tired, with half-closed eyes

#### Scenario: Happy at play
- **WHEN** two agents play ping-pong
- **THEN** both faces smile, whatever their needs

#### Scenario: Mood in words
- **WHEN** you open an agent's card
- **THEN** it says how the agent feels in one word

### Requirement: Personal space
People and pets SHALL NOT walk through each other. A character about to bump into another SHALL step aside
around it, or wait briefly when there is no room, and then carry on. No two characters SHALL stand on the same
spot.

#### Scenario: Nobody walks through anyone
- **WHEN** an agent walks to the sofa and another agent stands in its way
- **THEN** it steps around that agent instead of through it

#### Scenario: Pets go around people
- **WHEN** a pet wanders across your path
- **THEN** you and the pet go around each other

#### Scenario: Never stuck
- **WHEN** two agents meet in a narrow gap with no room to step aside
- **THEN** one waits a moment and both carry on within a few seconds
