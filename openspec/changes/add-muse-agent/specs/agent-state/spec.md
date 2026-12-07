## ADDED Requirements

### Requirement: One teammate per Muse task
The first Muse task seen SHALL show on the Muse teammate. Each further Muse task running at the same time SHALL
get an extra teammate with the Muse badge at a free new-hires desk, who stays with that task until it finishes
or has been quiet for 30 minutes, and then leaves. This SHALL follow the same rule as extra Codex sessions, and
Muse tasks SHALL never be given to Claude teammates or to Codex teammates.

#### Scenario: Three Muse tasks, three people
- **WHEN** Muse runs three tasks in Edge at the same time
- **THEN** the office shows the Muse teammate and two extra Muse teammates working at three desks

#### Scenario: An extra Muse teammate leaves
- **WHEN** one of those tasks finishes
- **THEN** its extra teammate leaves the office, and the other tasks keep their teammates

#### Scenario: A quiet task is let go
- **WHEN** a Muse task has sent nothing for 30 minutes
- **THEN** its teammate stops working on it, as if it had finished

### Requirement: Muse teammates are free when nothing is seen
When the office sees no Muse task and no Muse tab in front, the Muse teammate SHALL be free and live office
life like any idle teammate. The office SHALL NOT show the Muse teammate as working from a guess.

#### Scenario: Not using Muse
- **WHEN** the owner has not used Muse in Edge for the last 10 minutes
- **THEN** the Muse teammate is free and goes about office life

#### Scenario: Muse open but idle
- **WHEN** a Muse tab is in front but Muse is running no task in Edge
- **THEN** the Muse teammate sits at her desk shown as "Muse is open", not as working
