# Proposal: Office chat

## Why

The office shows what each agent is doing, but not the story between them: who handed work to whom, who is
waiting for you, who just finished. And when agents are free they sit together at the café or on the sofa in
silence. You asked for a chat log of agent talk in the first plan, and the approved prototype already has a
**Chat** section with **All / Work / Social** filters and speech bubbles over the agents.

Like the rest of office life, this costs **0 tokens**. Nothing here calls a model.

## What Changes

- **A Chat section** in the left column, under Team, folded like the others. It lists the latest lines, newest
  at the bottom, each with who said it, the time and a small project chip when there is one. Filters: **All**,
  **Work**, **Social**.
- **Work lines, from real work.** When something worth knowing happens, the agent says so in plain words:
  - "Over to you, Priya" when Leo hands work to a helper, and "Done, back to you" when the helper finishes.
  - "I need your OK to run a command" when an agent stops at a gate (it is also in Needs you, as today).
  - "I have a reply for you" when an agent finishes a turn (also in For you).
  - "Starting on parks-and-recs" when a free agent starts working.
  Work lines say only what the office already knows: never your prompts, code, commands or file names.
- **Social lines, from free time.** When two or more free agents sit at the same spot, they chat: a few short
  lines back and forth, picked from a written set that fits the place (coffee talk at the café, lunch talk at
  the lunch table, game talk at the games corner), their mood (tired, hungry, happy…) and the time of day.
  Each line shows as a speech bubble over the speaker for a few seconds, and in the log. A conversation
  stops the moment either of them goes back to work.
- **Calm by default.** At most one conversation at a time per spot, a pause between conversations, and
  bubbles show without motion when your system asks for reduced motion.
- **Kept in this browser.** The log holds the last 100 lines of this window. It is not saved, and it never
  leaves your computer.

## Out of scope

- Lines written by a model, using the fun wallet (10k tokens per agent per day). That comes with the
  **tokens and budgets** proposal, so its cost is visible from the first line.
- Writing to an agent from the office. Answering approvals from the office is the next proposal.
- The same social chat on two computers at once: free time is drawn by each window, as office life already is.
  Work lines are the same everywhere, because they come from the same work.

## Sign-off points

- This proposal (the owner approves the pull request before any code is written).
- No new libraries.

## Capabilities

### New Capabilities

- `office-chat`: the Chat section, work lines from real work and social lines from free time.

## Impact

- The office page only: a new section, speech bubbles in the room and a written set of lines. The office
  server and the activity notes do not change.
