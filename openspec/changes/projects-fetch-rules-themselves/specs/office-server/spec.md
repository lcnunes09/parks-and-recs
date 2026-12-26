# Spec Delta

## ADDED Requirements

### Requirement: The office signs the rules and the relay serves them
The owner's office SHALL sign the current rules, the guide version and the library address with the key it already
uses for the reporter, and publish them to the relay when the office starts, when `parks-update` runs and when the
guide version changes. Only the owner's computer SHALL be able to publish them, and the relay SHALL serve them only
to a sender with the access the reporter already uses.

#### Scenario: Published on update
- **WHEN** the owner updates her office to a release with new rules
- **THEN** the relay holds the new signed rules and the old ones are replaced

#### Scenario: Only the owner publishes
- **WHEN** anyone without the owner's computer key tries to publish rules
- **THEN** the relay refuses and the current rules are unchanged

#### Scenario: Strangers cannot read the library address
- **WHEN** a request arrives without the access the reporter uses
- **THEN** the relay answers nothing about the rules or the address

### Requirement: Rules text is only ever the owner's own list
The text signed and served SHALL come only from the office's single list of standing rules and the owner's library
address. It SHALL never include text from a note, a thread, a chat, an introduction or a pull request. The office SHALL
refuse to publish rules that are over the size limit, hold secret-looking text or hold control characters.

#### Scenario: A note tries to add a rule
- **WHEN** a thread's note contains rule-like text
- **THEN** it never reaches the signed rules

#### Scenario: Too big or unsafe
- **WHEN** the rules to publish exceed the size limit or look like they hold a secret
- **THEN** nothing is published and the office says why in fixed words

### Requirement: The relay counts rule reads without keeping who asked
The relay SHALL count rule reads in its existing self-count so a spike shows in its health state, and SHALL keep no
record of which project or computer asked beyond what the reporter's report already gives.

#### Scenario: Counted
- **WHEN** rules are read many times in a day
- **THEN** the relay's daily use rises by those reads and its health state can warn as it does for other reads
