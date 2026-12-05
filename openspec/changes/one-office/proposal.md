# Proposal: One office on all your computers

## Why

You now run Claude Code on two computers. Each one runs its own office, and each office only hears from its own
computer, so the two show different things. You expect one office: the same agents, sessions and Needs you
wherever you look.

## What Changes

- **Every computer shares through your relay.** Each office keeps running on its own computer, only reachable
  from that computer, exactly as today. It also sends its own activity notes to the relay you already have for
  the Cloud crew, and reads the other computers' notes from it.
- **The same office everywhere.** Status, Needs you, For you, the Board, Projects and the Control tower show work
  from all your computers, within about 5 seconds. Where people walk and sit in the room stays a little
  different on each screen, as it already is between two browsers.
- **You can tell where work runs.** Each computer gets a short name you choose (for example "Desk PC" or
  "Laptop"). An agent's card says "Runs on Laptop", and the Control tower shows it.
- **One agent, two computers.** If the same agent works on both computers at once, it shows the more urgent
  state (Needs you before working), and its card lists both sessions.
- **Off until you turn it on.** Without the relay settings, each office works on its own, as today.

## Security and privacy, in plain words

- **No new doors.** No office opens a port or listens to your network. Each office only reaches out to the
  relay, as it would load a web page.
- **Same notes, same rules.** Only the allow-listed activity facts travel: which agent, which project folder
  name, what kind of step, which tool, which model, when. Never prompts, replies, code, file paths or command
  text. The "what it's thinking about" topic stays on the computer it came from.
- **What changes.** Today only cloud sessions' facts go through Cloudflare. With this change, your computers'
  facts do too: project folder names, session names, tool names and timing, kept for at most 24 hours.
- **A key per job.** Your computers get their own *computer key*, separate from the cloud key, so a leak of one
  can be fixed without touching the other. The relay marks notes sent with the cloud key as cloud work, and
  notes sent with a computer key as coming from that computer, so a cloud session can't pretend to be your
  laptop. Each key can be changed at any time.

## Other options considered

- **One computer hosts, the others connect** (over your home network or Tailscale). Keeps the facts off
  Cloudflare, but the office would have to open a port (today it never does), the host must stay on for the
  others to see anything, and Tailscale would be a new tool to install on every computer.
- **Keep separate offices.** Nothing to set up, but the offices disagree, which is the problem.

## Impact

- `apps/relay`: a computer key and a `device` name on notes from computers.
- `apps/server`: forward own notes to the relay; skip its own notes when reading back.
- `packages/core`: the device name in activity facts and on the card; one agent with sessions on two computers.
- `apps/web`: "Runs on <device>" on the card and in the Control tower.
- `docs/cloud-crew.md` (becomes the relay guide) and `docs/install.md`: setting up a second computer.
