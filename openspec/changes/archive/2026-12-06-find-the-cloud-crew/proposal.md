# Proposal: Find the Cloud crew

## Why

You couldn't find the patio. Cloud sessions sit at desks on a patio outside, in front of the office to the
right of the front door. Nothing on the page points there. While no cloud session is running, the patio is just
empty desks, and the Team list doesn't mention the Cloud crew at all. So there's no way to tell whether the
relay is set up, or where to look once it is.

Once you saw the patio (2026-12-05), two more things showed up. Every cloud session is called
"parks-and-recs", so you can't tell them apart. And they're mixed into the Team list between Sam and Otto.
Restarting after an office.env change was also confusing: `parks-update` doesn't restart the office when
there's no new release, so the new settings weren't read until you ran `systemctl` yourself.

## What Changes

- **A name for each cloud session.** Each one gets a personal name from its own list, so it never clashes
  with the team: "Nova | parks-and-recs", "Juno | parks-and-recs". The list goes Nova, Juno, Milo, Ada,
  Remy, Theo, Lux, Kai. The name comes from the session's id, so the same session keeps the same name, and
  two sessions at once always get different names. The project shows where a teammate's job title shows. The
  session's own title (when Claude Code has one) shows on its card.

- **A Cloud crew group in Team, not mixed in.** Below the team in the left column (and never between team members), a small **Cloud crew** heading lists each
  active cloud session with its name, state and the "In the cloud" chip. With none running, it says one of:
  - "No cloud sessions right now" when the relay is set up;
  - "Not set up. See docs/cloud-crew.md" when it isn't.
- **Show me the patio.** Clicking the Cloud crew heading, or any cloud session in it, moves the camera to the
  patio and opens that session's card. A **Patio** camera button (bottom right, under the others) does the
  same.
- **The office says whether the relay is on.** The page's first picture of the office includes
  `cloudCrew: { on: true | false }`, so the group knows which line to show. No keys or addresses reach the page.

- **A fuller card for cloud sessions.** Their cards say "Unknown" for model, permission mode and what they
  start with, and the need bars are missing. Changes:
  - **Model and permission mode** show what the session itself reported. If it reported nothing, the card says
    "Not reported" instead of "Unknown", so it's clear where the gap is.
  - **Starts with** says "The project's CLAUDE.md", which is true for every cloud session in a repository.
  - **Runs on** says "Claude's cloud". A cloud session doesn't tell its hooks which environment it runs in,
    so the office can't name one. For your own computers the card keeps showing the computer's name
    ("Home-PC", "Work-PC").
  - **Need bars** come back. Cloud sessions get energy, coffee and the rest like the team, rising and
    falling with their work. They stay at their patio desks (they can't walk into the office), so the bars only
    shape their feeling.
- **`npm run office:restart`.** It restarts the office in the background, waits for its health check and
  says so. Use it after changing office.env. Running `office:update` when there's no new release now also
  says "Changed office.env? Run npm run office:restart.", and the guides use `office:restart` wherever they
  said "restart the office".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: the Team list shows the Cloud crew and whether the relay is set up, and the camera can go to the
  patio.

## Impact

- Page: Team list, camera buttons, scene camera target.
- Server: one more flag in the live snapshot (`cloudCrew.on`).
- Updater: an `office:restart` command and one more line when already up to date. Docs: install and cloud-crew guides.
- No new dependency. UX check against prototype v6, which gets the group added first.
