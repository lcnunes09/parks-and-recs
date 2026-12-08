## ADDED Requirements

### Requirement: The Cloud crew shows the relay's health
When a relay is set up, Team SHALL show its health in one short line (Fine, Heads-up, Warning or Unavailable), and the
Control tower SHALL show the state with today's counts and when they start again. The line SHALL NOT replace "No
cloud sessions right now" or the refused-key message. The window SHALL never learn a key or the relay's address.

#### Scenario: Looking at Team
- **WHEN** the relay is at Heads-up and you look at the Cloud crew
- **THEN** the short line says "Heads-up" next to the crew, with a way to read more

#### Scenario: Looking at the Control tower
- **WHEN** you open the Control tower while the relay is Fine
- **THEN** it shows "Fine", today's requests and rows read against the daily allowance, and the line that Cloudflare's own numbers are in the Cloudflare dashboard

#### Scenario: A window opened later
- **WHEN** you open the office window while the relay is Unavailable
- **THEN** it already shows "Unavailable"

#### Scenario: The refused key
- **WHEN** the relay is refusing the office's read key
- **THEN** Team shows the refused-key message and the health line says nothing about counts
