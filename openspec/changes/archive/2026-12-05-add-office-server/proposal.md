# Proposal

## Why

The office already knows how to understand agent activity and work out what each agent is doing, but
nothing is listening yet. This change gives the office a home on your computer: a small background
program that receives activity notes, remembers them, and tells the 3D office about changes the moment
they happen. It is the piece the next changes plug into (the Claude Code reporter, then the 3D office
itself), and the thing that `office:update` restarts and checks.

## What Changes

- **The office runs quietly in the background** on your computer, starts when you log in, and can be
  installed, updated and rolled back with one command each.
- **It only listens to your own computer.** Nothing on your network or the internet can reach it.
- **Every sender must know the office's secret key**, kept in your private settings file, so another
  program on your computer cannot pretend to be one of your agents.
- **It accepts activity notes** using the rules already approved (allowed details only, nothing private),
  and politely refuses anything else.
- **It keeps a history** of every accepted note, in order, so the office can rebuild the picture at any
  time, for example after a restart.
- **It sends live updates** to any open office window, so an agent's status changes within a second.
- **It answers "are you OK?"** so the updater can tell whether a new version started correctly.

### Out of scope

- The Claude Code reporter that sends the notes (next change).
- The 3D office, the Needs Review panel and approvals (later changes).
- Life simulation, tokens and AI moments.
- Deleting or trimming old history (a later change will decide how long to keep it).

### Sign-off points

- You approve this proposal by merging it.
- New building blocks for the server, listed with versions in the design. Approving the proposal
  approves them.
- Installing the background service changes a login item on your computer. The install command shows
  exactly what it will add and asks before doing it.

## Capabilities

### New Capabilities

- `office-server`: the background program that receives, remembers and shares agent activity.

### Modified Capabilities

- None.

## Impact

- A new server part of the project, its background-service setup for macOS and Linux, and its tests.
- A private settings file in your office folder holds the secret key; it is never committed.
