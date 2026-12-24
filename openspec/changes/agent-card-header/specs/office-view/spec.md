## MODIFIED Requirements

### Requirement: Agent card
Clicking a character, a team-list row or a board row SHALL open a card with the agent's name, role, status,
doing-now words, project, how long, and its desk items. Escape or the close button SHALL close it. The card's header
SHALL show the portrait, the personal name, the role in smaller text, a status dot with a short status word and the
close button, and SHALL stay visible while the card scrolls. An extra teammate's header SHALL show its name with
"Extra · role" as the role line.

#### Scenario: Looking at one agent
- **WHEN** you click the Builder while it edits a file in "website"
- **THEN** a card shows "Builder", "Editing a file", "website" and how long it has been doing so

#### Scenario: Header stays while scrolling
- **WHEN** the card is longer than the window and you scroll its body to the bottom
- **THEN** the portrait, name, role, status and close button are still visible at the top

#### Scenario: An extra teammate
- **WHEN** you open the card of an extra
- **THEN** the header shows its name and "Extra · " followed by its role

#### Scenario: Opening another teammate
- **WHEN** the body is scrolled down and you open a different teammate's card
- **THEN** the body is back at the top and the header shows the new teammate

## ADDED Requirements

### Requirement: Cards always fit the window
A card SHALL NOT be taller than the window height minus the top bar and a small margin, and its body SHALL scroll
inside it. The scroller SHALL be slim and always visible, a soft fade SHALL show at the bottom edge while more
content is below, and a thin line SHALL show under the header once the body has scrolled.

#### Scenario: Short window
- **WHEN** the window is shorter than the card's content
- **THEN** the card fits below the top bar, its body has a visible scroller and a fade at the bottom

#### Scenario: Everything fits
- **WHEN** the content is shorter than the allowed height
- **THEN** the card is only as tall as its content and shows no fade

### Requirement: Phone cards are bottom sheets
On a phone the card SHALL be a bottom sheet at most 85% of the screen height, with a grabber and the same pinned
header, and its body SHALL scroll inside it. Swiping down or the close button SHALL close it.

#### Scenario: Phone sheet
- **WHEN** you open a teammate card on a phone
- **THEN** a sheet rises from the bottom, no taller than 85% of the screen, with the name and close button pinned

### Requirement: One frame for every card
The teammate card, the extra teammate card, the Details pop-up and the Hire card SHALL use the same frame: a pinned
header, a scrolling body and an optional pinned footer. The Hire button SHALL stay pinned at the bottom of the Hire
card.

#### Scenario: Long Details pop-up
- **WHEN** the Details pop-up has a long description
- **THEN** its header with the name and close button stays in view and the body scrolls

#### Scenario: Long Hire card
- **WHEN** the Hire card is taller than the window
- **THEN** the form scrolls and the Hire button stays visible at the bottom

### Requirement: Cards work with keyboard and screen readers
Escape SHALL close a card. Its body SHALL be reachable and scrollable with the keyboard. The close button SHALL have
a clear accessible name, and header text SHALL meet contrast requirements in the light and dark looks.

#### Scenario: Keyboard
- **WHEN** a card is open and you press Tab and the arrow keys, then Escape
- **THEN** focus reaches the body, the arrow keys scroll it, and Escape closes the card

### Requirement: The Project chip is easy to read
The Project chip SHALL be a solid soft-yellow chip with bold near-black text, meeting at least 7:1 contrast in the
light and dark looks. A long project name SHALL wrap inside the chip.

#### Scenario: Dark look
- **WHEN** the card shows a project in the dark look
- **THEN** the chip is soft yellow with bold dark text that meets 7:1 contrast

#### Scenario: Long project name
- **WHEN** the project name is longer than the card is wide
- **THEN** the name wraps onto a second line inside the chip
