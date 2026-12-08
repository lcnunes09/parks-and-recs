## ADDED Requirements

### Requirement: One command brings everything up to date
`parks-update` SHALL, after updating the office, bring the relay, the cloud reporter and the running office up to
date, in that order, without any extra command from you.

#### Scenario: Everything changed
- **WHEN** a new release, new relay files and a new cloud reporter are all waiting and you run parks-update
- **THEN** the office is updated, the relay is put online, the reporter is published, and the office runs the new
  version, with one plain line saying what happened at each step

#### Scenario: Nothing changed
- **WHEN** you run parks-update and nothing is new
- **THEN** each step says it is already up to date, nothing is deployed or published, and the office is restarted
  once so a changed setting takes effect

#### Scenario: No shell changes needed
- **WHEN** you already have `parks-update` from an earlier setup
- **THEN** the same command does all of this after the project is pulled, with no re-run of the setup command

### Requirement: The relay is put online only when it changed
The relay SHALL be put online only when its files changed since the last time this computer did it, and only when
this computer is signed in to Cloudflare.

#### Scenario: Relay files changed
- **WHEN** the relay's files differ from the last version this computer put online
- **THEN** the update puts the relay online and says so

#### Scenario: Relay files did not change
- **WHEN** the relay's files are the same as last time
- **THEN** the update says the relay is already up to date and does not contact Cloudflare to deploy

#### Scenario: Cloudflare is not signed in
- **WHEN** the relay changed but Cloudflare is not signed in on this computer
- **THEN** the update says in one line that the relay was not updated and how to sign in, the rest of the update
  carries on, and the next parks-update tries again

#### Scenario: The relay could not be put online
- **WHEN** putting the relay online fails
- **THEN** the update says in one line that it failed and how to see why, the rest carries on, and the next
  parks-update tries again

### Requirement: The cloud reporter is published only when it changed
The cloud reporter SHALL be published to the relay only when it differs from the one last published by this
computer, and the update SHALL tell you when the cloud setup line changed.

#### Scenario: Reporter changed
- **WHEN** the reporter differs from the last one published
- **THEN** it is published, and the update says clearly that your cloud setup line changed, prints the new line,
  and says to paste it into your cloud environment's setup script and start a new thread

#### Scenario: Reporter did not change
- **WHEN** the reporter is the same as the last one published
- **THEN** nothing is published and the update says there is nothing to paste

#### Scenario: First time on a computer
- **WHEN** this computer has never published the reporter
- **THEN** it is published, and the update prints the line and says that if your cloud setup already shows that
  same line, you have nothing to do

#### Scenario: No relay set up
- **WHEN** this computer's office settings have no relay address or computer key
- **THEN** the relay and reporter steps are skipped without noise, and the office update is unaffected

### Requirement: The extra steps never get in the way of the update
A problem in the relay or reporter steps SHALL NOT undo, fail or hide the office update, and SHALL NOT stop the
office from being restarted.

#### Scenario: The project folder is not on its main version
- **WHEN** the project folder is on another branch, or has unsaved changes in the relay or reporter files
- **THEN** the relay and reporter steps are skipped with one line saying why, so old code is never put online,
  and the office update and restart still happen

#### Scenario: The update itself fails
- **WHEN** the office update fails or rolls back
- **THEN** the relay and reporter steps still run, and the office is not restarted a second time

### Requirement: No secret is ever shown
The update SHALL NOT print, log or store any key, and SHALL NOT print the output of Cloudflare's own commands, which can
include account details.

#### Scenario: Keys stay hidden
- **WHEN** the update runs all its steps
- **THEN** its output contains no key and no Cloudflare account details

### Requirement: The same steps can be run on their own
You SHALL be able to run just the relay and reporter steps without updating the office, for example after
signing in to Cloudflare.

#### Scenario: Run after signing in
- **WHEN** you sign in to Cloudflare and run the relay and reporter steps alone
- **THEN** the relay is put online and the reporter published as in a full update, and the office is not updated
  or restarted
