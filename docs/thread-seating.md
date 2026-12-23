# Seating threads

The office puts every running thread on one teammate, by the **role the thread names**. It works the same in every
project, with or without a repository or a branch (email work included), on every computer and cloud environment.
One team list serves them all.

## Start every thread with its role

The first words of a thread's title are its role and a colon, for example `Builder: Fix export`. The roles are a
fixed list:

| Tag in the title  | Teammate                          |
| ----------------- | --------------------------------- |
| `Spec writer:`    | Iris                              |
| `UX designer:`    | Amara                             |
| `Builder:`        | Leo                               |
| `Quick fix:`      | Leo (short chain, cheapest model) |
| `Reviewer:`       | Priya                             |
| `QA tester:`      | Kenji                             |
| `Release keeper:` | Rosa (cheapest model)             |
| `Generalist:`     | Sam                               |

Whoever starts a thread (the coordinator, another thread, a helper, any other tool) writes the role. A request that
is not specific enough to name one goes to the **Generalist**, who works out the job and the chain, hands on to the
right specialist with a note, and does not do the later phases. The thread keeps its role for its whole life, and
the office never guesses one from the branch, a verb in the title or the project. A title without a role is seated as a
Generalist thread (Sam, or an extra Generalist when Sam is busy) whose role is not chosen. It works like any other
thread and never counts as something that needs you; tap a role on its row to choose one.

### The two lines of the first message

A cloud thread's title may not reach the office, and its branch carries no feature. So every thread's first message
also starts with two fixed lines:

```text
Role: Reviewer
Feature: seat-threads
```

`Feature: none` says the work has no feature. A project with no repository adds a third line, `Project: <project name>`,
so its threads show under that name (see the guide's "Your project's name"). Put the lines at the very top of the instructions you give a thread,
one under the other, and add a line `Thread title: "<the title>"` under them. The reporter on your computer sends **only the matched values**: it checks the role against
the eight above and the feature against a plain topic name (letters, numbers and dashes).

Where the reporter looks, in this order:

1. The two lines at the very start of the first message.
2. A pair of neighbouring `Role:` and `Feature:` lines **anywhere** in the first 64,000 characters, in either order,
   even indented or quoted. Some tools wrap the first message in background text, so the pair can come late. A
   single `Role:` line that is not at the start is ignored.
3. The role tag at the start of the `Thread title: "..."` line, when the first message states the thread's title.

The first role found is kept for the thread's life. A feature on the branch wins over the line. The rest of the
message, the title and any line that does not match never leave your computer. This works the same in every project,
on every computer and cloud environment that has the current reporter. After you update the reporter (`npm run
office:publish-reporter` for cloud threads, then `parks-update` on each computer), new threads use it. A thread with
neither lines nor a title tag is a Generalist thread with its role not chosen.

**A thread's title.** The title shown for a thread is the first plain title (one line, at most 80 characters) found
in this order: the title the app passes with each note; the `Thread title: "..."` line of the first message; the name
the thread's own session log records (read from the start and the end of the log, and again when a turn ends, so a
rename is picked up). Only the title is sent, never the rest of the log. A bare `Thread title:` line anywhere in the first message counts, with or without a wrapper around it. A branch name, a project name or the first
words of a prompt are never used as a title. A thread with no title shows a yellow line, "Needs fixing: no title" (or
"no role", or "no title and no role"), so the gap is seen instead of hidden behind a made-up name. Fix it by starting
threads with a title, as above; cloud environments need `npm run office:publish-reporter` and each computer
`parks-update` before threads started afterwards use this.

**A cloud thread whose first prompt was read by an older reporter.** A cloud environment keeps its setup between
threads, so a new thread can start with the reporter that was installed before your last update, and that one only
swaps itself for the new one a moment later. The first prompt is the only note that carries the role, so it would be
lost. To close that gap, the current reporter looks once at the start of the thread's own session log on a later
note (never at the session start or the first prompt itself), reads the same lines the same way, and sends only the
matched role and feature. The log must be a `.jsonl` file inside the Claude folder; nothing else is read, and nothing
of it is kept.

## A feature is a chain of threads

Each phase is its own thread held by its own specialist. A real feature runs prototype (only with screens), spec,
build, review, QA. A quick fix runs build, then review. Either ends with the Release keeper once the owner merges.
Name the branch `<type>/<topic>` for every thread of the feature so the office shows them as one feature, each
stage credited to the teammate who did it.

When a phase ends, write a short hand-off note: the role that goes next, the feature, and where the result is. The
next thread starts from that note, and waits for the owner's approval of the prototype, the spec and the merge.
Starting the next phase never approves the one before. Findings from a review go to a new Builder thread, then a
new Reviewer thread.

## When nobody with the role is free

The office gives the thread a free teammate with that role. If none is free it **hires** an extra teammate with
the same role ("Builder, extra"), who has a new-hires desk, costs no tokens and leaves when the thread ends.

The office hires an extra for every thread that has nobody free, with no limit, so no work is hidden. The owner can
set an optional `max_extras` in the team list (counted for each role; `0` never hires). Past a limit the thread waits in a queue, first come first served across all projects, and takes the first
teammate with that role who frees up. The office only follows work, so a waiting
thread is still running: a thread that is working shows "Working · no desk yet" (and one that replied "Has an answer for you · no desk yet"), never as waiting or paused. Only a thread that has done no work yet reads "Waiting … first in line".

## Models

Every role runs on Sonnet 5.5 except the Release keeper and Quick fix threads, which run on the cheapest model
(`quick_fix_model` in `team/roster.yaml`). A stronger model needs the owner's approval.
