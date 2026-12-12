## ADDED Requirements

### Requirement: The Cloud crew shows the relay's health
When a relay is set up, Team SHALL show its health as one short line on the Cloud crew heading ("Relay:" and the
level), and the Control tower SHALL show a Relay health card. Neither SHALL replace "No cloud sessions right now" or
the refused-key message, nor use the colour kept for things that wait on you. The window SHALL never learn a key or
the relay's address.

#### Scenario: Looking at Team
- **WHEN** the relay is at Heads-up and you look at the Cloud crew
- **THEN** the heading shows "Relay: Heads-up", and choosing it opens the Control tower's Relay health card

#### Scenario: Looking at the Control tower
- **WHEN** you open the Control tower while the relay is Fine
- **THEN** the card shows "Relay: Fine" with a line saying what that means, today's requests, rows read and rows stored against the daily allowance, when the counts start again, when the office last asked, and the line that Cloudflare's own numbers are in the Cloudflare dashboard

#### Scenario: Not Fine
- **WHEN** the relay is at Heads-up, Warning or Unavailable
- **THEN** the card also names the guide (docs/relay-usage.md) and still shows the Cloudflare line

#### Scenario: Unavailable
- **WHEN** the relay cannot be reached
- **THEN** Team's Cloud crew says its list may be out of date, and the card shows the last counts the office knows, dimmed, with the time they were known

#### Scenario: Before the first answer
- **WHEN** the office has not yet had an answer from the relay
- **THEN** Team shows no level and the card says it is not checked yet

#### Scenario: A window opened later
- **WHEN** you open the office window while the relay is Unavailable
- **THEN** it already shows "Unavailable"

#### Scenario: The refused key
- **WHEN** the relay is refusing the office's read key
- **THEN** Team shows the refused-key message, no level is drawn, and the card says only that the read key was refused
