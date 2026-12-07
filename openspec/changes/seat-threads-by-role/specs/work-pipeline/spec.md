# Spec Delta

## ADDED Requirements

### Requirement: A hand-over keeps one feature and approves nothing
When a thread is handed from one teammate to another, its feature SHALL stay the same feature, with each stage's
work shown on the teammate who did it. A hand-over SHALL NOT approve a stage, and a stage waiting for the owner
SHALL stay in Needs you until the owner approves it.

#### Scenario: One feature across teammates
- **WHEN** a thread works on a feature's proposal with Iris and then builds it with Leo
- **THEN** the feature shows one row, with Spec work by Iris and Build work by Leo

#### Scenario: Moving on is not approving
- **WHEN** the thread starts on a build branch while the proposal is still waiting for the owner
- **THEN** Needs you still asks the owner to approve the proposal

#### Scenario: Investigating is not a stage
- **WHEN** a thread is an investigation and has no feature branch
- **THEN** it shows on its teammate without creating a feature or a stage
