# Spec Delta

## ADDED Requirements

### Requirement: Every teammate has one description to show
The office SHALL show, for each teammate, the owner's edit if there is one, otherwise the introduction's words,
otherwise the shipped words, otherwise nothing. An extra teammate SHALL show its role's description.

#### Scenario: Order of sources
- **WHEN** a hired teammate has an introduction description and the owner has edited it
- **THEN** the owner's words are shown

#### Scenario: Extra
- **WHEN** an extra Builder is working
- **THEN** its card shows the Builder's description
