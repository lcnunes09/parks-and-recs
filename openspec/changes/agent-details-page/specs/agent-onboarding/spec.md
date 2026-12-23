# Spec Delta

## ADDED Requirements

### Requirement: An introduction can say what the teammate is for
The introduction SHALL accept one short plain description of what the teammate does and when to use it. It SHALL
be optional, checked like the other plain fields, and an invalid description SHALL be dropped without refusing
the rest of the introduction. The Hire card SHALL show it in a **Description** field the owner can change before
pressing Hire.

#### Scenario: A description arrives
- **WHEN** an introduction carries a valid description
- **THEN** the Hire card shows it in the Description field

#### Scenario: A bad description
- **WHEN** the description is too long or looks like a secret
- **THEN** the introduction is still accepted without it and the card says "No description yet"

#### Scenario: The owner changes it
- **WHEN** the owner edits the field and presses Hire
- **THEN** the teammate keeps the owner's words

### Requirement: Later introductions never undo the owner's words
An introduction for a teammate that is already hired SHALL NOT replace a description the owner edited.

#### Scenario: Re-introduction
- **WHEN** a hired teammate introduces itself again with different words
- **THEN** the owner's edited description stays
