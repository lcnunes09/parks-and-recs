## MODIFIED Requirements

### Requirement: A chat log of the office
The office SHALL show a Chat section in the left column, folded like Needs you and Team, listing the latest
lines with who said them, when, and the project when there is one. Every line SHALL be readable in both light
and dark mode, and the project SHALL show as a small quiet tag that doesn't outweigh the speaker's name. It
SHALL offer All, Work and Social filters, and SHALL keep at most the last 100 lines of the open window.

#### Scenario: Filtering to work
- **WHEN** the log holds work and social lines and you choose Work
- **THEN** only the work lines show

#### Scenario: A long day
- **WHEN** more than 100 lines have been said since you opened the office
- **THEN** the log keeps the newest 100

#### Scenario: Dark mode
- **WHEN** your computer uses dark mode
- **THEN** work lines are light text on a dark bubble, as easy to read as the café lines

### Requirement: Work lines come from real work
The office SHALL add a work line when an agent hands work to a helper, when a helper finishes, when an agent
stops for your OK, when an agent has a reply for you, and when a free agent starts working. A work line SHALL
use only what the office already knows and SHALL NOT contain prompts, replies, code, commands or file names.

#### Scenario: A hand-off
- **WHEN** Leo starts Priya as a helper
- **THEN** the log shows Leo saying "Over to you, Priya", marked as work

#### Scenario: Waiting for you
- **WHEN** Sam stops at a gate to run a command
- **THEN** the log shows Sam saying "I need your OK to run a command"

#### Scenario: Nothing private
- **WHEN** an agent runs a command
- **THEN** no line contains the command's text

## ADDED Requirements

### Requirement: Specific work lines
A starting line SHALL say what the agent starts doing in its status words, cloud work SHALL say "in the cloud"
in the line's small print, and the same agent SHALL NOT say the same work line twice within 10 minutes.

#### Scenario: Starting in the cloud
- **WHEN** a cloud thread makes Sam start reading files on parks-and-recs
- **THEN** the log shows Sam saying "Reading files", with "in the cloud" and the parks-and-recs tag in small print

#### Scenario: No echo
- **WHEN** Sam starts on the same thing again five minutes later
- **THEN** the log doesn't repeat the line
