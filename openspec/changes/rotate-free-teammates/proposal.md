# Proposal: Rotate through free teammates when the work is unknown

> **This is a proposal that needs the owner's decision on the default.** Nothing is built until she approves it.
> The recommended default is below, and the alternative is one sentence away in "Sign-off points".

## Why

When the office cannot tell what kind of work a thread is doing, it gives the thread the first free teammate in
a fixed order, and Sam is first in that order. In practice most threads cannot be told apart (cloud threads
live on generic branches), so Sam is chosen again and again whenever he is free, and the others only appear
when Sam is busy. Over a day the office looks like Sam plus occasional helpers, even though everyone is idle
and available. The question is whether unknown work should spread across the free teammates instead.

## What Changes

- **Unknown work rotates.** When a new thread does not say what kind of work it is, the office gives it the
  next free teammate after the one the previous unknown-work thread received, in the team's usual order, and
  wraps around at the end. Sam, then Iris, then Amara, and so on.
- **Known work is unchanged.** A thread on a spec, fix, test or release branch still goes to the teammate for
  that kind when they are free.
- **Everyone busy is unchanged.** When all regular teammates are busy, the next thread brings an extra
  teammate, exactly as today.
- **Busy teammates are skipped.** Rotation only ever lands on someone who is free, so it never doubles
  anyone up.
- **Same picture everywhere.** Every computer works out the same rotation from the same notes.

## Out of scope

- Changing which teammate fits which kind of work.
- Changing how extras are named, shown or removed.
- Moving a thread that already has a teammate. A thread keeps its teammate for its whole life.
- Scheduled shifts and Codex sessions, which never take a build-team teammate.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: unknown work rotates through free teammates instead of always starting at the first one.

## Impact

- Only the choice of teammate for a new thread whose kind is unknown. No new screens, fields or settings.
- Builds on `one-teammate-per-thread`. Where that change says the first unknown thread goes to Sam, this one
  says it goes to the next in rotation, and Sam is only first when nothing has rotated yet.

## Sign-off points

- **The default (her decision).** Recommended: rotate, so a quiet day shows the whole team at work and each
  teammate's card builds up its own history. The alternative is to keep "first free teammate, Sam first",
  which keeps a single thread always on Sam and is easiest to recognise, but leaves the rest of the team idle.
- **Whether the first-ever unknown thread starts at Sam.** Recommended: yes.
