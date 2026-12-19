# Spec Delta

## ADDED Requirements

### Requirement: The labelled lines count anywhere in a thread's first message
The reporter SHALL look for the two labelled lines (`Role:` and `Feature:`) as a pair of neighbouring lines anywhere in
a thread's first message, in either order, whatever indent, quote mark or list dash stands before them, and not only
at the very start. A single labelled line with no neighbour SHALL NOT count. The first pair with a valid role SHALL
be used. The reporter SHALL stop looking after the first 64,000 characters of the message.

#### Scenario: Lines after background text
- **WHEN** a thread's first message opens with attachments and project background, and later holds the lines `Role: Builder` and `Feature: thread-role-detection`
- **THEN** the office seats the thread on the builder and joins it to that feature

#### Scenario: Indented lines
- **WHEN** the two lines are indented or inside a quoted note
- **THEN** they are read the same as lines at the left edge

#### Scenario: A lone line
- **WHEN** a message holds a single `Role: Builder` line with no `Feature:` line next to it
- **THEN** it is ignored and the title tag is tried

### Requirement: The title tag works as a second source
When a thread's first message states the thread's title, the reporter SHALL read a role tag at the start of that title
(one of the eight roles) as the thread's role, only when the labelled lines gave none. Nothing else of the title SHALL
be read for this purpose.

#### Scenario: Title only
- **WHEN** a thread's first message states the title "Spec writer: Plan the export" and holds no labelled lines
- **THEN** the thread is seated on the spec writer

#### Scenario: Lines win
- **WHEN** the labelled lines say Reviewer and the title says "Builder: Fix export"
- **THEN** the thread is seated on the reviewer

#### Scenario: No tag
- **WHEN** the title does not start with one of the eight roles and there are no labelled lines
- **THEN** the thread shows as having no role yet, never a guessed one

### Requirement: Reading further sends no more
Reading more of the first message SHALL NOT change what leaves the computer: only a role from the closed list and a
plain feature name, and never the message, the title or any other line.

#### Scenario: A long message
- **WHEN** a first message of tens of thousands of characters holds the two lines among other text
- **THEN** the note carries only the role word and the feature name
