## ADDED Requirements

### Requirement: Updates come from the project you run
The office SHALL look for updates in the releases of the GitHub project its own copy came from. A setting in
your own settings file SHALL override this. The office SHALL never need a change in its code to follow a
different project.

#### Scenario: A fork
- **WHEN** someone runs a copy cloned from their own fork
- **THEN** the office checks that fork's releases, not the original project's

#### Scenario: A plain clone of the original
- **WHEN** someone runs a copy cloned from the original project
- **THEN** the office checks the original project's releases

#### Scenario: A named project
- **WHEN** the settings name a project to update from
- **THEN** the office uses it, whatever the copy's own origin is

#### Scenario: A copy with no origin
- **WHEN** the office cannot tell where its copy came from (for example, it was downloaded as a zip)
- **THEN** it follows the original project and says so

### Requirement: A copy without releases is told plainly
When the project the office follows has no releases, the office SHALL say so in one plain line and SHALL offer
to follow the original project's releases instead. It SHALL NOT switch without your answer, and SHALL NOT report
an error.

#### Scenario: A new fork with no releases
- **WHEN** a fork has not published a release yet
- **THEN** the update status says "Your copy has no releases yet" and offers to follow the original's releases

#### Scenario: You decline
- **WHEN** you decline the offer
- **THEN** the office keeps checking your own project and asks again only if you ask

### Requirement: Nothing in the setup text belongs to one person
Guides and prompts SHALL use neutral names and examples, and SHALL NOT name a workspace, computer or account
that only the first owner has.

#### Scenario: Fun-budget key prompt
- **WHEN** setup asks for the fun-budget key
- **THEN** it says to use a key from any workspace in your Claude Console that has a monthly spend limit
