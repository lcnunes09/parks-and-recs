## ADDED Requirements

### Requirement: A read-only dashboard summary
The office SHALL answer a dashboard request with a short summary of the team: for each agent its id, its state and,
when it has one, its project; each teammate's id and name; how many approval questions are waiting; and, only when
the fun budget is on, today's token numbers. The summary SHALL contain nothing else: no prompts, code, files,
commands, labels, topics, session names, status lines, tools, computer names, model names, thoughts or keys. The
answer SHALL say it must not be cached.

#### Scenario: A widget reads the summary
- **WHEN** a widget on this computer asks for the dashboard with the dashboard key
- **THEN** it gets each agent's id and state, each teammate's name, and the number of waiting questions

#### Scenario: Private facts stay out
- **WHEN** an agent's latest note carried a label, a topic, a session name, a status line, a tool, a model and a computer name
- **THEN** none of them appear in the dashboard summary

#### Scenario: Token numbers only when the budget is on
- **WHEN** the fun budget is on
- **THEN** the summary has today's token numbers and no thoughts, per-agent spending or Agent of the Week

#### Scenario: Never cached
- **WHEN** the dashboard summary is sent
- **THEN** it says it must not be stored by any cache

### Requirement: The dashboard key only reads
The office SHALL make a separate dashboard key the first time it starts, kept in its own file readable only by you,
and SHALL refuse to start when that file can be read by others. The dashboard key SHALL open only the dashboard
summary. The office key SHALL NOT open the dashboard summary. Keys SHALL be compared in a way that does not reveal
them through timing. Deleting the dashboard key file and restarting the office SHALL make a new dashboard key and
leave the office key unchanged.

#### Scenario: No key or a wrong key
- **WHEN** someone asks for the dashboard without a key or with a wrong key
- **THEN** the office refuses with "not allowed"

#### Scenario: The office key is not a dashboard key
- **WHEN** someone asks for the dashboard with the office key
- **THEN** the office refuses with "not allowed"

#### Scenario: The dashboard key cannot write
- **WHEN** someone uses the dashboard key to send an activity note, ask or wait for an approval answer, check the model rule, or open the office window
- **THEN** the office refuses, and nothing is recorded

#### Scenario: Another host name
- **WHEN** a dashboard request arrives with a host name that is not this computer's
- **THEN** the office refuses it before checking the key

#### Scenario: Another website
- **WHEN** a web page from another site asks the browser to read the dashboard
- **THEN** the office gives no permission for that site to read the answer

#### Scenario: A new dashboard key
- **WHEN** you delete the dashboard key file and restart the office
- **THEN** the office makes a new dashboard key, the old one stops working, and the office key is unchanged

#### Scenario: Key file open to others
- **WHEN** the dashboard key file can be read by other users
- **THEN** the office refuses to start and says how to fix it
