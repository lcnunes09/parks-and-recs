# Proposal: A weekly retrospective

## Why

The team already has a weekly rhythm for celebrating (the Agent of the Week) but none for improving. Each teammate
works all week, and nothing asks "what went well, what slowed us down, what would we change?". The owner wants the
team to do that together every week, the way a real team holds a retrospective, and to be able to suggest small
improvements to how each teammate is set up, with her deciding what is adopted.

The work pipeline is now built, so the office can see which features moved through which stages and where work
waited. That makes a retrospective possible without the office pretending to know more than it does.

## What the office can honestly see

The office never reads what a teammate says or writes, and it does not read GitHub. For each teammate and for the
week it can see: how much they worked (time, working turns, work tokens), which projects and features they were on,
how many features moved a stage, how often they stopped to ask you something, how long things waited on your
answer or approval, and how many times a gate stopped them. It cannot see whether the work was good, what
was said, or what was merged.

So a retrospective here is **a reflection on the week's activity, not a review of the work's quality**. Every
card says so ("written from the week's activity, not from reading the work"), and a teammate never claims to
know something the numbers do not show.

## What Changes

- **Once a week, on Sunday evening, the team looks back.** The retrospective covers the same Monday-to-Sunday
  week as the Agent of the Week and happens just before it, on the computer's clock. If the office was off,
  it happens the next time it starts that week, and never twice for the same week.
- **Three short notes per teammate who worked that week:** what went well, what could improve, and one idea for
  how they work. Each is one or two sentences, in the teammate's own voice, grounded in that week's numbers
  (for example "two of my features waited a day for your approval, so I could prepare the next step earlier").
  Teammates who did not work that week sit out, and nothing is charged for them.
- **The same facts, with no model, always come first.** The week's numbers are shown as a plain summary every
  week, even when no model call is made or the budget has no room. The reflection is the optional, chatty layer
  on top.
- **Teammates may suggest a change to their own instructions.** At most one suggestion per teammate per week,
  only when the numbers point to a pattern, and only to the wording of how they work (for example "start by
  listing the open questions before building"). It appears in Needs you as a before-and-after, with the reason.
  **Nothing changes until you approve it.** If you ignore it, nothing changes. If you decline, that suggestion
  is not made again for four weeks.
- **Suggestions can never widen what a teammate may do.** They cannot touch the model, permissions, tools,
  gates, sign-off rules, budgets or which projects a teammate works in. Those keep their own approval paths.
  A suggestion that would is dropped, and the office says so.
- **It is the same in every project.** The retrospective is about the team, not a repository. Work with no
  repository, such as email, is included by project name like any other.
- **You can see it.** The team gathers at the café table on Sunday evening (office life, no cost), the notes
  appear in the chat, and a "Retrospective" section on the Tokens tab and on each teammate's card shows last
  week's notes, the numbers they came from, and what you decided about each suggestion.

## Cost: small, fixed and never a surprise

- The numbers and the layout cost **0 tokens**.
- The reflections are one single short model call for the whole team, with a hard ceiling of about 3,000 tokens,
  paid only from the shared **growth pool** (5k a day) on Sunday. It is not taken from any teammate's fun wallet,
  not from the Agent of the Week bonus, and nothing is borrowed from another day.
- It runs before Sunday's "Today's thought" lines, so if it uses the pool, those lines may skip that day. It never
  pushes spending past today's pool.
- If the pool has no room, or the call fails or times out, the week still gets its plain summary and nothing
  is charged. No retries.

## What the office sends to the model, and what it never does

- Sent: teammate names, project and feature names, and the week's counts. For a suggestion, also the teammate's
  own instruction text, so the wording suggestion can refer to it.
- Never sent: messages, code, file contents, thread titles, the project's instructions file, per-project
  add-ons, secrets.
- The office never edits a teammate's instructions by itself. Approving a suggestion records your decision and
  hands you the exact wording to adopt through the normal change process (see sign-off points).

## How it touches the harness

A teammate's harness (see `agent-harness`) is how they are set up to work. The retrospective may suggest
changes to one part only: **the instructions a teammate starts with**. It does not touch where they run, the
model, permission mode, gates or helpers. After you adopt a suggestion, the "How it runs" section of that
teammate's card shows when their instructions were last changed by a retrospective, so you can see the link
between a decision and a change in behaviour.

## Out of scope

- Judging the quality of work, reading messages, code or pull requests, or reading GitHub.
- The office writing to a teammate's instructions on its own, or starting any teammate's work.
- Suggestions about models, permissions, tools, gates, budgets, the roster or the office itself.
- A retrospective chosen or run by the owner on demand, or a monthly one. (Could follow.)
- Retrospectives for scheduled shift characters and Codex in this change: they sit out until the team's own
  version works and you want it extended.

## Dependencies

- **Needs** `work-pipeline-and-features` built (features and stages, approvals, waiting on you).
- **Builds on** `tokens-and-budgets` (the growth pool), `fairer-agent-of-the-week` (the same week and the
  Sunday-to-Monday order), `show-questions-in-needs-you` (asks and the Needs-you list) and `agent-harness` (the
  instructions shown on the card).
- Independent of `approve-model-changes`, which keeps owning anything about models.

## Capabilities

### New Capabilities

- `weekly-retrospective`: when the team looks back, what the notes contain, what it costs, how suggestions are
  made, approved and applied, and what the office can and cannot claim.

### Modified Capabilities

- `agent-harness`: the card shows when a teammate's instructions were last changed by a retrospective.

## Impact

- New: the Sunday-evening gathering, the notes in the chat, a Retrospective section, suggestions in Needs you.
- No new data leaves a session, no new key, no new budget. One small model call a week at most.

## Sign-off points

- **That the teammate's own instruction text may be sent to the model** for wording suggestions (counts only
  otherwise).
- **How an approved suggestion is applied.** Recommended: the office records it and shows the exact wording to
  adopt through a normal pull request (spec first, your merge). The alternative, the office writing the change
  itself, is not part of this change and would need its own approval.
- **The ceiling:** about 3,000 tokens a week, from the growth pool only.
- **The "four weeks" quiet period** after you decline a suggestion, and the one-suggestion-per-teammate limit.
- **The list of things a suggestion may never touch.**
