## ADDED Requirements

### Requirement: Muse is marked and honest about what we can't see
The Muse teammate SHALL carry a "Meta Muse" badge on its name tag with a text label for screen readers, and its
card SHALL say "Runs in: Meta Muse (Edge)" and "Model: not shared by Muse". Its model SHALL NOT be judged
against the team model rule. The Muse teammate SHALL never be shown as waiting for the owner's approval, and
when no Muse page is open it SHALL show as away rather than idle at its desk.

#### Scenario: Muse badge and card
- **WHEN** you look at the Muse teammate while Muse works in Edge
- **THEN** the name tag shows the Meta Muse badge, read aloud as "Runs in Meta Muse", and the card says
  "Runs in: Meta Muse (Edge)" and "Model: not shared by Muse", with no model-rule warning

#### Scenario: Phone use shows as away
- **WHEN** the owner is using Muse only on her phone
- **THEN** the Muse teammate shows as away, and its card says the office can only see Muse in Edge

#### Scenario: No Meta sign-in asked for
- **WHEN** you connect Muse to the office
- **THEN** nothing asks for your Meta account or a Meta key, and the office's settings hold none
