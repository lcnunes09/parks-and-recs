# Proposal: One specialist per thread, and a feature as a chain of threads

## Why

The team is meant to be specialists, but the office cannot make that true today. It guesses what a thread is for
from its branch or the first word of its title, and a thread keeps one teammate for its whole life. A real feature
goes through several kinds of work (a prototype, a spec, code, a review, tests, a release), and in practice one
thread does most of them, so the reviewer, the tester and the release keeper pick up almost nothing. Work is done
by whoever happens to hold the thread, not by the teammate responsible for that kind of work. That also blocks the
next step: a model can only be chosen per role when the right role actually does the work.

## What Changes

- **Every thread names the teammate role that does it. This is required, for every project and every starter.**
  A thread started by the coordinator, by another thread, by a helper or by any other tool states its role when it
  starts. The roles are a short fixed list: Spec writer, UX designer, Builder, Quick fix, Reviewer, QA tester,
  Release keeper and Generalist.
- **One thread, one specialist, for its whole life.** A thread is never handed from one teammate to another. The
  prototype, the spec and the code are always three different threads held by three different teammates.
- **A feature is a chain of threads, sized by the change.**
  - A real feature runs the full chain: prototype (only when it has screens), spec, build, review, QA.
  - A quick fix runs a short chain: build, then review.
  - Either chain ends with the release keeper's short mechanical step once the owner merges.
  - The starter says which chain applies when the feature begins. A phase is never skipped silently.
- **Each phase hands on one clear result.** The prototype, the spec pull request, the build pull request, the
  review result, the test result. The teammate who finishes writes a short hand-off note: which role goes next,
  which feature, and where the result is. The coordinator starts the next thread from that note, and stops at the
  owner's approvals (the prototype, the spec and the merge) and asks first. Findings from a review go back to a
  new build thread.
- **The office shows each piece of work as one row, with six steps.** Design, Spec, Build, Review, QA and Ship,
  only the ones the chain has. Each step is credited to the teammate whose thread did it, and the row shows the
  holder of the current step, so the holder changes from step to step. Threads join the same row through the same
  feature name the branches already carry. A thread with no feature is its own one-step row.
- **A Teammates view on the Board** lists every teammate with their thread, model and work tokens, and counts the
  extras and the queue. The Threads panel itself (its places, wordings, order, folding and phone version) belongs
  to `name-the-ask-in-needs-you`, and the links on its rows to `show-me-links`; this change only supplies the data
  they show. No row has an Approve button: a merged pull request approves its step.
- **The office seats each thread on a teammate with that role.** If nobody with the role is free, the office hires
  an extra teammate with the same role. Hires are shared by every project and limited (4 at a time unless the
  owner changes it). Past the limit the thread waits in a visible queue, first come first served across all
  projects, and the queue says which project each waiting thread belongs to.
- **A request that is not specific goes to the Generalist.** The Generalist figures out what the work is and which
  chain it needs, then hands on to the matching specialist with a note, and does not do the later phases itself.
  This replaces "unknown work goes to the first free teammate".
- **A thread that arrives with no role is not guessed.** The office keeps it on a holding place (Sam), shown as a
  "no role yet" row in the Threads panel with one tap per role to choose. It never picks a teammate
  itself. This covers threads the owner starts by hand and threads other tools start.
- **A model per role.** The team list sets a model for each role. The Release keeper and quick fixes run on the
  cheapest model. Every other role stays on Sonnet 5.5, and any stronger model still needs the owner's approval.
- **Any project.** This works the same for every project, with or without a repository, branch or code (email work
  included), on any computer or cloud environment. One team list serves every project.
- **The earlier idea of guessing a thread's job from its title verb or branch is dropped**, and so is the idea of
  one thread passing through several teammates. The rotation proposal (PR #239) is dropped too: spreading work
  across whoever is free is the opposite of specialists.

## Out of scope

- Reading GitHub to notice that a phase finished and nobody has started the next one. That is a separate, small
  proposal (`read-pr-state-for-phases`); until it ships, the chain is seen only from the threads themselves.
- The office starting threads by itself. It only follows work and warns; the coordinator starts threads.
- A fairness rule between projects beyond first come first served.
- A stronger model for any role.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: free teammates and the Teammates view (the panel is `name-the-ask-in-needs-you`).
- `agent-state`: a mandatory role on every thread, strict seating by role, one specialist per thread, hiring,
  the limit and the queue across projects, the "no role yet" holding row, a model per role.
- `work-pipeline`: a feature as a chain of threads sized by the change, a row with six steps, each credited to
  its teammate, a merged pull request approving its step, no Approve button on any row.

## Impact

- The seating rules, the way a thread's role is read, the team list (a model per role, a quick-fix model, the hire
  limit), the feature row, the "no role yet" row, and a short written rule for every
  starter.
- No new fields leave a computer: the role is one of a fixed list of words, carried in the thread title the office
  already receives. Descriptions and any free text never reach the office.

## Sign-off points

- **Two labelled lines (needs the owner's approval).** The office would read two labelled lines of a thread's first
  message (`Role:` and `Feature:`), matched against a closed list and a topic pattern, and send only those values.
  This replaces "never reads what a thread says". Without it, cloud threads cannot reliably carry a role or a feature.
- **Approval with no pull request, and with no GitHub.** Open: how a prototype step, or any step while the office
  cannot read pull request state, is approved. This change leaves today's tap alone.
- **Mandatory role, no guessing.** Recommended. The cost is one tap for each thread that arrives without one.
- **The chains.** Full: prototype if it has screens, spec, build, review, QA. Quick fix: build, review. Both end
  with the release keeper. Recommended.
- **Hiring and the limit.** Recommended: hire first, limit 4 shared by all projects, queue first come first served.
  Alternatives: a higher limit once several projects run together, or a share per project. Both are a later change
  if a real bottleneck appears.
- **Cheapest model** for the Release keeper and for quick fixes only. Approved for these two cases; anything
  stronger stays behind the owner's approval.
- **The layout.** The owner approved the Threads panel and the Teammates view on the prototype.
- **Dropping PR #239 (rotation).** Close it once this is approved.
