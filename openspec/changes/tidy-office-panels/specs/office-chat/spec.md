## MODIFIED Requirements

### Requirement: A chat log of the office
The office SHALL show a Chat section in the left column, folded like Needs you and Team, listing the latest
lines with who said them, when, and the project when there is one. It SHALL offer All, Work and Social filters,
and SHALL keep at most the last 100 lines of the open window. Its lines SHALL scroll inside the section.

#### Scenario: Filtering to work
- **WHEN** the log holds work and social lines and you choose Work
- **THEN** only the work lines show

#### Scenario: A long day
- **WHEN** more than 100 lines have been said since you opened the office
- **THEN** the log keeps the newest 100

## ADDED Requirements

### Requirement: The chat follows the newest line
While you are at the bottom of the chat, each new line SHALL scroll into view. When you have scrolled up to read,
the chat SHALL stay where you are and show a "↓ N new" button counting the lines that arrived since; choosing it,
or scrolling back to the bottom, SHALL show the newest line and clear the count.

#### Scenario: Following along
- **WHEN** you are at the bottom of the chat and a new line arrives
- **THEN** the new line is in view without you scrolling

#### Scenario: Reading back
- **WHEN** you scrolled up to read and three new lines arrive
- **THEN** the chat stays where you were and shows "↓ 3 new"; choosing it shows the newest line
