## ADDED Requirements

### Requirement: Updates are applied by themselves only when you allowed it
A computer SHALL apply updates by itself only after you turned automatic updates on for it. With it off, the office SHALL still check and tell you what is waiting.

#### Scenario: Off by default
- **WHEN** you have not turned automatic updates on
- **THEN** the office only reports what is waiting and what the single next action is, and changes nothing

#### Scenario: You turn it on
- **WHEN** you turn automatic updates on in the office
- **THEN** the office first lists what it will do by itself and what it never will, with "Turn on" and "Not now", and only then remembers the choice on this computer. The switch is labelled "On this computer". Turning it off needs no question.

### Requirement: The office checks regularly and cheaply
The office SHALL check for waiting updates when it starts and then a few times a day, using no tokens, and SHALL stay within the limits of the services it asks.

#### Scenario: The computer was asleep
- **WHEN** the office wakes after being asleep or off
- **THEN** it checks soon after starting, not only at its next scheduled time

### Requirement: Safe changes are applied automatically
When automatic updates are on, the computer SHALL bring in the merged changes, install them, publish the cloud reporter when it changed, and put the relay online when it changed and Cloudflare is signed in, in that order, then report the result.

#### Scenario: Everything changed
- **WHEN** merged changes, a new reporter and relay changes are waiting
- **THEN** all of them are applied without you doing anything and the status ends as up to date

#### Scenario: A step cannot be done
- **WHEN** the relay cannot be updated because Cloudflare is signed out
- **THEN** the other steps still finish, and the one thing left is signing in to Cloudflare

### Requirement: Unfinished work is never touched
Automatic updates SHALL NOT run when the project folder has unsaved changes in the files involved, is not on the main version, or cannot be brought up to the latest without losing anything. It SHALL say why in one line.

#### Scenario: Unsaved changes
- **WHEN** you have unsaved changes in the project folder
- **THEN** nothing is applied, and the status names the one action that clears it

#### Scenario: Only a straightforward catch-up
- **WHEN** your copy is behind and could only be brought up to date by combining different histories
- **THEN** it is not applied and you are told

### Requirement: Restarts wait for a quiet moment
A restart SHALL happen only when no agent has been working in the last few minutes, or when you ask, and SHALL never interrupt an approval you have not answered.

#### Scenario: Agents are busy
- **WHEN** an update needs a restart and agents are working
- **THEN** the office says a restart is waiting, restarts once it is quiet, and does not restart twice for one update

#### Scenario: An approval is open
- **WHEN** an approval is waiting for you
- **THEN** the restart waits until it is answered

### Requirement: Production changes follow your rules
The office SHALL put the relay online only from the latest main version, without unsaved changes, with your Cloudflare sign-in, and SHALL never change Cloudflare plans or settings.

#### Scenario: Not from main
- **WHEN** the project folder is on another branch
- **THEN** the relay is not touched

### Requirement: A failed update fixes itself or stops
A failed update SHALL leave the office as it was, SHALL be retried at most a few times with longer waits, and SHALL then stop and name one action rather than keep trying.

#### Scenario: The same step keeps failing
- **WHEN** a step failed several times in a row
- **THEN** the office stops retrying it, shows it as the one thing left, and says what to look at

### Requirement: No secret is shown
Nothing the automatic update prints, stores or shows SHALL include a key, a token or the account details of any service.

#### Scenario: The update history
- **WHEN** you read the update history
- **THEN** no key, token or account detail appears in it
