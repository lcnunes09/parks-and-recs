# Spec Delta

## ADDED Requirements

### Requirement: Threads read the named agent and report its version
The shared rules SHALL tell a thread that, when the owner named an agent or its role is not one of the eight, it
reads the agent library at the address in its instructions (the list shows agents for its project), follows the
matching agent's rules, and adds an `Agent:` line among its top lines naming the agent and version it followed. If it cannot read the
library it SHALL carry on as the plain role and say so. The rules block SHALL stay within its line limit and the
guide version SHALL rise by one.

#### Scenario: A named agent
- **WHEN** a thread is told to work as the iOS builder
- **THEN** it reads that agent's rules first and its top lines include the agent and version

#### Scenario: The library cannot be read
- **WHEN** the address does not answer
- **THEN** the thread works as the plain role and tells the owner it could not read the library

#### Scenario: The block still fits
- **WHEN** the rule is added
- **THEN** the two lines about green checks are one line and the block has no more lines than before

#### Scenario: The address is not public
- **WHEN** the public guide is read
- **THEN** it holds no library address; only the owner's copy from Connections does

## REMOVED Requirements

### Requirement: A thread proposes a specific teammate when no role fits
**Reason**: The owner does not want threads to ask for new teammates; the owner creates agents in the library.
**Migration**: The change that introduced this was never built; it is deleted. Nothing to migrate.
