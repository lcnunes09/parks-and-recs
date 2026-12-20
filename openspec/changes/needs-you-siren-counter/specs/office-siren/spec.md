# Spec Delta: office-siren

## ADDED Requirements

### Requirement: A queue counter shows how many asks wait
The office SHALL have a queue counter on the open floor beside the owner's "You · CEO" spot, showing as a large
number how many asks wait for her. The number SHALL equal the Needs you count after stale clean-up. It SHALL NOT
count model warnings, "Ready to merge", "Checks running", Release cards or notes that Needs you leaves out.

#### Scenario: Three asks wait
- **WHEN** three asks wait in Needs you
- **THEN** the counter shows 3

#### Scenario: Not asks
- **WHEN** two pull requests are ready to merge and a model warning shows
- **THEN** the counter shows 0

#### Scenario: Same as Needs you
- **WHEN** a stale approval is cleaned up
- **THEN** the counter and Needs you drop together

### Requirement: A wall screen lists the first three asks
A wall screen above the counter SHALL list up to three asks, each with the thread title and the kind of ask, in the
same order as Needs you. More than three SHALL end with "+N more". With none it SHALL read "Nothing is waiting".

#### Scenario: Five asks
- **WHEN** five asks wait
- **THEN** the screen shows the first three in Needs you order and "+2 more"

#### Scenario: Answered
- **WHEN** the owner answers the first ask
- **THEN** it leaves the screen and the others move up

#### Scenario: None
- **WHEN** nothing waits
- **THEN** the screen reads "Nothing is waiting"

### Requirement: A silent siren lamp shows when something waits
A siren lamp SHALL be off at 0 and, with one or more asks waiting, glow orange pulsing slowly once a second. It SHALL
make no sound. With reduced motion it SHALL shine steadily.

#### Scenario: The first ask
- **WHEN** an agent asks for the owner's OK and nothing else waits
- **THEN** the lamp comes on and pulses slowly, silently

#### Scenario: The last answer
- **WHEN** the last waiting ask is answered
- **THEN** the lamp goes off

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and asks wait
- **THEN** the lamp shines steadily without pulsing

### Requirement: The owner's avatar looks at the screen
When the siren comes on, her avatar SHALL turn toward the screen for about 20 seconds, then glance at it once a
minute while asks still wait, and SHALL look away when none wait. With reduced motion only her head turns.

#### Scenario: Siren comes on
- **WHEN** the first ask arrives
- **THEN** her avatar looks at the screen for about 20 seconds

#### Scenario: Still waiting
- **WHEN** an ask has waited for five minutes
- **THEN** she glances at the screen about once a minute

#### Scenario: Nothing waits
- **WHEN** the last ask is answered
- **THEN** she stops looking at the screen

### Requirement: A chime is a switch, off by default
The office SHALL play one soft chime when the count goes up only if the owner turned on a "Chime" switch, which is
off by default. "Quiet for 1 h" SHALL silence it for an hour. The switches SHALL be kept by the office and follow her
to every screen.

#### Scenario: Default
- **WHEN** a new ask arrives and she never turned the chime on
- **THEN** no sound plays

#### Scenario: Chime on, quiet
- **WHEN** the chime is on and she chose "Quiet for 1 h" ten minutes ago
- **THEN** a new ask plays no sound

#### Scenario: Every screen
- **WHEN** she turns the chime on from her laptop
- **THEN** her phone follows

### Requirement: A steady green lamp shows ready to merge
A small green lamp SHALL shine steadily while at least one pull request is ready to merge, by the same rule as the
top-bar pill. It SHALL NOT pulse, play a sound, turn her head, count in the counter or add a screen row. It SHALL
have its own switch on her card, on by default.

#### Scenario: One ready
- **WHEN** one pull request is ready to merge
- **THEN** the green lamp shines steadily and the siren and counter are unchanged

#### Scenario: None ready
- **WHEN** no pull request is ready or GitHub cannot be read
- **THEN** the green lamp is off

#### Scenario: Switched off
- **WHEN** she turns off the green lamp
- **THEN** it stays dark whatever is ready

### Requirement: The siren costs nothing and shares nothing
The counter, screen and lamps SHALL use no tokens, ask GitHub and agents for nothing new, and send nothing out of
the office.

#### Scenario: A day of asks
- **WHEN** asks come and go all day
- **THEN** no request leaves the office because of the counter and no tokens are used

### Requirement: The line of stand-ins is separate and droppable
In the second step, a stand-in for each waiting agent SHALL queue at the counter in Needs you order, the first four
with name tags, while the real agent keeps working at its desk. Removing this step SHALL leave every requirement
above unchanged.

#### Scenario: Three waiting
- **WHEN** three agents wait
- **THEN** three stand-ins queue in order and the agents keep working

#### Scenario: Answered
- **WHEN** the first agent is answered
- **THEN** its stand-in leaves and the line moves up
