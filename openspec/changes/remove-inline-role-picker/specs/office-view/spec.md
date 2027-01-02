## ADDED Requirements

### Requirement: Thread cards show missing-role warnings without inline role buttons
When a thread in the Threads panel has no role, its card SHALL continue to show the missing-role warning
("Needs fixing: no role", or combined with any other missing identity part) and SHALL NOT display inline
"Choose a role" buttons.

#### Scenario: Unlabelled thread card in the Threads panel
- **WHEN** a thread with no reported role appears in the Threads panel
- **THEN** the card displays the "Needs fixing: no role" warning and shows no inline "Choose a role" button group

#### Scenario: Queued-work role dropdown stays available
- **WHEN** the owner views a thread with no role on the Board / Teammates queued-work view
- **THEN** the existing "Choose a role…" dropdown continues to work unchanged
