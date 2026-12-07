# Proposal: Seat each thread on the teammate whose role fits, and hand it on as the work changes phase

## Why

Today the office decides who takes a new thread from the branch name alone. Most threads, especially cloud
threads, sit on generic branches, so the office cannot tell what they are for and falls back to "the next free
person in a fixed order". That put an investigation on the spec writer: right person for a proposal, wrong
person for finding out why something happens. The office should never show a thread on a teammate whose role
does not fit it.

There is a second gap. A real piece of work usually passes through several phases: someone investigates, then
someone writes the proposal, then someone builds it, then someone reviews it. Today one thread keeps one
teammate for its whole life, so the office shows one person doing four different jobs.

## What Changes

- **The office learns what a thread is for from its title.** The first verb of a thread's title says the kind of
  work: Fix, Build or Add means building; Find, Investigate or Debug means investigating; Research, Compare or
  Explore means research; Write a spec, Plan or Propose means a proposal; Review or Audit means a review; Test,
  Check or Verify means testing; Release or Ship means releasing; Design or UI means design. The office already
  receives the title, so nothing new leaves anyone's computer.
- **Every piece of work states the skill it needs.** The skill is a teammate's role: building, investigating,
  proposals, review, testing, releasing, design, or "anything" (the generalist) when the office cannot tell.
- **The office picks a free teammate with that skill.** If none is free, it **hires**: an extra teammate with
  the same skill (an "extra builder") joins for that thread, sits at a new-hires desk, costs nothing in tokens
  and leaves when the thread ends. Hires are limited (4 at a time unless the owner changes it). Past the limit
  the work **waits in a visible queue**, shown as "waiting for a builder", and takes the first teammate with
  that skill who frees up, or the first hire slot that opens, in the order it arrived.
- **Hire first, wait only at the limit.** Hire is the default because the office only follows work, it cannot
  start or hold it: a thread is already running when the office hears of it, so making it wait would hide real
  work. A queued thread is shown honestly as "working, waiting for a teammate to free up". What decides is the
  number of hires already in the office. How long the work has waited, and the cloud or session limits, are
  not used: the office cannot see them.
- **Roles are strict.** A thread is never placed on a teammate whose skill does not fit just because they are free. A thread of unknown kind goes to Sam,
  the generalist, and to an extra teammate when Sam is busy. No thread is placed on a teammate whose role does
  not fit just because they are free.
- **Where investigations and research go (proposed, no new teammate).** Finding out why something happens
  goes to Leo, the builder, who will usually make the fix. Open research and comparisons go to Sam, the
  generalist. Neither goes to the spec writer.
- **One thread, several teammates, one at a time.** When a thread's work moves to a new phase, the office hands
  the thread to the teammate for that phase. The earlier teammate is free right away. The thread stays one piece
  of work: one row, one title, one feature in the pipeline. Its card says who has it now and who had it before.
- **How the office notices a new phase.** A change in what the branch says (a spec branch, then a build branch,
  then a release branch), and the thread asking the reviewer for a review. When the office cannot tell, the
  thread stays where it is. It never moves on a guess, and never because someone else is busy.
- **Any project.** All of this works for every project, with or without a repository or branch (email work
  included), on any computer or cloud environment. One team list serves every project, and no project name or
  folder is built in.
- **The rotation proposal (PR #239) is dropped in favour of this.** Spreading unknown work across whoever is
  free is the opposite of seating by role.

## Out of scope

- A new teammate for investigations. The roster stays as it is; the owner can choose to hire one later.
- Guessing the phase from what a thread reads or edits, or from anything it says. The office never sees text.
- Reading GitHub for the PR. The branch already tells what a PR is about.
- Handing a thread to a teammate who then does the work "as" that role (their instructions, model and sign-off
  rules). The office shows who has the thread; real hand-offs to helpers are unchanged.
- A phase hint a thread can send itself. Possible later if titles and branches turn out not to be enough.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: seat by role (strict), kind from the title, hand a thread to the next phase's teammate and free
  the earlier one, remember who had the thread before.
- `work-pipeline`: one thread stays one feature across hand-overs; a hand-over is never an approval.

## Impact

- The seating rules, the kind table, the team list's order setting, the hire limit, a waiting list on the Board,
  and the thread card.
- No new fields leave a computer. No new screens: the card gains one line.

## Sign-off points

- **Investigations to Leo and research to Sam.** Alternatives: Kenji (QA tester) for investigations, or a new
  Investigator hire. Recommended: Leo, who ends up fixing what was found.
- **Hire first, wait at a limit of 4 hires.** Recommended. Alternatives: always wait (limit 0: never hire, the
  office stays small but work queues), or never queue (no limit: the office can grow without bound on a busy
  day). The limit is one line in the team list.
- **Strict roles.** Recommended: when the right teammate is busy, an extra with the same skill appears, so the
  office never misrepresents a role. The alternative keeps today's "next free teammate" and brings the wrong-role problem back.
- **Dropping PR #239 (rotation).** Recommended; close it once this is approved.
- **The card line** ("Now with Leo · earlier: Iris") needs her OK on the prototype before it is built.
