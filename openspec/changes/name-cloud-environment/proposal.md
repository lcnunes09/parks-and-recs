# Proposal: Name the cloud environment

## Why

A cloud session's card says "Runs on: Claude's cloud". For your own computers the card names the computer
("Ahsoka", "Beskar"), but every cloud session looks the same. If you have more than one cloud environment
(for example one with the relay set up and one locked down), you can't tell which one a session used, so you
can't tell which settings, network rules and secrets it had.

You asked (2026-12-05) whether this would also show where you sent the request from. It can't show the
device: Claude's cloud doesn't tell the session which phone or computer you typed on. It does give a rough,
undocumented hint about how the session started (for example "from a Claude project"), which the card can show
when it is there.

## What Changes

- **You name each environment once.** In the environment's settings, next to `OFFICE_RELAY_URL`, you add
  `OFFICE_ENVIRONMENT=Default` (any short plain name, like a computer name).
- **The cloud card names it.** "Runs on" reads "Claude's cloud · Default". Without the setting it stays
  "Claude's cloud", as today. A name that isn't a short plain label (for example one with a line break or a
  link) is dropped, never shown.
- **Started from, when the session says.** The card gets a "Started from" line ("A Claude project") only when
  the session gives a hint we recognise. Anything else is left out, never guessed. The device you typed on is
  never shown, because the office never gets it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: cloud sessions report their environment's name and how they started, and the card shows them.

## Impact

- `packages/hooks`: the cloud reporter reads `OFFICE_ENVIRONMENT` and the start hint.
- `packages/core`: the event schema accepts two optional labels; the state keeps them.
- `apps/web`: the cloud card's "Runs on" and "Started from" lines.
- `docs/cloud-crew.md`: one more setting to add per environment.
- No new dependency. 0 tokens. Nothing changes for sessions on your own computers.
