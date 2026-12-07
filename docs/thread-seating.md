# Seating threads

The office puts every running thread on one teammate, by the role that fits the work. It works the same in every
project, with or without a repository or a branch (email work included), on every computer and cloud environment.
One team list serves them all.

## How the office decides what a thread is for

1. **The branch.** A branch that starts with `spec/`, `docs/`, `feat/`, `fix/`, `refactor/`, `perf/`, `test/`,
   `build/`, `ci/`, `chore/` or `release/` names the kind of work. The latest branch wins.
2. **The title.** When no branch says, the first verb of the thread's title does:

| First word of the title              | Kind          | Teammate              |
| ------------------------------------ | ------------- | --------------------- |
| Fix, Build, Add, Implement, Refactor | building      | Leo (builder)         |
| Find, Investigate, Debug             | investigating | Leo (builder)         |
| Research, Compare, Explore           | research      | Sam (generalist)      |
| Spec, Plan, Propose, Write (a spec)  | a proposal    | Iris (spec writer)    |
| Document                             | documentation | Iris (spec writer)    |
| Review, Audit                        | review        | Priya (reviewer)      |
| Test, Check, Verify                  | testing       | Kenji (QA tester)     |
| Release, Ship, Publish               | releasing     | Rosa (release keeper) |
| Design, UI                           | design        | Amara (UX designer)   |

A title that starts with any other word says nothing, and the thread goes to Sam. Nobody is given a thread that
does not fit their role.

## When nobody with the skill is free

Every thread needs a skill (the role that fits it; Sam's "anything" when unknown). The office gives it a free
teammate with that skill. If none is free it **hires** an extra teammate with the same skill ("Builder, extra"),
who has a new-hires desk, costs no tokens and leaves when the thread ends.

The office hires at most `max_extras` extras at once (default 4; `0` never hires). Past that, the thread waits in a
queue, first come first served, and takes the first teammate with that skill who frees up, or the first hire slot
that opens. The office can only follow work, not start or hold it, so a waiting thread is still running: it is shown
as working and waiting for a teammate to free up, never as paused. How long it has waited and the cloud or session
limits are not used, because the office cannot see them.

## One thread, several teammates

When a thread's branch changes to a different kind of work (a `spec/` branch, then a `feat/` branch), the thread is
handed to the teammate for the new phase and the earlier teammate is free at once. It stays one thread and one
feature. Handing a thread on never approves a stage: the approval waits in Needs you. When nothing says the phase
changed, the thread stays where it is.

## When you start a thread

Start it with a title that begins with the verb of the goal ("Find why...", "Write a spec for...", "Fix..."), and
keep that title for the whole thread. Name the branch `<type>/<topic>` as soon as the thread has one.

`thread_order` in `team/roster.yaml` lists who else may take work whose kind nobody can tell. Left out, that is Sam alone.
