# Proposal: Name the cloud environment

## Why

A cloud session's card says "Runs on: Claude's cloud". For your own computers the card names the computer
("Home-PC", "Work-PC"), but every cloud session looks the same. If you have more than one cloud environment
(for example one with the relay set up and one locked down), you can't tell which one a session used, so you
can't tell which settings, network rules and secrets it had.

You also want to know where a request came from (2026-12-05). The phone or computer you typed on can't be
shown: neither the session's environment nor its record on Claude's side holds it. The closest honest answer is
the surface it was started from, which Claude Code gives as a short code (this project's threads say
`remote_projects`). For work that runs on one of your computers, the card already names that computer, even
when you started it from your phone.

## What Changes

- **You name each environment once.** In the environment's settings, next to `OFFICE_RELAY_URL`, you add
  `OFFICE_ENVIRONMENT=Default` (any short plain name, like a computer name).
- **The cloud card names it.** "Runs on" reads "Claude's cloud · Default". Without the setting it stays
  "Claude's cloud", as today. A name that isn't a short plain label (for example one with a line break or a
  link) is dropped, never shown.
- **Started from.** The card gets a "Started from" line from the session's start code. Codes we know get plain
  words ("A Claude project"). A code we haven't seen yet shows as it is ("remote_mobile"), so you can still
  tell surfaces apart, and we add words for it later. Only a short plain code is shown; anything else is
  dropped. The phone or computer you typed on is never shown, because the office never gets it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: cloud sessions report their environment's name and which surface they were started from, and the card shows them.

## Impact

- `packages/hooks`: the cloud reporter reads `OFFICE_ENVIRONMENT` and the start hint.
- `packages/core`: the event schema accepts two optional labels; the state keeps them.
- `apps/web`: the cloud card's "Runs on" and "Started from" lines.
- `docs/cloud-crew.md`: one more setting to add per environment.
- No new dependency. 0 tokens. Nothing changes for sessions on your own computers.
