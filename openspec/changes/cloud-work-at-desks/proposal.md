# Proposal: Cloud work at the team's desks

## Why

You expected to see the team get up and go to work when you asked a cloud thread for something. Instead the
office puts cloud work on a "patio" outside, with extra characters (Nova, Juno…) you don't recognise, and a
separate Cloud crew group in the Team list. You said (2026-12-06) that you don't really get the patio. Your
own computers already work the way you expect: a session shows as Sam at his desk, and a helper shows as its
own teammate. Cloud work should look the same.

## What Changes

- **Cloud threads drive the team, at their own desks.** A cloud thread's main session shows as **Sam
  (Generalist)**, exactly like a session on your computer. A helper it starts (Spec writer, Builder,
  Reviewer…) shows as that teammate at their own desk, as today. Nobody new appears.
- **Several at once.** When Sam has more than one busy session (two cloud threads, or a cloud thread and your
  laptop), the most urgent one decides his status, and his card lists each one with where it runs:
  "Claude's cloud · Default: Thinking · Ahsoka: Running a command".
- **Where it runs is secondary.** It stays on the card ("Runs on: Claude's cloud · Default", "Started from:
  A Claude project") and as the small cloud chip on the name tag. It no longer decides where someone sits.
- **The patio goes.** The patio desks, the Patio camera button, the Cloud crew group and the cloud names
  (Nova, Juno…) are removed.
- **Is the cloud connected?** One quiet line under Team says "Cloud work: on" when the office has a relay, or
  "Cloud work: not set up · see docs/cloud-crew.md". The page still learns only yes or no, never the relay's
  address or keys.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: cloud work shows as the roster team at their desks; the patio, Cloud crew group and cloud
  names are removed.

## Impact

- `packages/hooks`: the cloud reporter uses the same agent as your computers (`generalist`) instead of
  `cloud:<id>`.
- `packages/core`: an agent's places include cloud sessions, labelled by environment.
- `apps/web`: remove the patio, Patio button, Cloud crew group and cloud names; add the "Cloud work" line;
  card lists places.
- Prototype v6: same changes, as the UX designer.
- No new dependency. 0 tokens. Cloud sessions still need the relay set up (a write-key mismatch is being fixed
  separately).
