# Proposal: Show which kind of tool an agent is using

## Why

Today every agent that uses a tool looks the same in the 3D office: it sits and types. The bubble and the Team
list say what it is doing ("Searching the code", "Running a command"), but from across the room you can't tell
a search from an edit without reading. Other 3D agent offices give each kind of tool its own small effect, and
you liked that idea (comparison of 2026-12-06; we borrow the idea only, not their code or art).

## What Changes

- **A small effect at the desk for each kind of tool.** While an agent uses a tool at its desk, a light effect
  shows what kind of work it is, in the office's own low-poly style:

  | The agent is…                                   | You see                                                                     |
  | ----------------------------------------------- | --------------------------------------------------------------------------- |
  | Searching (the code or the web)                 | A soft blue **radar** on the desk: a ring with a slow sweeping beam         |
  | Editing or writing a file                       | Little yellow **sparks** over the keyboard as it types                      |
  | Running a command                               | The **screen turns into a dark terminal** with a blinking green cursor      |
  | Anything else (reading, a helper, a connector…) | The same typing as today, with no extra effect                              |

- **A quiet glow while an answer waits for you.** When an agent has replied and its answer waits for you (For
  you), a soft teal glow sits under its chair until you press "Got it" in For you. It is deliberately calm, so it never competes with the pulsing
  orange ring of **Needs you**.
- **Remy (your Codex teammate) gets the same effects** for what Codex reports: running a command shows the
  terminal, and a Codex edit (its patch tool) shows the sparks. Codex does not report its web searches to any
  hook, so Remy never shows the radar for those; he just types. Connectors used from Codex type as usual.
- **Helpers and cloud work work the same way.** The effect shows on whoever the office already shows doing the
  work: a roster helper at its own desk, Sam for main and cloud sessions.
- **Reduced motion is respected.** When your computer asks for less motion, every effect is shown still: the
  radar keeps a fixed beam, the sparks stand still, the cursor stays lit, the glow does not breathe. You still
  see which kind of tool it is.
- **Words still say it.** The effects are decoration on top of what the bubble, the Team list and the card
  already say, so nothing is shown by colour or movement alone, and screen readers read the same words as today.
- **The design check** adds a close-up picture of the three tool effects and the glow, next to the prototype.

## Your choice: a lightning flash when a tool fails (not built)

A small lightning flash over an agent when a tool fails would need the office to hear about failures. Today it
does not: the reporter says a tool started and finished, never whether it worked. Claude Code can tell a hook
when a tool fails; Codex can't. So the flash would need **one new kind of note, "a tool failed"**, carrying the
tool's name only, never the error text. That widens what the reporter sends, so it is yours to decide. It is not
part of this change. If you want it, say so and it becomes its own small proposal (Claude agents only; Remy
would never flash).

## Out of scope

- Any new fact from the reporter. The effects use only the tool name the office already receives; the
  reporter's privacy rules do not change: no prompts, code, commands, file paths or keys.
- A flash on failure (above), sounds, and effects away from the desk (at the café, walking).
- Effects in the 2D panels. The panels keep their words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-view`: each kind of tool shows its own effect at the desk, and a waiting answer shows a quiet glow.

## Impact

- The 3D office: a small effect next to each character at its desk; one table that sorts tool names into kinds.
- The design reference (prototype version 6.6) and the design check pictures.
- Costs 0 tokens. No new dependency, nothing new sent or stored.
- Harness: none. The effects read the tool name the hooks already send for Claude Code and Codex, so nothing
  changes in how agents run, what they may do or what the office can hear. The "How it runs" card is unchanged.

## Sign-off points

- This proposal (merge the PR to approve it).
- Optional: whether you want the lightning flash, as its own proposal.
