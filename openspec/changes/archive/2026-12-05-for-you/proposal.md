# Proposal: For you

## Why

When you tested the office, three things were missing:

- An agent answered you, but the office just turned it green, as if it were free. A reply is something for
  you to read, so it should say so.
- An agent was thinking and you could not tell where that work came from.
- You could not see which model an agent runs on: Opus, Sonnet, Haiku or Fable.

This change makes the office tell you when something is waiting for you to read, where each piece of work
comes from, and which model is doing it. It costs **0 tokens**: every fact comes from Claude Code's hooks.

## What Changes

- **Replied.** When an agent finishes its turn and hands you an answer, it shows **Replied** instead of going
  straight to free. Its name tag reads "Replied", and it appears in a new **For you** section, under Needs
  you. It stays there until you write to that session again, the session ends, or you press **Got it**.
- **For you section.** The left column gets a "For you" section beside "Needs you". Needs you is "waiting
  for your OK, the agent is stuck"; For you is "there's something to read, nothing is stuck".
- **Where the work comes from.** The agent card, the team list and the Board say where each session runs:
  "In your terminal", "In the desktop app", "In your editor", "In the cloud" or "From your phone (Remote
  Control)", as far as Claude Code tells the hooks. They also show the project and how long the session has
  been going.
- **The session's name.** If you name a session in Claude Code (for example with `/rename`), the office
  shows that name with the work, so you can tell two sessions apart. Unnamed sessions show the project only.
- **The model.** Each agent card shows the model the session started on, in plain words: "Opus 5",
  "Sonnet 5.5", "Fable 5.2". The roster's declared model (from the harness change) is shown beside it when
  they differ.
- **What it is thinking about: opt-in, off by default.** Showing the first words of your prompt would send
  your words to the office, which the office has never done. So it is a setting you switch on yourself in
  `.env`; when it is off, nothing changes.

## How it touches the harness

It reads more of what the hooks already receive, and still sends only short, fixed-shape facts: a model id, a
place from a fixed list, and a session name you chose. Your prompts, replies, commands and files are still
never sent, unless you switch on the topic setting, and then only the first few words, checked for secrets.

## Out of scope

- Work from the Claude app's cloud threads (the **Cloud crew** proposal, next).
- Answering or approving from the office.
- Noticing a model switched with `/model` in the middle of a session: the hooks only report the model when a
  session starts. The card says "started on Opus 5".

## Sign-off points

- This proposal (the owner approves the pull request before any code is written).
- The topic setting stays off until you switch it on.
- No new libraries.

## Order

Build after the harness change (PRs 58 and 59 and the rest of its tasks), since both change what activity
notes carry.

## Capabilities

### New Capabilities

- `for-you`: the For you section, Replied on name tags, and the model and where-it-runs facts on the card,
  team list and Board.

### Modified Capabilities

- `agent-events`: notes may also carry the model, where the session runs, the session's name, and (opt-in)
  the topic; a new kind of note, "replied".
- `agent-state`: a new state, replied, between thinking and done.

## Impact

- Hooks reporter, core event rules and state, the server's live feed, and the office page (left column, name
  tags, card, team list, Board). No new endpoint and no new storage. The office still only reads from the
  server; "Got it" is remembered in your browser.
