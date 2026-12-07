# Proposal: A louder "needs you" alert

## Why

When an agent stops to wait for your OK, the office already shows it: a raised hand, an orange ring, an amber desk
light and a line in Needs you. But all of that is only noticed if you are already looking at the office, and
looking at the right corner of it. With the office in a background tab, or the camera turned away from the desk, an
agent can wait for many minutes before you notice. Other 3D agent offices solve this with a beacon, a shortcut and a
count in the tab (see the comparison of 2026-12-06, ideas only, no code or art borrowed). This change brings those
ideas to the office in its own cozy style, so a waiting agent is hard to miss without the office ever nagging.

## What Changes

- **A lantern over the desk.** While an agent waits for your OK, a warm lantern hangs over its desk with a soft beam
  down onto it and a small raised-hand sign. It is tall enough to be seen from anywhere in the room, whatever way the
  camera faces. It "breathes" slowly (a calm glow, not a blink). It goes out the moment the agent stops waiting.
- **Pixel comes to tell you.** Pixel the dog trots over and sits beside the desk of the agent that has waited the
  longest, and stays there until it is answered. Then he goes back to his naps. Mochi the cat, being a cat, does not
  care.
- **One key to jump.** Press **N** anywhere in the office to jump to the next agent waiting for you: its card opens,
  just as if you had pressed "Show me". Press N again for the next one, longest wait first; after the last one it
  starts again. Needs you mentions the key.
- **A count in the browser tab.** While something needs you, the tab title starts with the number, such as
  "(2) Parks & Recs office", and the office icon gets a small round badge with the same number. With nothing waiting,
  both go back to normal. The tab never names an agent or a project, only the number.
- **Each part can be turned off.** Your card ("You · CEO") gets a short "Needs you alerts" list with one switch per
  part: Lantern over the desk, Pixel comes to tell you, N jumps to the next, Count in the tab. All are on at first.
  Your choice is kept by the office, so every screen and computer showing your office follows it.
- **Calm and accessible.** Nothing relies on colour alone: the lantern has a hand sign, the tab has a number. With
  reduced motion on, the lantern glows steadily, and Pixel appears asleep beside the desk without running there. The
  N key does nothing while you type in a box, and can be switched off, so it never gets in the way of a screen reader
  or another shortcut.

## Out of scope

- Sounds, desktop or phone notifications. They interrupt more than this change wants to; a later proposal can add
  them as their own switch.
- Turning the camera towards the waiting desk. The jump opens the card, like "Show me" does today.
- Answering from the alert itself. You still answer in Needs you or in Claude Code; nothing is ever approved for you.
- Agents whose harness does not tell the office it is waiting (see Harness below).

## Capabilities

### New Capabilities

- `needs-you-alert`: the ways the office calls you over when an agent waits for your OK, beyond the Needs you tray:
  the lantern, Pixel, the jump key, the tab count, and the switches for each.

### Modified Capabilities

None. The existing Needs you tray, poses and pets keep their rules; this adds to them.

## Harness

The alert reacts only to "waiting for your OK", a status the office already hears from each agent's harness. It asks
the harness for nothing new, changes no hook and sends nothing to any agent. So it works for every agent whose harness
reports waiting: Claude Code sessions on your computers, and cloud sessions that report through your relay. A
scheduled task or outside tool that never reports waiting never lights a lantern, and the office does not guess. No
tokens are used.

## Sign-off points

- This proposal (merging it approves it).
- The design check on the build pull request: screenshots of the lantern, Pixel by the desk, the tab with its count,
  and the switches on your card, next to prototype v6.

## Impact

- The 3D room (the lantern), office life (Pixel's new errand), the side panels (the key hint, the switches) and the
  browser tab.
- The office keeps your four switches, and sends them to every open window.
- No new dependency, nothing sent outside your office, no tokens.
