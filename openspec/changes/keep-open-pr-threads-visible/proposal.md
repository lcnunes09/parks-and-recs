# Proposal: Keep threads with an open pull request visible

## Why

After a thread finishes replying and goes quiet for two minutes, the office moves it into the **Archive** so
completed conversations stop cluttering your active list. That works well for plain replies, but it should
never hide work whose pull request is still open — waiting for checks to pass, failing a check, or waiting
for you to merge it.

Today, there are small gaps where an answered or waiting row with an open pull request can still be archived
too soon:

- A waiting row whose pull request is known to be open can still be archived by the quiet-time rule.
- An agent row only considers a single linked pull request instead of all pull requests attached to it.
- A finished thread linked to a pull request needs one uniform, unmistakable rule across Claude, Codex, and
  Antigravity: **as long as a linked pull request is open, the thread stays visible in your active Threads
  list**.

## What Changes

- **Open pull requests always stay visible.** Any finished, answered, or waiting thread row that has at
  least one open linked pull request (checks pending, checks failing, or waiting to merge) stays in the
  active Threads list and is never moved to the Archive by the two-minute reply timer, the forty-five-minute
  quiet timer, or the waiting timer.
- **Normal archiving resumes once the pull request ends.** As soon as every linked pull request is merged or
  closed — or when a thread has no linked pull request at all — the existing two-minute reply grace,
  forty-five-minute quiet timer, and waiting timer apply unchanged.
- **Uniform across every tool.** The exact same rule applies to Claude, Codex, and Antigravity with zero
  tool-specific exceptions.

## Out of scope

- Changing the two-minute reply grace or the forty-five-minute quiet timer for threads without an open pull
  request.
- Changing how pull request status is fetched from GitHub.
- Matching unlinked pull requests to a coordinator or parent thread that shares neither a feature nor a
  branch with the pull request (explained in the design; kept out of scope to stay minimal and avoid wrong
  links).
- Any Antigravity-only, Codex-only, or Claude-only special case.

## Assumptions

- A feature row already gathers all pull requests reported by any step belonging to that feature.
- A thread without a feature checks all pull requests reported on its session or matching its branch.
- When GitHub cannot be reached for a linked pull request, the office continues to treat its state as unknown
  and avoids rushing the row into the Archive.

## Sign-off points

1. **This proposal** (owner approves scope before any code is written).

## Capabilities

### Modified Capabilities

- `office-view`: guarantees that answered, finished, and waiting thread rows with an open linked pull
  request remain visible in the active Threads list until all linked pull requests are merged or closed.

## Impact

- Core archive rules: adds an explicit open-pull-request guard so known-open pull requests are never moved to
  the Archive by quiet timers.
- Threads panel: ensures agent rows forward all linked pull requests (not only the first one) into the
  archive check.
- Uniform across Claude, Codex, and Antigravity; minimal and fork-safe.
