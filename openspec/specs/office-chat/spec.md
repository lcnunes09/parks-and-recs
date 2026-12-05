# office-chat Specification

## Purpose

The office chat: work lines from real work (hand-offs, gates, replies) and social lines from free time, in one log you can filter, with no work content in the social lines.

## Requirements

### Requirement: A chat log of the office
The office SHALL show a Chat section in the left column, folded like Needs you and Team, listing the latest
lines with who said them, when, and the project when there is one. It SHALL offer All, Work and Social filters,
and SHALL keep at most the last 100 lines of the open window.

#### Scenario: Filtering to work
- **WHEN** the log holds work and social lines and you choose Work
- **THEN** only the work lines show

#### Scenario: A long day
- **WHEN** more than 100 lines have been said since you opened the office
- **THEN** the log keeps the newest 100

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

### Requirement: Free agents chat
When two or more free agents sit at the same spot, they SHALL take turns saying short lines that fit the spot,
their moods and the time of day, each shown as a speech bubble over the speaker and in the log as social. A
conversation SHALL stop as soon as one of them goes back to work. Only one conversation SHALL run at a spot at
a time. Social lines SHALL cost 0 tokens.

#### Scenario: Coffee talk
- **WHEN** Iris and Kenji are both free at the café
- **THEN** they take turns saying café lines, each as a bubble over the speaker and as a social line in the log

#### Scenario: Work interrupts
- **WHEN** Kenji starts working in the middle of a conversation
- **THEN** the conversation stops and Kenji walks back to his desk

#### Scenario: Nobody to talk to
- **WHEN** an agent sits alone at a spot
- **THEN** it says nothing

### Requirement: Calm chat
Speech bubbles SHALL appear without movement when the system asks for reduced motion, and the same seed SHALL
give the same conversations, so tests can check them.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and two agents chat
- **THEN** the bubbles appear and disappear without animating
