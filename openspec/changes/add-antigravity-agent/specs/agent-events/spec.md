## MODIFIED Requirements

### Requirement: Only known senders
A note SHALL come from one of four places: a Claude Code session on the owner's computer, an OpenAI Codex
session on the owner's computer, an Antigravity session on the owner's computer, or one of the owner's
scheduled tasks. Adding a new place SHALL need its own approved change.

#### Scenario: A note from an unknown place is refused
- **WHEN** a note claims to come from somewhere else, such as an email
- **THEN** the office refuses the note and says where it came from was not recognised

#### Scenario: A note from Antigravity is accepted
- **WHEN** a note says it comes from an Antigravity session on the owner's computer and has every required detail
- **THEN** the office accepts it like a note from Claude Code
