## ADDED Requirements

### Requirement: The office commands show its address
`office:update`, `office:restart` and `office:rollback` SHALL end with the office's plain address on this
computer, using its own port, and how to get the private link in a new browser. They SHALL NOT print the key.

#### Scenario: After an update
- **WHEN** you run parks-update and the office is up to date
- **THEN** the last line says "Your office: http://localhost:4317/. New browser? Run parks-open."

#### Scenario: Another port
- **WHEN** office.env sets OFFICE_PORT=4400 and you restart the office
- **THEN** the address printed is http://localhost:4400/

#### Scenario: No key in the output
- **WHEN** any of these commands finishes
- **THEN** its output does not contain the office's key
