# Proposal: A shared library of agents the owner creates and edits, with versions

## Why

Today a teammate is a name, a job line and a desk. What the teammate is *told to do* lives in a few helper files
that only reach the owner's own computer, plus the eight role words in the shared rules. Three things follow:

- The owner cannot create a new kind of agent (for example one for building iPhone apps) or change how an existing
  one behaves from inside the office.
- When an agent's rules are improved, nobody can say which version a given thread actually followed.
- Cloud projects see none of it. The office cannot write instructions into a thread; the only things a cloud
  thread ever sees are the rules pasted into its project and public pages it chooses to read.

The earlier idea of letting a thread propose a new teammate and wait for the owner's Hire press (the change
"suggest a specific teammate when none fits") is retired here: a thread starts working at once whether or not
anyone approves, a row choice makes the owner say the same thing twice, and it adds a gate with no real effect.

## What changes

- **A library of agents, owned by the owner.** Every agent has a name, a **short line** (shown on rows), a
  **description** (a sentence or two, shown in a pop-up and on the Details page) and **rules**: a real agent
  definition in four parts (role, mission, core directives, workflow), the way a lead frontend architect or an
  iOS builder would be written down. The eight work roles are in the library from the start, using today's words.
- **Create and edit in the office.** The Details page (spec: agent-details-page) gains **New agent** and an editor
  for every agent. The owner types or pastes the rules. Nothing else is needed: an agent the owner creates
  herself is not asked about again (no Hire press).
- **Versions.** Each save that changes the rules or the description makes a new whole-number version. Old versions
  are kept and can be restored. "Use the default" returns an agent to the shipped words as a new version.
- **Every project can read the library.** The library has one unlisted, read-only address, owned by the owner. A
  new rule in the shared guide tells a thread: if your role is not one of the eight, or the owner named an agent,
  read that agent's rules at the library address before starting, follow them, and report the agent and version in
  an `Agent: <name>@<version>` line among its top lines. The same address lists the agents recommended for the thread's
  project, so a project can be given a ready-made agent (for example an iOS builder) without anything per agent.
- **The office shows which version ran.** A thread's row shows the agent and the version it reported, and
  quietly notes when the library has a newer one. It is a report from the thread, not proof.
- **Retrospective suggestions become proposed versions.** In the weekly retrospective (already approved, not yet
  built) a suggestion about a teammate's own instructions arrives as a proposed new version shown as before and
  after. Accept saves it as the next version; nothing changes until then.
- **Threads can no longer ask for new teammates.** The change "suggest a specific teammate when none fits" is
  removed: no suggestion rule, no "Ask for a specific teammate" choice, no seating of a thread on a hired job.

## What the platform allows (plain words)

- The office cannot put rules into a running thread. A thread follows a library agent only because its first
  lines say to and it reads the address at the start. If it does not, it still works as the plain role.
- Edits reach threads that **start after** the edit; threads already running keep what they read.
- Cloud projects reach the library only if their network setting allows the library's host. This must be checked
  once on a real cloud project before the build is called done (task 6.2); the fallback is pasting the rules.
- Changing a thread's role in the office changes its label, never its behaviour. New behaviour means a new thread.

## Does this need a release? Yes, one.

- **Release and `parks-update`:** yes. It adds screens and storage to the office and new routes to the relay
  (`parks-update` already deploys the relay), and the cloud reporter must be republished so it can read the new
  `Agent:` line. Until the release, nothing about threads changes.
- **Per cloud project, once:** paste the new rules block (guide version 7) from the Connections card, which carries
  the owner's library address. After that, creating or editing agents needs no work in any project.
- **Per computer:** `parks-update`. Nothing else.

## Out of scope

- Writing rules into a running thread, or forcing a thread to follow an agent.
- Letting a thread or an agent create or edit library agents (only the owner, from the office).
- The weekly retrospective itself (stays its own change; this adds only where its suggestions land).
- Pull requests to the repository for each edit (edits live in the library; the shipped defaults stay in the repo).
- Changing the eight roles, the model rule, hire caps, or the Hire press for agents introduced from outside the
  office (scheduled or cloud agents).
- A drawing or any screen code. A UX drawing follows once the owner approves this spec.

## Capabilities

### New Capabilities
- `agent-library`: agents with rules, versions, history, the shared address and what threads read.

### Modified Capabilities
- `guide-starting-threads`: the pointer rule and the `Agent:` top line.
- `activity-reporter`: the agent and version a thread reports.
- `office-view`: create and edit on Details, version on rows.
- `office-server`: keeping, sharing and serving the library.
- `agent-state`: threads naming a library agent; the version they ran.
- `agent-onboarding`: no Hire press for agents the owner creates; suggestion from threads removed.
- `weekly-retrospective`: suggestions land as proposed versions.

## Impact

- New text the office stores and serves (up to 8 KB of rules per agent, at most 40 agents). No tokens, no model
  calls, no new dependency.
- The shared rules block stays at 18 lines: the two "checks are green" lines are joined to free one line.
- The change "agent-details-page" keeps its page but its own storage of descriptions is replaced by the library
  (see its tasks); the change "suggest-specific-agent-when-none-fits" is deleted by this pull request.

## Sign-off points

1. **Hire press.** Recommended: keep it only for agents introduced from outside the office; agents the owner
   creates in the library need no approval; threads cannot create agents. Alternative: keep Hire for every agent.
2. **Public or private.** Recommended: unlisted address that anyone holding it can read (no login). Rules must hold
   no private detail; the office refuses secret-looking text. Alternative: private, rules pasted per project.
3. **One source for words.** Recommended: the definition is the only place; the description edited on Details is
   part of it and has a version. A newer shipped default is offered to the owner, never applied silently.
   Alternative: keep separate descriptions that always win over the file.
4. **Retrospective suggestions.** Recommended: a proposed new version in the library, accepted in the office.
   Alternative: a pull request on a repository file for every suggestion.
5. **Where edits live.** Recommended: in the owner's library (instant, same on every computer, restorable).
   Alternative: edits become pull requests (slower, needs a write key in the office).
6. **Last rules line.** Recommended: spend it on the pointer, joining the two green-check lines. Alternative:
   drop another rule.
7. **Role change on a running thread.** Recommended: label only; new behaviour means a new thread.
8. **A ready-made iOS builder.** Recommended: ship it as a first library entry the owner can edit, and let the
   owner mark which projects it is recommended for. Alternative: ship nothing and let the owner write it.

## Decisions recorded (2026-12-26)

The owner asked for the work to continue without waiting, so each sign-off point above is recorded with its
recommended answer. Any of them can still be changed in review of this pull request; none has code that depends on
the alternative.

| # | Point | Recorded answer |
|---|---|---|
| 1 | Hire press | Kept only for agents introduced from outside the office. Agents the owner creates need no approval; threads cannot create agents. |
| 2 | Public or private | Unlisted read-only address; rules hold no private detail and secret-looking text is refused. |
| 3 | One source for words | The definition is the only place. The description edited on Details is part of it and versioned. A newer shipped default is offered, never applied silently. |
| 4 | Retrospective suggestions | A proposed new version in the library, accepted in the office. |
| 5 | Where edits live | In the owner's library, not as pull requests. |
| 6 | Last rules line | Spent on the pointer, by joining the two "checks are green" lines. |
| 7 | Role change on a running thread | Label only; new behaviour means a new thread. |
| 8 | Ready-made iOS builder | Shipped as a first entry the owner can edit, with a per-project "recommended for" mark. |

The "Ask for a specific teammate" card (earlier drawing, section 28) is retired by this change, so it has no build
tasks. What remains to build is listed in `tasks.md` sections 3.2, 6.2, 6.4 and 7.

