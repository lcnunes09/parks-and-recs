# Spec Delta

## ADDED Requirements

### Requirement: A role tag is read the same in every spelling
The office and the reporter SHALL read a role tag (at the start of a thread's title, or on a `Role:` line) with
capitals, extra spaces and hyphens ignored, so "Quick fix", "Quick-fix", "Quickfix" and "QUICK FIX" each name the one
quick fix role. Both SHALL read tags through one shared list of the eight roles; a word outside the list SHALL still
give no role, and nothing SHALL be guessed from other words of the title.

#### Scenario: A quick fix in another spelling
- **WHEN** a thread's title is "Quick-fix: Misaligned footer link"
- **THEN** the thread is seated on the Builder on the quick fix chain, and its row shows "Misaligned footer link"

#### Scenario: The same title through the reporter
- **WHEN** a thread's first message states the title "Quickfix: Broken cover image" and holds no labelled lines
- **THEN** the reporter sends the quick fix role, and nothing else of the title

#### Scenario: A near miss
- **WHEN** a title starts "Quick fixes:" or "Quick:"
- **THEN** it names no role and the thread shows as having no role chosen
