# Spec Delta

## ADDED Requirements

### Requirement: A thread can state its project name
The reporter SHALL read a `Project:` line from the same place and in the same way as the `Role:` and `Feature:`
lines, as part of a group of neighbouring labelled lines. A single `Project:` line SHALL NOT count, and a name that
is not a plain name SHALL be dropped without dropping the role or feature.

#### Scenario: Three lines after background text
- **WHEN** a first message holds `Role: Builder`, `Feature: export` and `Project: Next game` together, deep inside other text
- **THEN** the thread reports the role, the feature and the project name "Next game"

#### Scenario: A lone line
- **WHEN** a message holds only a `Project: Next game` line
- **THEN** it is ignored

#### Scenario: A name with markup
- **WHEN** the project line holds text with angle brackets or a link
- **THEN** the name is dropped and the role and feature still count

### Requirement: The title can carry the project as a fallback
When no `Project:` line was found and the first message states the thread's title, the reporter SHALL read a name in
square brackets at the end of that title as the project name, under the same name rules. Nothing else of the title
SHALL be read for this purpose.

#### Scenario: Thread started from the owner's message
- **WHEN** the title is "Spec writer: Plan export [Next game]" and there are no labelled lines
- **THEN** the thread reports the project name "Next game"

#### Scenario: Lines win
- **WHEN** the lines say "Next game" and the title ends with "[Other]"
- **THEN** the project name is "Next game"

### Requirement: Reading the project name sends no more
Only the plain project name SHALL leave the computer for this purpose, together with the role and feature already
sent. The message, the title and every line that does not match SHALL NOT leave it.

#### Scenario: A long message
- **WHEN** a first message of tens of thousands of characters holds the three lines among other text
- **THEN** the note carries only the role word, the feature name and the project name
