# Spec Delta

## MODIFIED Requirements

### Requirement: Limits that keep the office readable
The office SHALL accept at most 24 hired agents and 5 waiting requests at a time. Requests beyond that SHALL be
refused with a plain message to the creator, and SHALL NOT push older requests out. The limit on hired agents SHALL
be the same on the office and on the relay, so a request is never accepted by one and refused by the other.

Strangers held aside do not count toward the five waiting requests.

#### Scenario: Too many waiting
- **WHEN** a sixth introduction arrives while five wait
- **THEN** it is refused and the five stay, and the Control tower says once how many introductions were refused today

#### Scenario: Twenty-four hired
- **WHEN** twenty-four agents are hired and a request is waiting
- **THEN** Hire on its card is unavailable and says "24 of 24 hired. Let one go first", the request keeps its place, and it can be hired after a Let go

#### Scenario: Between twelve and twenty-four
- **WHEN** twelve agents are hired and a request is waiting
- **THEN** Hire on its card is available

#### Scenario: The same limit on both sides
- **WHEN** the office has 24 hired agents and a new introduction reaches the relay
- **THEN** the relay holds it as waiting (up to five) and does not count it as hired
