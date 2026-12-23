# Proposal: The teammate card keeps its name in view

## Why

A teammate card can be taller than the window. The rows at the top, with the portrait, the personal name and the
role, then sit out of reach, and what is left on screen ("Doing now", "Project", "Feature") does not say whose card
it is. A first fix lets the card scroll; this change finishes the job. The header stays in view, the card always
fits the window, and the same frame serves every card and pop-up. The Project chip is also hard to read in the dark
look, so it gets stronger contrast.

The change costs **0 tokens** and changes no data. It is drawn in section 32 of the "Team Area Threads" prototype
(https://claude.ai/artifact/7wg19yrgQUyMkSoVwHoTHg), on desktop and phone, in the light and dark looks, and the owner
approved all eight choices as recommended.

## What Changes

- **A pinned header.** Portrait, personal name, role in smaller text, a status dot with a short word (for example
  "Has an answer") and the close button stay visible while the card scrolls.
- **The card always fits the window.** Its height is at most the window height minus the top bar and a small margin.
  Its body scrolls inside it with a slim, always-visible scroller and a soft fade at the bottom edge while more is
  below. A thin line shows under the header once the body has scrolled.
- **Opening another teammate** returns the body to the top and shows that teammate's header.
- **Extras** show their name with "Extra · role" as the role line.
- **Phone:** the card is a bottom sheet, at most 85% of the screen height, with a grabber and the same pinned header.
- **One shared frame** (pinned header, scrolling body, optional pinned footer) for the teammate card, the extra
  teammate card, the Details pop-up and the Hire card. The Hire button stays pinned at the bottom.
- **Keyboard and screen readers:** Escape closes the card, the body is reachable and scrollable with the keyboard,
  the close button has a clear name, and header text meets contrast in both looks.
- **Project chip:** a solid soft-yellow chip with bold near-black text, at least 7:1 contrast in both looks; long
  names wrap inside the chip.

## Out of scope

- What the card says (rows, meters, tokens) and the Details view's contents.
- The Release card, the Needs you list and the Archive, unless the build's check finds them cut off.

## Sign-off points for the owner

1. The drawing in section 32 (header, fade, phone sheet, chip).
2. One shared frame for every card instead of fixing the teammate card alone (recommended, approved).

## Capabilities

### Modified Capabilities

- `office-view`: the agent card requirement, plus the shared frame and the Project chip.

## Impact

- **Builds on** the merged fix that already limits the card height and lets it scroll (PR 478): that is the base
  rule; this change adds the pinned header, fade, phone sheet, shared frame and chip.
- **Screens:** agent card, extra card, Details pop-up, Hire card, Project chip. The CI design check compares
  against section 32.
- **Privacy and security:** nothing new. No data is read, sent or stored.
