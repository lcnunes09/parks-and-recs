# Spec Delta

## ADDED Requirements

### Requirement: A rules command prints the current rules, checked
The reporter SHALL have a command that asks the office relay for the current rules and prints the rules, the guide
version, when they were signed, and the agent library address. It SHALL check the rules' signature against the owner's
public key before printing anything, and SHALL print nothing but one fixed sentence when the check fails.

#### Scenario: Good rules
- **WHEN** the command runs and the relay answers with rules signed by the owner's key
- **THEN** it prints the rules, the version, the signing time and the library address

#### Scenario: Forged or tampered rules
- **WHEN** the relay answers with rules whose signature does not match the owner's key, or whose text was changed
- **THEN** the command prints one fixed sentence saying the rules could not be trusted and prints no rule text

#### Scenario: Older rules
- **WHEN** the relay answers with rules older than the newest version this computer has already read
- **THEN** the command refuses them with one fixed sentence and keeps what it read before

### Requirement: A failed read never blocks a thread
The rules command SHALL never stop a session. When the relay cannot be reached, answers late, answers with nothing, or
the reporter is out of date, it SHALL print one plain sentence with the reason and finish, and the thread SHALL carry
on with the fixed rules in its line and tell the owner once that the rules could not be read.

#### Scenario: The relay is down
- **WHEN** the relay does not answer within a short time limit
- **THEN** the command finishes with one sentence naming the reason, and the thread works on

#### Scenario: Told once
- **WHEN** the read has failed
- **THEN** the thread says so once in its first reply and not again in that thread

### Requirement: Reading the rules is reported without anything private
When the command succeeds it SHALL report to the office only the project's name and the whole-number rules version it
read. It SHALL send no rule text, address or key.

#### Scenario: A report
- **WHEN** a thread in a project reads rules version 9
- **THEN** the office learns that project read version 9 and nothing else

### Requirement: The agent library address arrives with the rules
The rules command SHALL print the owner's agent library address as part of the checked rules, so a project no longer
carries a pasted address. The shared rules SHALL still forbid copying the address into pull requests, commits, specs
or chat.

#### Scenario: A named agent
- **WHEN** a thread must read an agent's rules and has run the command
- **THEN** it has the library address from the command's output and needs no address pasted in its project

#### Scenario: No library yet
- **WHEN** the owner has no shared library
- **THEN** the command prints no address and says so in one line
