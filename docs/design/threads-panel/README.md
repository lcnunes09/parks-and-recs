# Threads panel: design check

The approved drawing is the "Team Area Threads" artifact (sections 1 to 3). The pictures here are the real page,
taken by the browser tests with sample data.

- `desktop-office.png`: the Office page. The Threads panel replaces Needs you and Team in the left column.
- `desktop-left-column.png`: a busy chat under a long panel; the panel grows for what waits on you and Chat keeps
  its header and two lines.
- `phone-office.png`: the phone fold. Only the rows that wait on you stay open; the rest read "N more, folded".

## Same as the drawing

- Projects once, as folding headers, with the count waiting on you; a multi-select "All projects" filter.
- Rows with waiting-on-you first, then working, quiet, and waiting for a teammate.
- Only the steps a piece of work has, each labelled; a PR badge with its number plus one Thread link.
- Approve only on a step with no pull request where the office can record it. Allow and Not now where the thread
  can be answered from the office.
- Free teammates with portraits at the bottom, and a "Team details" link to the Board's Teammates view.

## Differences from the drawing

- The New teammates, Relay and Hire groups are not drawn yet; they belong to their own changes.
- Join requests and model questions sit at the top of the panel until they get their own groups.
- Threads with no role show a role chooser; the Needs you count (tab, lantern, N key) does not yet include them.
- The old Needs you tray and Team list are still in the code, unused; removing them is a follow-up.
