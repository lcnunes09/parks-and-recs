## ADDED Requirements

### Requirement: Token counts on a note
At the end of a turn, a helper's finish or a session's end, a note MAY carry the session's token counts so far,
per model, as whole numbers only. Counts that are not in the expected shape SHALL be dropped and the rest of the
note kept.

#### Scenario: Token counts are kept
- **WHEN** a turn ends and the note says the session used 1,200 new tokens and 300 written tokens on Sonnet 5.5
- **THEN** the office keeps those counts with the note

#### Scenario: Token counts that are not numbers are dropped
- **WHEN** a note's token counts contain words, negative numbers or more than eight models
- **THEN** the office drops the counts and still accepts the rest of the note

#### Scenario: Nothing but numbers
- **WHEN** a note's token counts arrive with a prompt or a file name tucked inside them
- **THEN** the office keeps only the numbers per model and throws the rest away
