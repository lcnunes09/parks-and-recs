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
the office never guesses one from the branch, a verb in the title or the project. A title without a role keeps the
thread at a holding place (Sam, or an extra generalist), marked "no role yet".

### The two lines of the first message

A cloud thread's title may not reach the office, and its branch carries no feature. So every thread's first message
also starts with two fixed lines:

```text
Role: Reviewer
Feature: seat-threads
```

`Feature: none` says the work has no feature. The reporter on your computer reads only those two lines, and only at
the very start of the message. It checks the role against the eight above and the feature against a plain topic name
(letters, numbers and dashes), and sends **only the matched values**. The rest of the message, and any line that does
not match, never leaves your computer. The title tag stays as a second source, and the first role found is kept for
the thread's life. A feature on the branch wins over the line. After you update the reporter (`npm run
office:publish-reporter` for cloud threads), new threads use it.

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

The office hires at most `max_extras` extras at once, in total for every project and role (default 4, `0` never
hires). Past that, the thread waits in a queue, first come first served across all projects, and takes the first
teammate with that role who frees up, or the first hire slot that opens. The office only follows work, so a waiting
thread is still running: it is shown as working and waiting for a teammate to free up, never as paused.

## Models

Every role runs on Sonnet 5.5 except the Release keeper and Quick fix threads, which run on the cheapest model
(`quick_fix_model` in `team/roster.yaml`). A stronger model needs the owner's approval.
