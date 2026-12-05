# Spec Delta

## ADDED Requirements

### Requirement: Free agents answer each other
A social conversation SHALL be a written exchange of two to four lines in which every line after the first
answers the line before it and comes from a different speaker than that line. Exchanges SHALL fit the spot and
MAY draw on the speakers' moods, the time of day, their jobs, a hand-off between them earlier today, and how
busy the day has been, using only facts the office already shows. Lines SHALL NOT contain prompts, replies,
code, commands or file names, and SHALL cost 0 tokens.

#### Scenario: An answer, not a new remark
- **WHEN** Iris and Sam are free at the lunch table and a conversation starts
- **THEN** the second line is said by the other agent and answers the first

#### Scenario: A thank-you for a hand-off
- **WHEN** Leo handed work to Priya earlier today and both are free at the café
- **THEN** one of the possible exchanges thanks Priya by name for picking it up

#### Scenario: Only office facts
- **WHEN** an agent ran a command before its break
- **THEN** no social line contains the command or any file name

### Requirement: No repeated conversations
The office SHALL NOT start an exchange that was used anywhere in the office in the last hour, and SHALL use
each fitting exchange once before using any of them again, while enough fitting exchanges remain.

#### Scenario: An afternoon at the café
- **WHEN** ten conversations happen at the café in one hour
- **THEN** no two of them are the same exchange

### Requirement: Conversations read together in the log
The Chat section SHALL show the lines of one conversation together, under a small heading with the place, in
the order they were said, even while another spot is talking.

#### Scenario: Two spots at once
- **WHEN** a conversation runs at the café while another runs at the games corner
- **THEN** each conversation's lines show together under "at the café" and "at the games corner"

### Requirement: Model-written lines reply to each other
With the fun budget on, the office SHALL give the model the opening line and SHALL ask for lines that answer
each other in turn. It SHALL send no fact beyond those already allowed for banter.

#### Scenario: A model-written reply
- **WHEN** the fun budget is on and Kenji opens with "Best of three?"
- **THEN** the request includes that opening line, and the lines that come back are used in turn after it
