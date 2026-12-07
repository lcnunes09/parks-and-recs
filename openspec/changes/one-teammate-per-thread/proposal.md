# Proposal: One teammate per thread, everywhere

## Why

On 2026-12-07 the owner had four Claude threads working at once and saw one character, Sam, doing all of it.
Every main session and every cloud thread lands on Sam today; the other teammates only move when a thread
hands work to a helper with their exact role name, which almost never happens (the helpers aren't installed in
the cloud at all). So the office doesn't match reality, and Sam's card can't tell her what he's doing because
he is doing everything. In her words: "if there are multiple threads, I believe there are different agents
working, not one agent", and the fix has to be global, not one repository at a time.

## What Changes

- **Each running thread gets its own teammate.** When a new thread or session starts working, the office gives
  it a teammate who isn't busy, and that thread stays with that teammate until it ends or goes quiet for 30
  minutes. Four threads at once means four different people at four desks.
- **The teammate fits the work when the office can tell.** If the thread is on a branch whose name says the kind
  of work (for example a spec branch or a fix branch), it goes to the teammate for that work: specs and docs to
  Iris, features and fixes to Leo, tests to Kenji, releases and tooling to Rosa. If the office can't tell, it
  picks the next free teammate in a fixed order the owner can change.
- **Each card says what that thread is about.** The teammate's card shows the thread's own title and project, so
  "what is Leo doing?" has one answer.
- **More threads than teammates: extra teammates appear.** When all seven are busy, the next thread brings an
  extra teammate (Nova, Juno, Milo…) to a new-hires desk, and they leave when that thread ends. The number of
  people working always equals the number of threads working. Extras cost 0 tokens: no fun wallet.
- **One rule for Claude and Codex.** Codex follows the same rule, with Remy as its regular teammate: two Codex
  sessions at once means Remy plus an extra (the Codex change, PR #190, follows this one and merges after it).
- **Real hand-offs still win.** When a thread hands work to a teammate's helper, that teammate shows the
  helper's work, as today.
- **Global, set up once.** Every Claude Code session on the owner's computers reports already (the connect
  command writes to her user settings). The setup command now also makes the team's helpers available to
  every project on that computer. In the cloud, one setup line in the **Default** environment sets up the
  reporter and the team for the whole cloud computer, whatever repository or project the thread works in. Any
  new project that uses the Default environment is covered with no extra step.

## Out of scope

- Threads doing the actual work "as" Iris or Leo (their instructions, model and sign-off rules). Picking a
  teammate shows who the thread is; it does not change how the thread works. Handing off to real helpers is
  the way to that, and this change makes the helpers available everywhere so threads can.
- Guessing the kind of work from what a thread says or writes. The office never sees text.
- Cloud environments other than Default. Each other environment needs the same one line, added by the owner.
- Showing Needs you for threads that ask a question (its own change: `show-questions-in-needs-you`).
- The inbox shifts (Otto) keep their own character and never take a thread.
- Features (a name for the piece of work) and stages (spec, build, review, ship, with your approvals moving work
  on). The proposal `work-pipeline-and-features` covers them. The kind table here only decides which teammate a
  new thread sits with, and that proposal builds on it without changing it.

## What is not possible

There is no single Claude account setting that adds hooks or helpers to every project, computer and cloud
environment at once. "Global" here means: once per computer (already done for the reporter) and once per cloud
environment (Default covers every project that uses it).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: a running thread gets its own teammate, chosen by the kind of work when known, kept for the
  thread's life, shared only when everyone is busy.
- `activity-reporter`: main sessions report the kind of work their branch names (one word from a fixed list),
  and one setup covers every repository in a cloud environment.
- `cloud-crew`: a cloud thread shows on its own teammate at their desk with the "In the cloud" chip.

## Impact

- The office's state rules, the reporter, the setup command, the cloud setup guide, and how the reporter
  reaches cloud computers that don't have Parks & Recs checked out (see design).
- No new screens: the Team list, desks, cards and Needs you already show one teammate per state.

## Sign-off points

- The owner approves this proposal (spec PR) before any code is written.
- The branch-kind-to-teammate table and the fixed order for unknown work (defaults proposed in the design).
- How cloud computers in other repositories get the reporter: the design proposes a pinned, checked download
  from her own relay. This adds a download step to every Default cloud session, so it needs her explicit OK.
- Sending the branch kind is one new allow-listed word: her OK as a privacy change.
