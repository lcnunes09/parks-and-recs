## ADDED Requirements

### Requirement: Any teammate working in Antigravity shows the Antigravity badge
The "Antigravity" badge (read aloud as "Runs in Antigravity") and the card's "Runs in: Antigravity" line
SHALL follow the active session rather than a fixed character. While running in Antigravity, the reported
model SHALL be shown without triggering the Claude team's model rule; returning to Claude Code removes the
badge and restores the rule. No Gemini or Antigravity keys SHALL be requested or stored.

#### Scenario: Leo working in Antigravity shows the Antigravity badge
- **WHEN** Leo's active session is an Antigravity session
- **THEN** Leo's name tag shows the Antigravity badge, read aloud as "Runs in Antigravity"
- **AND** Leo's card says "Runs in: Antigravity"

#### Scenario: Leo back in Claude Code loses the Antigravity badge
- **WHEN** Leo finishes the Antigravity session and next runs a Claude Code session
- **THEN** Leo's name tag no longer shows the Antigravity badge
- **AND** the Claude team's model rule applies to Leo's model again

#### Scenario: Antigravity model is never flagged by the Claude model rule
- **WHEN** a teammate running an Antigravity session reports a non-Claude model
- **THEN** the card shows that model as a plain fact with no warning about the team model rule

#### Scenario: An extra teammate working in Antigravity shows the Antigravity badge and its role
- **WHEN** a second concurrent Antigravity Builder session spawns an extra teammate
- **THEN** that extra teammate shows both its Builder role and the Antigravity badge, with no model-rule warning

#### Scenario: No Gemini or Antigravity key is asked for
- **WHEN** the owner connects Antigravity to the office
- **THEN** nothing asks for a Gemini or Antigravity key, and the office's settings hold none
