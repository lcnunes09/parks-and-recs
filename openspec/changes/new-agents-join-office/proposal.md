# Proposal: Any agent you create joins the office

## Why

You want to open a Claude chat, ask for a new agent (for example one that checks, on a schedule, how much of a
free usage allowance a service has left), and have that agent show up in the office as a teammate. No file editing,
no pull request to merge by hand, no manual setup per agent. This has to work for **any** agent you ask for, not only that one.

Today it does not, and the gap is bigger than it looks (what we checked, in `design.md`):

| What exists today | What it means for a new agent |
| --- | --- |
| The team is a fixed list kept in the repository, read once when the office starts. | A new agent is invisible until someone edits the list and restarts the office. |
| The office draws only agents on that list. A note from a name it does not know is not drawn. | A brand-new agent that reports in is silently ignored. |
| Scheduled agents (Otto's three email tasks) were added by hand: a roster entry per agent, and each task's own instructions send the notes. | There is no standard way for a new scheduled agent to say who it is or to report. |
| Cloud environments need a one-line setup before their sessions can report. | A new agent created in an environment without that line cannot report, and the office cannot tell. |
| Your model rule (Sonnet 5.5, your OK for anything bigger) is checked for the roster's agents. | A new agent has no place for your approval of its model or what it may do. |

## What Changes

- **A hiring step that every new agent goes through.** Whoever creates an agent for you (a Claude chat, a scheduled
  task set-up, another agent) finishes by **introducing** it to the office: its name, its job, where it runs
  (on a schedule, in the cloud, or on your computer), the model it was set up with, which project it belongs to,
  and what it may do alone. The step is one fixed, short instruction, so the creator never improvises it.
- **You approve every hire, once.** The introduction does not put anyone in the office by itself. It becomes a
  card in **Needs you** (an orange row in the "New teammates" group of the Threads panel): "A new teammate wants to join: <name>, <job>, runs <where>, model <model>". The card is
  where you set or accept its name, check its model and the actions that need your OK, and press **Hire**. Until
  you do, nothing is drawn, so a stray or hostile introduction can't put a character in your office.
- **Hired teammates are normal teammates.** Once hired, the agent has a desk, a personal look (chosen for it, and
  you can change it), a name card, a place in the Team list and the Control tower, and its notes move it like
  everyone else. One office, on every computer you use.
- **A hire that has not run yet looks like it.** It sits at its desk marked "New, has not reported yet" and stays
  that way until its first real note. The office never pretends to know that it is healthy.
- **The office notices strangers too.** If an unknown name sends notes without an introduction, the office keeps
  the notes aside and asks you in Needs you whether to hire it. Nothing is drawn until you say yes.
- **You can let an agent go.** From its card: **Let go**. It leaves the office and its desk is free. Its past
  notes stay in the history (nothing is deleted without your say-so). Letting go does not stop the real task: the
  card tells you plainly to pause or delete it in Claude, and the office then ignores its notes.
- **The reporting how-to travels with the agent.** The introduction comes with the exact way the agent should
  report: for a scheduled or cloud agent without this repository checked out, a plain two-line report step that
  needs only the cloud setup you already have; for a local agent, the existing hooks.

## What the office can and cannot know

| Fact | Known? |
| --- | --- |
| That an agent introduced itself, who it says it is, and when | **Yes** |
| That an agent has reported at least once, and when it last did | **Yes** (from its own notes) |
| The model, where it reports one | **Yes**, per run. The office cannot set or change a task's model, only alert if it differs from what you approved |
| What the creator says the agent may do | Shown **as the creator's words**, labelled so. The office does not enforce it and cannot read Claude's own permission settings |
| When a scheduled agent is due to run next, or that it missed a run | **No.** The office does not read Claude's scheduler. It shows "last heard" and "quiet", never "late" or "failed" |
| That a new agent's reporting actually works, before its first run | **No.** The introduction only proves that the creator could reach the office, which may be a different place from where the agent runs |

## Out of scope

- **Building the usage-checking agent** itself. This change is the mechanism; that agent is its first customer.
- **Changing or stopping an agent's real work.** The office only follows work, never starts, edits or ends it.
- **Outside tools as hires** (Codex, Muse and similar). They keep their own proposals; this change covers agents
  made with Claude.
- **Letting a hired agent take work threads by role.** The eight work roles stay fixed. A hire is a standing teammate,
  not a new role for thread seating (decision 5).
- **Writing a hired agent's instruction file into the repository.** Optional later step.

## Decisions for you

1. **How a hire reaches the office** (recommended: introduction + your approval card, kept by the office and shared
   across your computers through your relay). Alternatives: a pull request to the team list for every hire
   (visible in git, but you merge, update and restart each time, which is the manual work this change removes), or notice
   strangers only.
2. **Always ask before hiring?** Recommended yes, every time. The alternative (auto-hire from a trusted creator) is
   not offered: any cloud session holds the same write key, so "trusted" cannot be checked.
3. **Local agents in the first build or second?** Recommended: scheduled and cloud agents first (your use case),
   local Claude Code agents as the next step, because they also need the on-computer reporter to learn hired names.
4. **Fun budget for hires.** Recommended: **none by default** (office life stays free), with a switch on the card.
   Each hired agent with the full daily fun allowance would multiply your monthly cap.
5. **Hires and work roles.** Recommended: a hire is not a role for threads; it cannot be named in a thread's role line.
6. **How many?** Recommended: at most 12 hired teammates and 5 waiting introductions at a time, so the floor
   and the card list stay readable.
7. **Letting go.** Recommended: history kept, notes ignored afterwards, the card says how to stop the real task.

## Sign-off points

1. **This proposal** (merging the spec pull request).
2. **The standard introduction step** becomes part of how agents are created for you (we write it once; every
   creator uses it).
3. **Screens** (hire card, "new, has not reported yet", Let go) get the UX designer's prototype and design check
   before any screen code. This pull request draws none.

## Capabilities

### New Capabilities

- `agent-onboarding`: introducing, approving, showing, reporting for and letting go of a new agent.

### Modified Capabilities

- `agent-events`: the introduction and the strangers' notes held aside.
- `agent-state`: a hired agent that has not reported yet; a retired agent.
- `agent-harness`: the card for a hire states whose words each fact is.

## Impact

- `packages/core`: the introduction format and the hired list; the team list becomes the file's agents plus the hired.
- `apps/relay`: a small hired-agents table (a few rows, no scans) and a route for introductions.
- `apps/server`: pending hires, approval, retirement; team and desks refresh without a restart.
- `packages/hooks`: the on-computer reporter learns hired names; a standard report step for scheduled and cloud agents.
- `apps/web`: hire card, new/not-yet-reported state, Let go. Prototype and design check first.
- Docs: how to create an agent that joins the office.
