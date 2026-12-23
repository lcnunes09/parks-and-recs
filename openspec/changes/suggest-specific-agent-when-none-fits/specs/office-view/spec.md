# Spec Delta

## ADDED Requirements

### Requirement: Rows with no fitting teammate can ask for a specific one
A row that is Generalist by fallback, has "no role yet", or names a job nobody was hired for SHALL offer, beside
the role picker, **Ask for a specific teammate**. It SHALL open a Hire card already filled with the row's project
and plain feature topic for the owner to complete. Nothing SHALL be sent until the owner presses Hire, and the
owner SHALL still be able to keep Generalist or choose one of the eight roles.

#### Scenario: A no-role row
- **WHEN** a row shows "no role yet"
- **THEN** it offers the role choices and "Ask for a specific teammate"

#### Scenario: A real Generalist
- **WHEN** a thread was started as Generalist on purpose and its work is unclear
- **THEN** it shows no such choice

#### Scenario: Opening the card
- **WHEN** the owner taps the choice
- **THEN** a draft Hire card opens prefilled and nothing is hired or sent until Hire

#### Scenario: Never an alert
- **WHEN** such a row is shown
- **THEN** it adds nothing to the Needs you count, the lantern, the tab title or the sound
