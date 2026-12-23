# Spec Delta

## ADDED Requirements

### Requirement: A plain job label is read as the role when it is not one of the eight
When the role word of a thread is not one of the eight roles but is a plain short label, the reporter SHALL send it
as the thread's job label instead of dropping it. Nothing else of the message SHALL be sent.

#### Scenario: A specific job
- **WHEN** a thread's title starts with "Thumbnail designer:"
- **THEN** the office receives the label "Thumbnail designer" and no other text

#### Scenario: An unsafe label
- **WHEN** the label is long, has markup or looks like a secret
- **THEN** it is dropped and the thread counts as having no role, as today

#### Scenario: One of the eight
- **WHEN** the word is one of the eight roles
- **THEN** it is read as before
