# Proposal: Cloud crew

## Why

Much of your work now happens in the Claude app: this project's chat and threads, on your laptop or your
phone. Those sessions run in Anthropic's cloud, not on your computer, so your office never hears about them.
You asked to see that work in Parks & Recs, live, and chose a live relay from the start.

## What Changes

- **A small relay that you own.** A tiny online mailbox for activity notes, in your own account. Cloud
  sessions drop notes into it; your office picks them up every few seconds. Your computer never opens a door
  to the internet: the office only reaches out, the same way it would load a web page.
- **Cloud sessions report like local ones.** A cloud session working in a repository you have connected sends
  the same short, allow-listed notes as your computer does: who, which project, what kind of step, which
  tool, which model. Never your prompts, replies, code or file names.
- **The Cloud crew.** A new corner of the office, by the window, with a desk for each cloud session that is
  active. Each Cloud crew member is named after its session (or its project, if the session has no name), and
  its card says "In the cloud". Roster agents working in the cloud (for example the Builder in a cloud thread)
  show at their own desk with an "In the cloud" chip.
- **Everything else works the same.** Thinking, tool steps, Replied and For you, Needs you, the Board and the
  Control tower all include cloud work.
- **Off until you set it up.** Without a relay, the office works exactly as today. A short guide walks you
  through creating the relay, adding two keys and connecting a repository.

## How it touches the harness

Cloud sessions get the same reporter hooks as your computer, committed to each repository you want reported.
The hooks still only observe: they never block or change what a cloud session does, and if the relay is down,
the session carries on and the notes are simply lost.

## Security, in plain words

- **Two keys.** A *write key* lets cloud sessions add notes; a *read key* lets your office collect them. Neither
  can do the other's job, and both can be changed at any time.
- **The write key never appears in a session.** It is stored as a *network secret* on the cloud environment, so
  Claude Code's network layer adds it to requests to your relay. Code in a session cannot read it.
- **The relay checks every note** with the same rules as your office and throws away anything else. It keeps
  notes for at most 24 hours, and at most a few thousand.
- **Your office checks them again** before using them, as if they came from your own computer.
- **Nothing private is stored online**: only the same short facts the office already shows.

## Out of scope

- Seeing claude.ai chats that are not Claude Code sessions (they have no hooks).
- Approving or answering cloud sessions from the office.
- Pull requests and CI on desks (a later "Cloud crew: pull requests" step that reads GitHub).

## Sign-off points

- This proposal.
- **Where the relay runs.** The design recommends Cloudflare Workers on the free plan. You create the account;
  I never do. A different host is a small change to the design.
- **One new development tool**, Cloudflare's `wrangler`, to deploy the relay; named and pinned in its pull
  request for your OK.
- **Network settings on your cloud environment**: allowing the relay's address and adding the write key, which
  you do in the project's settings.

## Capabilities

### New Capabilities

- `cloud-crew`: the relay, cloud sessions reporting through it, the office collecting from it, and the Cloud
  crew in the room.

### Modified Capabilities

None. Notes keep the same rules; a cloud note is a note.

## Impact

- New `apps/relay` (a small worker), the hooks reporter (a relay target as well as the local office), the
  office server (a relay collector), and the office page (the Cloud crew corner).
- Setup: a relay account, two keys, a cloud environment with the relay allowed, and the reporter hooks in each
  repository you want reported.
