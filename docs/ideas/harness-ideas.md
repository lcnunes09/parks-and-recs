# Ideas backlog: making the harness visible

The owner's ideas for showing an agent's **harness** in the office. The harness is everything around the model
that decides how an agent works: where it runs, which tools it may use, what needs her OK, which instructions
and context it gets, how its work is checked, and how the office hears from it.

Not all of these get built. This page keeps them so every proposal can look here first. Each idea says which
part of the harness it shows, what the office would need to know, whether it knows that today, and a
recommendation.

> **The honesty rule.** The office only shows what it really knows: the roster and agent definitions in
> `team/` (what each agent is _allowed_ to do) and the hooks' activity notes (what it is _doing_). Hooks send
> only allow-listed metadata, never prompts, code, file contents or replies. Anything the office cannot know
> is shown as "unknown", never invented.

## Map: harness parts and the ideas that show them

| Harness part                   | What it means                                                         | Ideas                                                     |
| ------------------------------ | --------------------------------------------------------------------- | --------------------------------------------------------- |
| **Where it runs**              | Your computer, a cloud schedule, or a helper started by another agent | Run badges (owner-approved sketch, idea A)                |
| **Tools**                      | The tools in its definition, and the one it is using now              | 1. Tool Arcade                                            |
| **Permissions and guardrails** | What it does alone, what needs your OK, what it can never do          | 3. Safety Traffic System, Guardrail Whack-a-Mole (from 1) |
| **Gates**                      | It stopped and is waiting for your OK                                 | Padlock on the desk (sketch, idea D), 3. red/amber lights |
| **Workflows**                  | Steps chained together: spec, build, review, release                  | 2. Agent Workshop, 7. Workflow Garden                     |
| **Context and memory**         | Instructions, skills and memory it starts with                        | 4. Context Library, Context Crane (from 1)                |
| **Verification**               | Tests, lint, checks before work counts as done                        | 5. Test Lab, Debugger Pinball (from 1)                    |
| **Observability**              | Whether the office can hear it, and when it last did                  | 6. Control Tower                                          |
| **All of it at once**          | The harness as a whole                                                | 8. Agent Brain Room                                       |

## The ideas

### 1. Tool Arcade

A corner of arcade machines, one per tool: Debugger Pinball (tasks bouncing off "tests", "checks", "logs"),
Context Crane (memory blocks dropped into the workspace), Guardrail Whack-a-Mole (unsafe actions popping up).

- Knows today: the name of the tool an agent is using right now, and the tools in its definition.
- **Recommendation: take the core now, lightly.** A small tool icon over the desk while an agent uses a tool
  (a magnifier for Read and Grep, a pencil for Edit and Write, a terminal for Bash). The full arcade waits: it
  would pull agents away from their desks while working, which office life forbids.

### 2. Agent Workshop table

A workbench where workflows are built like LEGO: pipelines as tubes, verification loops as glowing rings, each
workflow a little Rube Goldberg machine.

- Knows today: hand-offs between agents (one agent starting a helper). Not the workflow's steps.
- **Recommendation: later**, with the "Cloud crew" idea that reads pull requests and their checks. Then the
  spec, build, review and release hand-offs become real tubes between real desks.

### 3. Safety Traffic System

Green for allowed, yellow for needs verification, red for blocked by guardrails; a toy car obeying the rules.

- Knows today: each agent's allowed tools (definition), its sign-off rules (roster), and when it waits at a
  gate (hooks).
- **Recommendation: take now, as the colour language for permissions.** Green: tools it may use alone. Amber:
  actions that need your OK (its sign-off rules) and a gate it is waiting at. Red: tools it may not use. A small
  traffic light on each desk shows the live state (green working, amber waiting for you, dark when free). The
  toy car is a nice extra for later.

### 4. Context Library

Context as glowing books that fly to the agent when needed; outdated ones crumble; a Memory Archivist keeps
order.

- Knows today: which definition file and project instructions an agent starts with. Not which context it
  reads during work: the hooks never send file names or contents, on purpose.
- **Recommendation: small part now, the rest parked.** The agent card lists the instructions it starts with
  (its definition and the project's CLAUDE.md). Flying books would need the office to watch file reads,
  which breaks the privacy rule; parked unless that rule changes.

### 5. Test Lab

A conveyor belt through "lint", "compile", "simulate", "validate", with a Fix-It Pit for failures.

- Knows today: nothing about checks. Needs pull request and CI results.
- **Recommendation: later, a strong fit for the Cloud crew proposal.** CI already runs these exact stations,
  so a pull request could ride the belt with real results.

### 6. Observability Control Tower

A tower over the office with radar blips for logs and traces and an Agent Pilot reporting status.

- Knows today: every activity note, when each agent last sent one, and whether the live link is up.
- **Recommendation: take now, as the name and look of the Harness view.** A "Control tower" tab, next to
  Projects and Board, with one row per agent: where it runs, model, tools, what needs your OK, and when the
  office last heard from it. Radar blips are a later polish.

### 7. Workflow Garden

Workflows as plants that bloom when healthy and wilt when broken; guardrails as hedges.

- Knows today: nothing about workflow health yet.
- **Recommendation: park.** Lovely, and the office already has a garden and hedges, so it can return when the
  office knows about pull requests and checks.

### 8. Agent Brain Room

A brain-shaped room: neurons light up with tool use, synapses are harness connections, fences guard risky
areas.

- **Recommendation: park.** It overlaps with the tool icons, permission colours and control tower, and would be
  a second, abstract way to show the same facts.

### Bringing it together

Tasks travelling as little creatures, agents moving between zones as they work.

- **Recommendation: partly by office life.** Agents already walk when free; while working they stay at their
  desks so the room never contradicts their status. Tasks as creatures fit the Cloud crew proposal.

## Taken into the "harness in the office" proposal

From the sketch (A to E) and this list: run badges (A), "How it runs" on the agent card (B), permission
colours from the Safety Traffic System (3), gate padlock and desk traffic light (D and 3), helpers on a dotted
line (E), tool icons over desks (1, light), and the Control tower tab (6).
