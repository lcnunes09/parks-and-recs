# Spec Delta

## ADDED Requirements

### Requirement: Local fun is a switch, off by default
The office SHALL have one "Local fun" switch for the whole office on the computer that runs it. It SHALL be off
until the owner turns it on, SHALL be remembered on that computer, and SHALL apply to every agent at once.

#### Scenario: A new office
- **WHEN** the office starts for the first time or after an update
- **THEN** Local fun is off and the office behaves exactly as before

#### Scenario: Turning it on
- **WHEN** the owner turns Local fun on
- **THEN** the office says in plain words what it will do and what it never will, and remembers the choice on this computer

#### Scenario: Turning it off
- **WHEN** the owner turns Local fun off
- **THEN** no further line is written locally from that moment, and lines already shown stay

#### Scenario: Another computer
- **WHEN** the owner runs the office on a second computer
- **THEN** that computer has its own Local fun switch, which starts off

### Requirement: The owner chooses how local works with the paid model
The office SHALL offer two modes, "Back up the paid model" and "Replace the paid model", and SHALL start in "Back up"
when Local fun is first turned on.

#### Scenario: Back up, paid has room
- **WHEN** Local fun is on in "Back up" mode and the paid allowance has room
- **THEN** the paid model writes the line, as today

#### Scenario: Back up, paid is used up
- **WHEN** Local fun is on in "Back up" mode and the paid allowance is used up, the paid key is missing, or a paid call fails
- **THEN** the local model writes the line instead

#### Scenario: Replace
- **WHEN** Local fun is on in "Replace" mode and the local model is ready
- **THEN** the local model writes the line and the paid model is not called

#### Scenario: Replace, local not available
- **WHEN** Local fun is on in "Replace" mode, the local model is not available and the paid allowance has room
- **THEN** the paid model writes the line

#### Scenario: Nothing available
- **WHEN** neither the local model nor the paid model can write
- **THEN** the office uses its written lines, as it does today

### Requirement: A local line costs no money and stays calm
Local lines SHALL draw nothing from the paid allowances. The office SHALL still limit how often and how many lines
are written locally, so the computer stays quiet and the chat does not flood.

#### Scenario: Paid allowance untouched
- **WHEN** a line is written locally
- **THEN** no agent's paid allowance, the shared growth pool or the Agent of the Week bonus goes down

#### Scenario: Not busier than before
- **WHEN** Local fun is on and many agents are free
- **THEN** the office writes no more often than it does with the paid model today, and never more than one line request at a time

### Requirement: Local fun always shows its state
The office SHALL show a "Local fun" chip with one of four states: off, ready, writing, or not available. It SHALL show
how many lines were written locally today and SHALL mark each locally written line.

#### Scenario: Off
- **WHEN** the switch is off
- **THEN** the chip says Off and no local activity is shown anywhere

#### Scenario: Ready and writing
- **WHEN** the switch is on and the local model answers a quick check
- **THEN** the chip says Ready, and Writing while a line is being written

#### Scenario: Not available
- **WHEN** the switch is on but the local service is not running, not ready or too slow
- **THEN** the chip says Not available with one short reason and the one thing to do, and the office carries on with its fallback

#### Scenario: Local mark
- **WHEN** a line is written by the local model
- **THEN** the chat shows it with a small "local" mark, not the "fun tokens" mark

### Requirement: An easy way off
Turning Local fun off SHALL need one action in the office, and the setup guide SHALL give one command that stops the service.

#### Scenario: One click
- **WHEN** the owner clicks the switch while it is on
- **THEN** it turns off at once, with no confirmation question

#### Scenario: Service stopped by the owner
- **WHEN** the owner stops the service outside the office
- **THEN** the chip says Not available, the office falls back quietly, and nothing shows an error

### Requirement: The local model is closed off
The office SHALL only talk to a local model service on this computer, SHALL never send the model anything it does not
send the paid model today, and SHALL treat everything the model writes as untrusted text that is only shown.

#### Scenario: No internet, no folders
- **WHEN** the local service is set up for the office
- **THEN** it has no way out to the internet and no access to any of the owner's folders, and this is a firm rule that no setting loosens

#### Scenario: Only this computer
- **WHEN** the office is set to use a service that is not on this computer
- **THEN** the office refuses it, the chip says Not available, and nothing is sent

#### Scenario: Nothing private is sent
- **WHEN** a local line is requested
- **THEN** the request holds only names, jobs, personalities, place, mood, time of day and day counts, and never prompts, replies, code, file names, projects or secrets

#### Scenario: Unsafe text is dropped
- **WHEN** the model writes a line with a link, a command, a path or something shaped like a secret, or one that is too long
- **THEN** the line is dropped and the fallback is used for that line

#### Scenario: Never carried out
- **WHEN** the model writes text that looks like an instruction
- **THEN** the office only displays it (if it passes the checks) and runs nothing

### Requirement: The owner's other model services are left alone
The office SHALL use its own dedicated local model service and SHALL NOT use, change, start or stop any other model
service on the computer. The office SHALL NOT install, start or download anything by itself.

#### Scenario: Another service exists
- **WHEN** the owner already runs a model service for another project
- **THEN** the office never connects to it unless the owner points the office at it on purpose, and never changes it

#### Scenario: Setup is the owner's step
- **WHEN** the owner wants Local fun
- **THEN** the guide gives copy-and-paste steps for the owner to run, and the office only checks whether the service answers

### Requirement: Setup is guided and checkable
The office SHALL give a short guide to set up, test and stop the local service, and a check that tells the owner,
in plain words, whether the service is reachable and the chosen model is installed.

#### Scenario: Service not found
- **WHEN** the owner runs the check and nothing answers
- **THEN** the office says the service is not running and which step of the guide comes next

#### Scenario: Model missing
- **WHEN** the service answers but the chosen model is not installed
- **THEN** the office says which model is missing and the one command that downloads it

### Requirement: The fallback is invisible to the page
When Local fun is off or the local model is not available, the office SHALL look and behave as it did before this
change, with no error shown to the owner other than the chip.

#### Scenario: Docker is off
- **WHEN** the computer is restarted and the local service has not started
- **THEN** the office runs normally on its paid or written lines, and the chip says Not available

#### Scenario: Slow answer
- **WHEN** the local model takes too long
- **THEN** that call is given up, the fallback is used for that line, and the chip returns to Ready on the next good check
