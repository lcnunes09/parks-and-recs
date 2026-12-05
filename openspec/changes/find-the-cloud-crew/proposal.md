# Proposal: Find the Cloud crew

## Why

You couldn't find the patio. Cloud sessions sit at desks on a patio outside, in front of the office to the
right of the front door. Nothing on the page points there. While no cloud session is running, the patio is just
empty desks, and the Team list doesn't mention the Cloud crew at all. So there's no way to tell whether the
relay is set up, or where to look once it is.

## What Changes

- **A Cloud crew group in Team.** Below the team in the left column, a small **Cloud crew** heading lists each
  active cloud session with its name, state and the "In the cloud" chip. With none running, it says one of:
  - "No cloud sessions right now" when the relay is set up;
  - "Not set up. See docs/cloud-crew.md" when it isn't.
- **Show me the patio.** Clicking the Cloud crew heading, or any cloud session in it, moves the camera to the
  patio and opens that session's card. A **Patio** camera button (bottom right, under the others) does the
  same.
- **The office says whether the relay is on.** The page's first picture of the office includes
  `cloudCrew: { on: true | false }`, so the group knows which line to show. No keys or addresses reach the page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: the Team list shows the Cloud crew and whether the relay is set up, and the camera can go to the
  patio.

## Impact

- Page: Team list, camera buttons, scene camera target.
- Server: one more flag in the live snapshot (`cloudCrew.on`).
- No new dependency. UX check against prototype v6, which gets the group added first.
