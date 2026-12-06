# Proposal: Your Codex agent gets a desk

## Why

You use ChatGPT as well as Claude, and you want the office to show all of your agents, not only the Claude
ones (2026-12-06). Today the office only hears from Claude Code and your scheduled tasks, so anything you do in
OpenAI's Codex is invisible.

We looked at which tools can tell the office what they are doing (details in `design.md`):

| Tool | Can it report to the office? | Verdict |
| --- | --- | --- |
| **OpenAI Codex** (command line and desktop app) | Yes. It has hooks almost identical to Claude Code's: session start, prompt, tool start and finish, approval, helpers, reply, session end, and it says which model it uses. | **Best first step** |
| **Gemini CLI** | Yes. It has hooks too, with slightly different moments. | Good second step |
| **Cursor** | It has hooks, but its documentation moved while we checked, so we could not confirm the details. | Later, after a fresh check |
| **ChatGPT chat** (web, desktop, phone) | No. The chat has no hooks. It can call outside tools, but only ones on the public internet, which would mean opening your office to the internet. | Not now (we keep the office private) |

So the first step is Codex: the same small reporter you already use for Claude Code learns to listen to Codex
too. It costs 0 tokens, needs no new key, and shares nothing new.

## What Changes

- **A new teammate for Codex.** The roster gets one new agent, working name **Remy (Codex)**, with its own
  face, look and desk in the new-hires area. You can rename it in one line, as with everyone else.
- **One connect command.** You run one command to connect Codex. Like the Claude one, it shows exactly what it
  will add, keeps a backup, and changes nothing until you say yes. One disconnect command puts things back
  exactly as they were. Codex itself also asks you to trust the new hook before it runs.
- **The same moments, the same privacy.** Remy shows thinking, using a tool, waiting for your OK, replied, and
  done, from the same kinds of notes as Claude Code. Only the basics are sent: never your prompts, Codex's
  replies, code, commands, file paths or keys. Helpers Codex starts show on Remy, because they are not on the
  roster.
- **Clearly an outside tool.** Remy's name tag carries an "OpenAI Codex" badge, and the card says "Runs in:
  OpenAI Codex" and the model Codex reported (for example a GPT model). Your rule that our own team runs on
  Sonnet 5.5 is about the Claude agents, so Remy's model is shown as a fact and never flagged as breaking it.
- **No keys, no new cost.** Remy has need bars and office life like everyone (0 tokens). Codex runs on your
  own OpenAI account as it does today; the office never asks for or stores an OpenAI key, and the fun budget's
  key stays with the Claude side.

Not in this change: Gemini CLI, Cursor and ChatGPT chat (see the table). Each would be its own proposal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-events`: Codex on your computer becomes a third known sender.
- `activity-reporter`: one connect and one disconnect command for Codex, with the same privacy and speed rules.
- `agent-harness`: an "OpenAI Codex" badge and "Runs in" line; the model is shown without the team model rule.

## Impact

- `packages/core`: one new sender in the event vocabulary.
- `packages/hooks`: a Codex hook table and connect/disconnect commands.
- `team/roster.yaml`: one new agent (working name Remy).
- `apps/web`: the Codex badge and card line. Prototype v6 gets the badge first, as the UX designer.
- No new dependency. 0 tokens. No OpenAI key.
