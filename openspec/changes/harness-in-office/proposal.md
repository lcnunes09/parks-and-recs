# Proposal: The harness in the office

## Why

The office shows *what* each agent is doing, but not *how it is set up to work*: where it runs, which tools it
may use, what needs your OK, and whether the office can hear it. That set-up is the agent's **harness**, and you
asked for it to be explicit and visual. Today you would have to open the roster and each agent's definition to
find it. This change puts it on the desks, name tags and agent cards, plus one overview page.

It follows the [sketch](https://claude.ai/artifact/RFwYXkLW25xEVbX1pFQ59P) you approved and the best fits from
your ideas list, saved in the ideas backlog (`docs/ideas/harness-ideas.md`).

## What Changes

- **Run badge on every name tag** (sketch A): a small icon says where the agent runs: your computer (Claude
  Code), a cloud schedule, or a helper started by another agent.
- **"How it runs" on the agent card** (sketch B): runs on, started by, model, permission mode, instructions it
  starts with, and when the office last heard from it.
- **Permission colours** (sketch C, your Safety Traffic System): green chips for tools it may use alone, amber
  for actions that need your OK (its sign-off rules), red for tools it may not use.
- **A traffic light on each desk** (your Safety Traffic System): green while working, amber while it waits for
  your OK, dark when free.
- **A padlock at a gate** (sketch D): when an agent stops for permission, a padlock appears on its desk and the
  Needs you entry names the tool it wants to use.
- **Helpers on a dotted line** (sketch E): a helper is joined to the agent that started it while it works.
- **Tool icons over desks** (your Tool Arcade, light): a small icon for the kind of tool in use: reading,
  editing, running a command, searching the web, other.
- **Control tower** (your Observability Control Tower): a new tab next to Projects and Board with one row per
  agent: where it runs, model, mode, tools, what needs your OK, and when the office last heard from it.
- **Unknown stays unknown**: anything the office cannot know is shown as "Unknown", never guessed.

## How it touches the harness

This change *is* the harness, made visible. It shows two kinds of facts and keeps them apart: what an agent is
**allowed** to do (from the roster and its definition in the project) and what it is **doing** (from the hooks).
Two new facts come from the hooks: the permission mode of a session, and which roster helper a hand-off started.
Both are short names from fixed lists; prompts, commands, file contents and replies are still never sent.

## Out of scope

- The full arcade, workshop, test lab, context library, garden and brain room: kept in the ideas backlog with a
  recommendation each.
- Changing an agent's harness from the office (editing tools, rules or mode). The office shows; you change the
  harness where it lives.
- Pull request and CI results (the future Cloud crew proposal, where the Test Lab idea fits).
- Token counts (the Tokens proposal).

## Sign-off points

- This proposal (the owner approves the pull request before any code is written).
- Reading two more fields from the hooks (permission mode, helper name). Both are allow-listed names; this is a
  change to what the reporter sends, so it is named here for your approval.
- No new libraries are expected.

## Capabilities

### New Capabilities

- `agent-harness`: how the office shows each agent's harness: where it runs, its permissions, gates, helpers,
  tool in use, how it runs on the agent card, and the Control tower overview.

### Modified Capabilities

- `agent-events`: two more optional, allow-listed fields on activity notes: the session's permission mode and
  the roster helper a hand-off started.

## Impact

- Hooks reporter and the shared event rules: two optional fields.
- Office server: reads each agent's tools and model from its definition file in `team/agents/`, and sends
  harness facts and "last heard" with the team list.
- Office page: name tags, desks, agent card, a new tab, and the Needs you entry.
- No database change beyond what the event log already stores; no new library.
