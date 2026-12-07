## MODIFIED Requirements

### Requirement: Only known senders
A note SHALL come from one of four places: a Claude Code session on the owner's computer, an OpenAI Codex
session on the owner's computer, the office's Muse helper in the owner's browser, or one of the owner's
scheduled tasks. Adding a new place SHALL need its own approved change.

#### Scenario: A note from an unknown place is refused
- **WHEN** a note claims to come from somewhere else, such as an email
- **THEN** the office refuses the note and says where it came from was not recognised

#### Scenario: A note from the Muse helper is accepted
- **WHEN** a note says it comes from the Muse helper, carries the Muse helper's key, and has every required detail
- **THEN** the office accepts it and it moves the Muse teammate

#### Scenario: The Muse helper only says open, working or quiet
- **WHEN** a note from the Muse helper claims anything other than Muse opening, Muse working, Muse finishing a
  piece of work, or Muse going quiet (for example, an approval request or a prompt)
- **THEN** the office refuses the note
