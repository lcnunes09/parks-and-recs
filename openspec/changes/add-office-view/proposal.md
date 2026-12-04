# Proposal

## Why

The office now runs in the background and hears what your Claude Code sessions are doing, but the only way
to see it is a log in a terminal. This change puts the office on screen: a cozy low-poly room in your web
browser where each agent sits at its own desk and shows, at a glance, whether it is working, waiting for
you or resting. It is the first thing you can look at, and the stage every later feature (Needs Review,
chat, office life) is built on.

## What Changes

- **Open the office in your browser.** One command prints a private link. Opening it shows the office; the
  browser remembers the key, so next time `http://localhost:4317` is enough.
- **A low-poly 3D office** with a desk for every agent on the roster, a floor, walls, plants and a coffee
  corner. You can turn, tilt and zoom the camera, and reset it with one button.
- **Agents as characters** at their desks, each with a name tag and a coloured status dot. Their pose and a
  small motion show what they are doing: typing while using a tool (with the tool name above them), a
  thinking bubble while thinking, a raised hand while waiting for you, a wave to a helper while handing
  off, a stretch when done, a relaxed lean while idle, and an empty chair with a "back later" sign when off
  shift.
- **A summary line at the top**, for example "2 working · 1 needs you · 5 idle", and a **roster panel** on
  the left listing every agent with its status dot and project, most urgent first.
- **Click an agent** (in the room or the roster) to see a small card: what it is doing, in which project,
  which tool, and since when.
- **Live:** changes appear within a second, without reloading. If the office stops, a calm banner says
  "The office is offline, reconnecting…" and the picture comes back by itself.
- **Works without 3D:** if your computer cannot draw 3D, or you prefer less motion, the roster and summary
  still work, and motion is turned down.

### Out of scope

- The Needs Review panel and approving actions from the office (next change).
- Chat, speech bubbles from AI, cues and notifications.
- Office life: needs, walking around, breaks, invites, lunch rush, time-of-day lighting.
- The tokens panel, hiring, profiles and editing agents.
- Your own walkable character.
- Custom 3D models or art packs: this first office is built from simple shapes only.

### Sign-off points

- You approve this proposal by merging it.
- New building blocks for the browser view and for serving it, listed with versions in the design.
  Approving the proposal approves them.
- Nothing changes on your computer beyond the office itself; no new login items.

## Capabilities

### New Capabilities

- `office-view`: what you see and do in the office window: the room, the characters and their status, the
  summary line, the roster, the agent card, and how the window stays live and private.

### Modified Capabilities

- None. The office server keeps its approved rules; it only starts serving the office page too.

## Impact

- A new browser part of the project, and the server learns to serve its page.
- Releases include the ready-built office page, so updating stays one command.
- Browser tests run in the pipeline for the first time.
