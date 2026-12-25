# Proposal: A release survives a flaky connection and says why it stopped

## Why

A Release card ended as "Stopped" with the line "GitHub did not answer: fetch failed" on three presses in a row,
although every check on the card was green and the notes were saved as a draft on GitHub.

- **Press Release reads a lot of GitHub again.** Before publishing, Rosa re-reads the project (main line, tags, rules,
  open pull requests, workflows). That is a dozen or more requests, some at the same moment. None has a time limit or a
  second try, so one hiccup on a slow or unstable connection stops the whole release.
- **The reason is thrown away.** "fetch failed" is a generic wording; the real reason (timed out, could not find
  github.com, connection reset) is lost, so the owner cannot tell a connection problem from a Rosa problem.
- **Check again repeats the same large read the same way**, so it fails the same way, and the card keeps the old green
  checks next to the new failure, which reads as a contradiction.

## What changes

- **Every GitHub read gets a time limit and a couple of quick second tries.** Reading is safe to repeat. Creating or
  publishing a release is never repeated automatically.
- **When GitHub cannot be reached, the card says the real reason in plain words** (for example "GitHub did not answer
  in time" or "this computer could not find github.com"), and the History records it.
- **Pressing Release re-checks only what must still be true**: the main line has not moved since the owner looked.
  The full set of checks was already shown on the card and is re-run by Check again.
- **A stopped card no longer shows old green checks as if they were current.** It says when they were read.

## Out of scope

- Changing which checks must pass, who approves, or the draft fallback (a draft is still saved when Rosa is unsure).
- Fixing a computer's own network settings. The card only tells the owner what it saw.
