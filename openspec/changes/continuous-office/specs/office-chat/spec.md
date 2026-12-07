# Spec Delta

## MODIFIED Requirements

### Requirement: A chat log of the office
The office SHALL show a Chat section in the left column, folded like Needs you and Team, listing the latest
lines with who said them, when, and the project when there is one. It SHALL offer All, Work and Social filters.
The office SHALL keep today's chat until midnight, and every page SHALL show its newest 100 lines, including
right after a reload.

#### Scenario: Filtering to work
- **WHEN** the log holds work and social lines and you choose Work
- **THEN** only the work lines show

#### Scenario: A long day
- **WHEN** more than 100 lines have been said today
- **THEN** the log keeps the newest 100

#### Scenario: A reload keeps the chat
- **WHEN** the chat shows "Iris went to the café" and you reload the page
- **THEN** the chat still shows that line, with the same time
