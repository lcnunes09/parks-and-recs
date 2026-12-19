# Spec Delta

## ADDED Requirements

### Requirement: The owner names her cloud environments once
The owner SHALL be able to give the office a short list of the cloud environments she uses, by name. The office
SHALL show each one as connected (with when it last reported), not heard from yet, or silent.

#### Scenario: A named environment reports
- **WHEN** an environment on her list has a thread that reports
- **THEN** it shows as connected, with the time it last reported

#### Scenario: A named environment that never reported
- **WHEN** an environment on her list has never reported
- **THEN** it shows as "not heard from yet", with the setup line to paste into it

### Requirement: A named environment that goes silent is called out
When a named environment has reported before and then sends nothing for 3 days, the office SHALL show it as silent
on the Connections card, with the exact fix. The limit SHALL be changeable. A silent environment SHALL NOT be
counted as something that needs the owner's answer.

#### Scenario: Silent for three days
- **WHEN** an environment that reported last week has sent nothing for 3 days
- **THEN** the Connections card shows it as silent and gives the setup line to check, and the Needs you count is unchanged

### Requirement: One line serves every environment
The same signed setup line SHALL work in every cloud environment, so the owner pastes one thing, once per
environment. A cloud thread in an environment with the line SHALL show in the office whatever project it works in.

#### Scenario: A second environment
- **WHEN** the owner pastes the line into a second environment and starts a thread there on another project
- **THEN** that thread shows in the office on its teammate, with that environment's name on its card

### Requirement: What cannot be known is said plainly
The office SHALL say that it cannot see an environment that was never named and never reported, and SHALL point to
the place where she names it.

#### Scenario: An unnamed environment
- **WHEN** the Connections card is open
- **THEN** it ends with one line: environments that were never named or heard from cannot be listed, with a link to add one
