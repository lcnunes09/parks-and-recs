# Proposal: Office life

## Why

The office now shows who is working and who needs you, but when agents are free they just sit at their desks,
and the room feels like a status board with furniture. You chose "core first, life next": this is the life.
Free agents get up, grab a coffee, play ping-pong, sit by the lake and come back when work arrives, the pets
wander, and you can walk around as the CEO. It all runs on simple rules in the office itself, so it costs
**0 tokens**.

## What Changes

- **Free agents move around.** An agent with nothing to do walks to the café, the sofa corner, the game
  corner or the lakeside park, stays a while, and goes somewhere else or back to the desk.
- **Needs decide where they go.** Each agent has four needs (energy, coffee, fun and company) that slowly
  drop while it works and fill up when it does the matching thing. The emptiest need is the most likely
  pick, with a little chance mixed in, so the office never looks scripted.
- **Work always wins.** The moment an agent starts working, or needs you, it walks straight back to its desk.
  An agent waiting for you is never off in the park.
- **Ping-pong takes two.** An agent only plays when a second free agent joins; one alone waits a short
  time and then does something else.
- **Pets.** Pixel the dog and Mochi the cat wander the office, nap, and sometimes follow you.
- **You can walk.** Click the floor to walk there as the CEO. Click your desk to go back.
- **Choose your look.** Pick your hair style, hair colour, skin, shirt and accessory for your character and
  your avatar. The office starts with long dark hair.
- **Shifts you can see.** Scheduled agents walk in through the front door when their shift starts and walk
  out when it ends, instead of popping in and out.
- **The agent card shows needs** as four small bars, and says where the agent is ("At the café").
- **Less motion stays calm.** With reduced motion on, characters move to where they are going without the
  walk, and the pets stay asleep.

## How it touches the harness

Office life is decoration on top of real facts, and it must never blur them. Status, the Needs you tray, the
summary line and the Board keep coming only from what your agents' hooks report. Life only fills the time an
agent is free. A busy agent, one stopped at a gate, or one waiting for you is always at its desk, so the room
never tells you something the harness did not. Office life sends nothing to the agents and reads nothing
new from them.

## Out of scope

- Agents talking in bubbles and the chat log (the **Chat** proposal, which uses the fun wallet).
- Approving or denying from the office, tokens, hiring from the office, and the scenery picker.
- Showing how each agent runs (run badges, permissions, gates): a separate **Harness** proposal, sketched
  [here](https://claude.ai/artifact/RFwYXkLW25xEVbX1pFQ59P).
- Remembering where everyone was after a reload. After a reload, everyone starts at their desk and wanders
  off again within a minute or two.
- Your look on other computers: it is remembered in the browser you chose it in.

## Sign-off points

- This proposal (the owner approves the pull request before any code is written).
- No new libraries are expected. If one turns out to be needed, it is named in its pull request and waits for
  your OK.

## Capabilities

### New Capabilities

- `office-life`: what free agents, pets and you do in the office between real work: needs, walking,
  activities, ping-pong, shifts, your look, and how life gives way to work and to reduced motion.

### Modified Capabilities

None. The office view's requirements stay as they are; life is added beside them.

## Impact

- The office page only: a life model (needs, choosing an activity, paths) in plain, tested code, and the 3D
  room drawing it. No server, hook or database change.
- Time and randomness are passed in, so tests can replay a whole afternoon in milliseconds.
