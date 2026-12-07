# Proposal: Work pipeline and features

## Why

On 2026-12-07 the owner described how she thinks about the team: a request that needs a spec goes to the spec
writer; once the spec is approved it goes to the builder; once built it goes to the reviewer; then the release
keeper. If the teammate for a stage is busy, the work waits or another teammate is added. She also wants a level
between "project" and "agent": inside a project there are **features**, so she can see that "Leo is working on
feature X of project Y".

Today the office shows who is busy and in which project, but not which feature, and not where a feature is on
its way from idea to release. She has to remember that herself.

## What the office can and cannot honestly know

The office never reads what an agent says or writes. It sees the project, the kind of tool in use, a thread's
title, and (once one-teammate-per-thread is built) the kind of work a branch names. It does not start, stop or
steer any agent, and it cannot see work nobody has started yet. So this change is a **board that follows
the work**, not a conductor that sends it:

- It can show a feature moving through stages **as the work happens**.
- It can show when the next stage has no one on it yet ("ready for the builder").
- It cannot decide that a spec is approved. Only the owner can, and the office already has her sign-off taps.
- It cannot hold unstarted work in a queue, because unstarted work is not visible to it. A "waiting" list
  shows only features that finished a stage and have not been picked up.

## What Changes

- **Features.** A feature is the topic of a branch (for example `show-questions-in-needs-you` from
  `spec/show-questions-in-needs-you` or `feat/show-questions-in-needs-you`). Your own branch rule already names
  every spec change and its code branches the same way, so one feature = one name. A teammate's card shows
  "Feature: show-questions-in-needs-you · Project: parks-and-recs". A thread whose branch has no topic shows no
  feature, and you can name it yourself in the office.
- **Stages.** Four stages in a fixed order: **Spec** (Iris, Amara), **Build** (Leo, Kenji), **Review** (Priya),
  **Ship** (Rosa). A feature shows in the stage where work was last seen, from the branch kind (spec and docs
  branches are Spec; feat, fix, refactor and perf are Build; a reviewer's helper work is Review; release,
  ci, chore and build-tool branches are Ship).
- **Your approvals move a feature on.** Moving from Spec to Build is your "approve proposal" tap, and Build to
  Ship is your merge. The office records the tap you make; it does not decide for you. A feature you have not
  approved yet shows "Waiting for your approval" in Needs you.
- **Ready for the next stage.** When a stage is approved and nobody has started the next one, the feature shows
  under "Ready for Leo" (and so on) in a new Board column. Teammates with nothing to do are free; with all busy,
  starting the work brings an extra teammate, as in one-teammate-per-thread.
- **The same teammates in every project.** The team and the pipeline belong to you, not to Parks & Recs. In
  another project, or in work with no repository such as email, the same teammates are used when they are free,
  and extra ones are added only when all are busy. Nothing in this change ties a teammate to one project.
- **Features in the Board and Projects.** The Board lists each project's features as rows with the four stages
  as steps, the teammate on each, and who is waiting on you.

## Out of scope

- The office starting, assigning or steering any agent, or writing the spec or code itself.
- Reading message text, files or pull request text to find the feature or stage.
- Reading GitHub (pull request and review state). A later, separate proposal can add it; it would need a
  read-only key and your OK.
- A queue that holds work nobody has begun.
- A retrospective (looking back at finished features to learn from them). It would follow once the pipeline is
  built, as its own proposal. Nothing about it exists yet.

## Capabilities

### New Capabilities

- `work-pipeline`: features and their four stages, how a stage is seen, how you move a feature on, and what
  shows when the next stage is ready.

### Modified Capabilities

- `activity-reporter`: main-session notes can carry the feature name taken from the branch.

## Impact

- Builds on `one-teammate-per-thread` (PR #195): the kind of work a branch names, and teammates per thread.
  This change needs that one merged first, and does not change its kind table. A kind says what a branch is
  (a fix, a spec); a stage says where a feature is. Where they differ (for example a "build" branch in the
  build-tools sense), the stage table here wins for the pipeline and the kind table there still decides which
  teammate a new thread sits with.
- The Board, Projects tab and Needs you; new prototype screens (UX designer) are part of the build.

## Sign-off points

- This proposal (spec PR) before any code.
- **New allow-listed information:** one more item leaves a session, the feature name taken from the branch
  topic (letters, numbers and dashes, at most 60 characters, nothing else from the branch).
- The stage table (which branch kinds and helpers count as which stage).
- That the office records your approval taps and shows features as moving, instead of reading GitHub.
