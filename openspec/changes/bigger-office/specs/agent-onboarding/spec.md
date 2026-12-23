# Spec Delta

## MODIFIED Requirements

### Requirement: Limits that keep the office readable
The office and the relay SHALL accept every introduction and hold it until the owner decides, with no limit on
hired agents or on waiting requests. Readability SHALL come from how the office shows many teammates, not from
refusing any. The relay's protection of its own size and speed (the size of one introduction, how many arrive in a
minute) SHALL stay, and SHALL answer "try again shortly" without losing a request already held.

Strangers held aside do not count as waiting requests.

#### Scenario: Many waiting
- **WHEN** a twentieth introduction arrives while nineteen wait
- **THEN** it is taken and held, and the Hire card list shows all twenty

#### Scenario: Many hired
- **WHEN** forty agents are hired and another request is waiting
- **THEN** Hire on its card is available

#### Scenario: A flood
- **WHEN** introductions arrive faster than the relay's per-minute protection allows
- **THEN** the sender is told to try again shortly, and nothing already held is lost
