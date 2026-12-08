# Spec Delta

## ADDED Requirements

### Requirement: Extras join, stay and leave as quiet facts
The chat SHALL write one quiet line, costing 0 tokens, when an extra joins, stays on for the next thread of the
same role, or leaves. Each line SHALL name the extra with their role and the word "extra", end with the thread's
plain title, and say only that the thread ended when it is the leaving line.

#### Scenario: Joining
- **WHEN** an extra builder joins for a thread
- **THEN** the chat says that Nova, with the role "Builder, extra", joined for that thread, and no greeting is spoken

#### Scenario: Leaving
- **WHEN** their thread ends
- **THEN** the chat says the extra is heading out and that the thread ended, with the thread's title last

#### Scenario: Staying on
- **WHEN** an extra's thread ends and the next thread in line needs the same role
- **THEN** the chat says the extra took the next thread of that role, and no leaving line is written

#### Scenario: A long title or none
- **WHEN** the thread's title is very long, or empty
- **THEN** the title wraps at the end of the line without hiding the facts, and an empty title reads "Untitled session"

### Requirement: An extra speaks only when they spend fun tokens
An extra SHALL NOT greet or say goodbye by default. When an extra chooses to spend fun tokens, they MAY say one
short line when they arrive and one when they leave, shown as a speech bubble in the office and as a chat bubble
marked "fun tokens", like café talk, in the voice of their trait. That speech SHALL come from the same fun wallet as
any teammate's, and SHALL NOT name a command, a file or message text.

#### Scenario: The silent default
- **WHEN** an extra joins and spends no fun tokens
- **THEN** only the quiet join line appears, and nobody speaks

#### Scenario: Fun tokens
- **WHEN** an extra spends fun tokens as they arrive
- **THEN** a speech bubble shows in the office and a bubble marked "fun tokens" appears in the chat

#### Scenario: Repeatable lines
- **WHEN** the same seed is used twice
- **THEN** the same quiet lines are chosen, so tests can check them
