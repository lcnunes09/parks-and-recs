# Proposal: A short "Technical standards" section in the project guide

## Why

The public guide tells any project how to work with Parks & Recs, but it is silent on how code changes are written
down. Parks & Recs itself uses Conventional Commits for commit messages and pull request titles; another connected
project does not, so its history reads differently and its pull requests cannot be told apart at a glance. The guide
already says how a project that has its own rules adopts it without being overwritten, so the missing piece is the
technical standards themselves and a clear way to raise differences.

## What Changes

- The guide gains a short section, "Technical standards". It states the Conventional Commits format for commit messages
  and for pull request titles (type, optional scope, short summary, and the marker for a breaking change), with the list
  of types and two examples.
- The same section holds a few more standards in one line each, so the owner can see the starting set and add to it
  later through a guide change: branch names, tests first, small pull requests, checks passing before a pull request is
  marked ready. Where the guide already says it, the line points there instead of repeating it.
- The section says how a project that already has its own conventions behaves: the agent lists each difference in the
  existing adoption report, the owner decides, and a kept difference is recorded under "Differences kept on purpose".
  Nothing a project already has is overwritten, and past history is never rewritten.
- The four teammates who write or check commits and pull requests (Spec writer, Builder, Reviewer, Release keeper) get
  one short line in their own definitions that says the same thing: use the project's own convention if it has one,
  otherwise follow the guide's Technical standards, and raise differences with the owner. The format itself stays in
  the guide only. On computers that have linked the team's helpers, every local project reaches them through that link
  and an office update carries the change.
- The shared rules gain one line that points to the section. The list is full at 18 lines, so two existing lines about
  green checks are joined into one with the same meaning, and the new pointer takes the freed place. The list stays at
  18.
- The guide's version goes up by one and its change list gets an entry, so projects that follow the guide see they are
  behind and are asked to update.

## Capabilities

### New Capabilities
- `guide-technical-standards`: what the guide's technical section says, how a project with its own conventions raises
  differences, and how projects learn the section exists.

### Modified Capabilities
None. The guide's own requirements are still in an open change; this change only adds to what that guide says.

## Sign-off points

- The type list and the breaking-change marker as written in the spec.
- Putting the one-line pointer in the four teammate definitions as well as in the shared rules.
- Joining the two green-checks lines into one to make room for the pointer (the alternative is raising the 18-line cap,
  which needs its own decision).
- The starting set of other standards: branch names, tests first, small pull requests, checks before ready.

## Out of scope (later, each its own change)

- A check that rejects badly formed titles or messages. It would add a tool, so it needs the owner's approval.
- Rewriting any project's existing history.
- Standards for a specific language or framework.
- Showing which projects are behind on the office screen.

## What is not possible

- The standards are instructions the agents follow, not locks. A session can still ignore them.
- Cloud threads never read the personal instructions file or the linked helpers (those exist only on the owner's
  computer), so a cloud project gets the convention only when its own block is updated through a pull request.
- A teammate's definition is read only when that teammate is asked to work. The shared rules line is read in every
  session. That is why the convention is in both places.

## Impact

- Affected: the guide page, the shared rules list and the guide version in the core package, and the tests that keep
  those equal.
- No new dependency, and nothing new leaves the computer.
