# Proposal: Sonnet 5.5 for everyone, your OK for Opus or Fable

## Why

You want every agent in the office to work on **Sonnet 5.5**, and to say yes before any agent uses a bigger,
more expensive model (**Opus** or **Fable**). Today the office only *shows* the model a session started on, and
nothing says what the rule is. When we checked on Dec 6, two of Otto's email shifts (the Calendly check and the
Daily report) were running on Fable and nobody could see that in the office, and project threads were starting
on Opus. The rule needs to be written down in one place, visible at a glance, and backed by a real gate.

## What Changes

- **The rule, visible in the office.** Everyone works on Sonnet 5.5; Opus or Fable needs your OK. Haiku, the
  small model, is allowed without asking, because it is cheaper than Sonnet. Each agent's model chip shows
  whether it follows the rule; there is no separate "House rule" line (you found it unnecessary).
- **A model for every agent.** The team roster says which model each agent uses, and Otto's three shifts each
  have their own. An agent with no model of its own uses the team default, Sonnet 5.5. The agents' instruction
  files and your sessions in this project are set to that model, so new work starts on Sonnet 5.5.
- **Ask before switching.** When an agent wants to hand work to a helper on Opus or Fable, it stops and asks
  first. The question appears in **Needs you** ("Leo wants to use Opus 5.5 for a helper"), with **Approve once**,
  **Always for Leo** and **Deny**. If the office is closed or you don't answer, Claude Code asks you itself, as it
  does today: the gate never lets a bigger model through on its own.
- **See each agent's model.** Every Team row shows a small model chip ("Sonnet 5.5"). The agent card's "How it
  runs" says the model, where it came from (team default, set for this agent, or approved by you on a date) and
  whether it follows the rule. The **Tokens** tab gets a model column, and says plainly that the office's own fun
  lines use Haiku on your separate key.
- **An alert when something breaks the rule.** If a session reports a model you did not approve, or the roster
  sets Opus or Fable for an agent without your OK, the agent gets a red "Not approved: Fable 5.2" chip, the
  Control tower shows a banner, and Needs you lists it with **Approve** or **Keep the rule**. Choosing "Keep the
  rule" does not stop the running session (the office never touches an agent's work); it keeps the alert open
  and tells you where to change the model.
- **Your approvals, in one list.** The Control tower lists every standing approval ("Leo may use Opus 5.5,
  approved Dec 8") with a **Remove** button.

## Out of scope

- **Changing models outside this repository.** The office cannot change your scheduled tasks, project threads
  or Claude Code's own settings on other projects. For those it shows the alert and tells you where to change
  it. (Switching Otto's two Fable shifts is a separate one-time step that we ask you about in the thread.)
- **Stopping a session that already runs on an unapproved model.** The office shows it; it never ends work.
- Approving on one computer for all of them. Until the one-office proposal lands, each computer's office keeps
  its own approvals; the roster setting is shared by all of them.
- Per-project rules (for example "Opus only in project X"). One rule for the whole team first.
- Real work-token costs per model. That needs a new field in the activity notes, a later proposal.

## Sign-off points

- This proposal (you approve the pull request before any code is written).
- **Your sessions in this project start on Sonnet 5.5.** The project's Claude Code settings will name Sonnet 5.5
  as the model, so a session you open here starts on it even if your personal default is Opus. You can still
  switch with `/model`, and the office will then ask or alert.
- **Haiku counts as allowed.** If you'd rather Haiku needs your OK too, say so and we change one line.

## Capabilities

### New Capabilities
- `model-rules`: the team's model rule, each agent's model, asking before Opus or Fable, standing approvals, and
  the alert when something runs on a model you did not approve.

### Modified Capabilities
- `agent-harness`: "How it runs" and the Control tower show where an agent's model comes from and whether it
  follows the rule.

## Impact

- Team roster: a team default model and a model per agent and per shift.
- Agent instruction files and this project's Claude Code settings: name Sonnet 5.5.
- Reporter hooks: one new check before a helper is started on a bigger model (fails closed to Claude Code's own
  prompt). No new fields leave Claude Code: the model name is already allowed.
- Office: Team panel, agent card, Control tower, Tokens tab and Needs you.
- The approved prototype gets the model chip, the rule line, the alert and the approval list first (UX designer).
