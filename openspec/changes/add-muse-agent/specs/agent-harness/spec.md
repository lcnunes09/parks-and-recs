## ADDED Requirements

### Requirement: Muse is marked and honest about what we can't see
Every Muse teammate SHALL carry a "Meta Muse" badge on its name tag with a text label for screen readers, and
its card SHALL say "Runs in: Meta Muse (Edge)", "Model: not shared by Muse" and "The office only sees Muse
working in Edge". Its model SHALL NOT be judged against the team model rule. A Muse teammate SHALL never be
shown as waiting for the owner's approval.

#### Scenario: Muse badge and card
- **WHEN** you look at a Muse teammate while Muse works in Edge
- **THEN** the name tag shows the Meta Muse badge, read aloud as "Runs in Meta Muse", and the card says
  "Runs in: Meta Muse (Edge)" and "Model: not shared by Muse", with no model-rule warning

#### Scenario: Phone use is not claimed as idle work
- **WHEN** the owner is using Muse only on her phone and you open the Muse teammate's card
- **THEN** the card shows the teammate as free and says "The office only sees Muse working in Edge"

#### Scenario: No Meta sign-in asked for
- **WHEN** you connect Muse to the office
- **THEN** nothing asks for your Meta account or a Meta key, and the office's settings hold none
