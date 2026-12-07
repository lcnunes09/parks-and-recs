# Proposal: A fairer Agent of the Week

## Why

On Monday 2026-12-07 Sam became Agent of the Week, and the owner asked how. The honest answer: the office counts
how many times each teammate finished a reply, and almost every thread she runs shows up as Sam, so Sam had
the most replies by default. The star said "your threads were mostly on Sam", not "Sam did the best work".
She asked for it to be more realistic.

Two things make the count unfair today:

- **Where threads land.** Until one-teammate-per-thread is built, every main session and cloud thread is Sam.
  Even after it, a thread whose branch does not name its kind of work goes to the first free teammate, and
  that is Sam, so he will still collect more than his share.
- **What is counted.** A reply is a reply: a one-line answer counts the same as a three-hour build, and a
  session left open counts the same as a focused one.

## What the office can honestly see

The office never reads what anyone says or writes, and it does not read GitHub. It does see, per teammate and
per day: when a turn started and finished, whether a tool was used during it, and (since work tokens were added)
how many work tokens each teammate used. It cannot see merged pull requests, finished features or quality.
Merging is the owner's own tap, and the office cannot judge good work from bad. So this change picks the fairest
measure from what is visible, and says plainly what it cannot know.

## What Changes

- **The star is earned by real working, not by counting replies.** Each teammate gets a share of the team's
  last week on three measures: **time spent working** (from a request arriving to its reply, with each turn
  capped so a forgotten session cannot pile up hours), **working turns** (turns where a tool was used, so a
  chat-only reply counts for less), and **work tokens** (how much real work went through the teammate). The
  three shares are averaged. The highest average wins. A tie goes to the teammate whose last reply came
  earliest, as today.
- **No star without a real contest.** If one teammate did nearly all of the work (more than three quarters of
  it), or fewer than two teammates did a meaningful amount, the office gives no star that week and says so in
  one calm line. This is what stops "everything was on Sam" from handing out a star.
- **Only regular teammates compete.** Extra teammates from one-teammate-per-thread, shift characters and Codex
  are not part of the contest.
- **The thank-you says why.** The winner's line and the card show the real facts ("11 hours of work over four
  days, 63 working turns"), not just "most replies".
- **You can see how it was decided.** The Tokens tab shows last week's contest as a small table: each teammate's
  working time, working turns and work tokens, and who got the star or why nobody did.
- **Nothing else about the star changes.** The ★, the one-time 2k bonus (spent only after the wallet is empty),
  the thank-you from the shared pool and the Sunday-midnight end stay as they are.

## Out of scope

- Merged pull requests, shipped features and quality. The office cannot see them. If the owner approves
  `work-pipeline-and-features`, her own approval taps could later become a fourth measure ("features moved on");
  that is a small follow-up, not part of this change.
- Changing how threads are seated. We note that "first free teammate is Sam" skews any count, and suggest
  rotating through free teammates instead of always starting with Sam. That change belongs with
  one-teammate-per-thread and needs the owner's say (see sign-off points).
- Awards other than the weekly star.

## Dependencies

- **Works without** one-teammate-per-thread, but until it is built most weeks will end with "no star", which
  is the honest result.
- **Builds on** one-teammate-per-thread (merged as a spec): the contest only becomes lively when threads spread
  across teammates.
- **Independent of** work-pipeline-and-features; it can add a measure later.
- It replaces the "Agent of the Week" requirement from `tokens-and-budgets` (not yet archived) and is the
  version to archive.

## Capabilities

### New Capabilities

- `agent-of-the-week`: how the star is chosen, when there is none, what the winner gets and how the owner can see the reasons.

### Modified Capabilities

(none)

## Impact

- The weekly pick, the thank-you line, the Tokens tab and the star's card. No new screens, no new data sent, no
  new settings, no new token cost: the pick reads notes the office already has.

## Sign-off points

- The three measures, equally weighted (design explains the trade-offs, including that tokens favour bigger models).
- "No star" when one teammate did over 75% of the work or fewer than two teammates worked meaningfully.
- Whether threads of unknown kind should rotate through free teammates instead of starting at Sam.
