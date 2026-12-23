# Spec Delta

## ADDED Requirements

### Requirement: The rules ask for a title line when instructions are written
The shared rules SHALL ask a starter who writes a thread's instructions to put a line `Thread title: "<the title>"`
beside the `Role:` and `Feature:` lines, without adding a line to the rule list or raising it past its cap. The
guide's version SHALL go up and its change list SHALL say what a project does about it.

#### Scenario: Starter writes instructions
- **WHEN** a starter follows the rules for a thread with instructions
- **THEN** the instructions begin with the role, feature and title lines

#### Scenario: Copies stay equal
- **WHEN** the rules change
- **THEN** the computer's block, the Connections text and the guide's copy block hold the same words

### Requirement: The guide names the gap for threads started from the owner's message
The guide SHALL say that a thread started straight from the owner's message has no place for these lines, that its
title must begin with its role, and that the office can show its title only when it can read it from the app.

#### Scenario: Reader of the guide
- **WHEN** a project reads the Starting a thread section
- **THEN** it learns what to do for a thread without instructions and what the office shows when the title cannot be read
