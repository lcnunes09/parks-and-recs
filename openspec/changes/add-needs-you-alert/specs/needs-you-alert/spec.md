# Spec Delta: needs-you-alert

## Purpose

How the office calls you over when an agent waits for your OK, beyond the Needs you tray, in a calm way you can
turn off part by part.

## ADDED Requirements

### Requirement: A lantern over a waiting desk
While an agent waits for your OK, the office SHALL show a warm lantern over its desk, with a soft beam onto the
desk and a raised-hand sign, tall enough to be seen from every camera angle. The lantern SHALL glow slowly brighter
and dimmer, never blink, and SHALL glow steadily when reduced motion is on. It SHALL go out as soon as the agent
stops waiting. Only agents waiting for your OK SHALL get a lantern.

#### Scenario: An agent starts waiting
- **WHEN** the Reviewer asks for your approval
- **THEN** a lantern with a raised-hand sign hangs over the Reviewer's desk

#### Scenario: The wait ends
- **WHEN** you answer the Reviewer and it goes back to work
- **THEN** the lantern over its desk goes out

#### Scenario: Working agents have no lantern
- **WHEN** the Builder is using a tool and nobody waits for you
- **THEN** no desk has a lantern

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and an agent waits for you
- **THEN** its lantern shines steadily, without growing brighter and dimmer

### Requirement: Pixel comes to tell you
While at least one agent waits for your OK, Pixel the dog SHALL go to the desk of the agent that has waited the
longest and sit beside it, without blocking the desk or the door, and SHALL stay there while that agent waits. When
that agent stops waiting, Pixel SHALL go to the next longest waiting agent, or back to his naps when nobody waits.
Mochi the cat SHALL carry on as before.

#### Scenario: Pixel runs over
- **WHEN** the Reviewer asks for your approval and nobody else waits
- **THEN** Pixel goes to the Reviewer's desk and sits beside it, and Mochi keeps doing what she was doing

#### Scenario: The longest wait first
- **WHEN** the Builder has waited 5 minutes and the Reviewer 1 minute
- **THEN** Pixel sits beside the Builder's desk

#### Scenario: Back to his naps
- **WHEN** the only waiting agent is answered
- **THEN** Pixel leaves the desk and goes back to napping in one of his spots

### Requirement: Pixel's errand comes first and is the same everywhere
Waiting agents SHALL take Pixel away from following you. Every screen showing the office SHALL show Pixel in the
same place. With reduced motion on, Pixel SHALL appear asleep beside the desk without running there.

#### Scenario: Waiting beats following
- **WHEN** Pixel is following you and an agent starts waiting for you
- **THEN** Pixel leaves you and goes to that agent's desk

#### Scenario: Same on every screen
- **WHEN** the office is open on your laptop and your phone and an agent waits
- **THEN** both show Pixel beside the same desk

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and an agent waits for you
- **THEN** Pixel is shown asleep beside its desk, without running across the room

### Requirement: One key jumps to the next waiting agent
Pressing N in the office SHALL open the card of the next agent listed in Needs you, as "Show me" does, starting with
the longest wait; pressing it again SHALL move to the next one, and after the last it SHALL start again from the
first. The key SHALL do nothing when nobody waits, while you type in a text box, or when pressed together with Ctrl,
Alt or the Command key. While anyone waits, Needs you SHALL say that N jumps to the next one.

#### Scenario: Jump through the waiting agents
- **WHEN** the Builder and then the Reviewer wait for you and you press N three times
- **THEN** the Builder's card opens, then the Reviewer's, then the Builder's again

#### Scenario: Typing is safe
- **WHEN** you type the letter n in a text box in the office
- **THEN** no card opens and the letter is typed

#### Scenario: Nothing waiting
- **WHEN** nobody waits for you and you press N
- **THEN** nothing happens

### Requirement: The waiting count in the browser tab
While anything waits in Needs you, the tab title SHALL start with that number in brackets, such as
"(2) Parks & Recs office", and the office icon SHALL carry a small round badge with the same number, showing "9+"
above nine. The number SHALL equal the count on Needs you. With nothing waiting, the title and icon SHALL go back to
normal. The tab SHALL never show an agent's name, a project or what is asked.

#### Scenario: Two agents wait
- **WHEN** two agents wait for your OK
- **THEN** the tab reads "(2) Parks & Recs office" and the icon has a badge with 2

#### Scenario: All answered
- **WHEN** the last waiting agent is answered
- **THEN** the tab reads "Parks & Recs office" and the icon has no badge

#### Scenario: Many waiting
- **WHEN** twelve things wait for you
- **THEN** the icon's badge reads "9+" and the title starts with "(12)"

### Requirement: Turn each part off
Your card SHALL list the four parts under "Needs you alerts", each with its own switch: Lantern over the desk, Pixel
comes to tell you, N jumps to the next, Count in the tab. All SHALL be on until you turn them off. Turning one off
SHALL stop only that part, at once, on every screen showing your office, and the office SHALL remember it after a
restart. The Needs you tray, the raised hand, the orange ring and the desk light SHALL stay whatever you switch off.

#### Scenario: Turn the tab count off
- **WHEN** two agents wait and you switch off "Count in the tab"
- **THEN** the tab reads "Parks & Recs office" without a badge, and the lantern and Pixel carry on

#### Scenario: Every screen follows
- **WHEN** you switch off "Pixel comes to tell you" on your laptop while the office is also open on your phone
- **THEN** Pixel stops coming to waiting desks on both

#### Scenario: Remembered
- **WHEN** you switched the lantern off and the office restarts
- **THEN** the lantern is still off

### Requirement: The alert stays private and free
The alert SHALL use no tokens, SHALL ask the agents' harness for nothing new, and SHALL send nothing outside your
office. It SHALL react only to agents the office already knows are waiting for your OK.

#### Scenario: Nothing new leaves the office
- **WHEN** an agent waits for you for an hour with every alert on
- **THEN** no request leaves the office because of the alert and no tokens are used
