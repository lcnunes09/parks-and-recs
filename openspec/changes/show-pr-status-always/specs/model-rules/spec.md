# Spec Delta

## ADDED Requirements

### Requirement: The model warning says where to change the model
Each warning SHALL carry one more muted line of plain help text, never a button, saying where the model is changed
for the place the thread runs. The line sits full width under "Using ...", wraps without cutting words, is never truncated,
and is read in order after "Using ...". The warning keeps its single Dismiss, at the same place as today.

#### Scenario: A cloud thread
- **WHEN** a warning is for a thread that runs in the cloud
- **THEN** it shows "Change it in the project's settings or the model picker in the thread."

#### Scenario: A local session
- **WHEN** a warning is for a local session
- **THEN** it shows "Change it with /model in that session."

#### Scenario: A scheduled task
- **WHEN** a warning is for a scheduled task's shift
- **THEN** it shows "Change it in that task's settings."

#### Scenario: The roster
- **WHEN** a warning is for the team roster's model
- **THEN** it shows "Change it in the team roster."

#### Scenario: Still small and quiet
- **WHEN** a warning with this line shows, in a column or on a phone, in light or dark
- **THEN** the line is muted text under "Using ...", wraps without cutting words, adds no button, and the warning stays out of Needs you and every count

#### Scenario: Dismiss
- **WHEN** the owner presses Dismiss
- **THEN** the whole warning, with the line, is hidden as before
