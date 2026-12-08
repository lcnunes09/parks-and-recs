# Proposal: Notice when a phase is finished and nobody has the next one (from pull request state)

## Why

A feature is a chain of threads (prototype, spec, build, review, QA, release), each held by its own specialist. The
office can see a thread while it runs, but it cannot see that a phase has finished and nobody has started the next
one. A pull request can sit open with no review for hours and the office shows nothing, so the reviewer, the
tester and the release keeper can go a whole day without work while features wait. The office needs one more
source of truth: the state of the pull request itself.

## What Changes

- **The office reads the state of pull requests, read-only.** For each repository the owner lists, it checks
  slowly (about once a minute) which pull requests are open, in draft, passing or failing their checks, or
  merged. It does not read review state: the owner merges her own pull requests, so her merge is the approval. It never writes, comments or merges.
- **A finished phase with nobody on the next one shows as waiting for a teammate.** The work reads "Waiting N min
  for a Reviewer", the same wording the queue in `seat-threads-by-role` uses, and clears when a thread for the next
  phase appears. There is no Needs-you item, no "nobody yet" line and no new alert. The office does not start the
  thread: starting threads stays with the coordinator. A spec pull request waits for the owner, never for a Reviewer.
- **A merged pull request approves its step.** The owner reviews and merges the pull request; the office counts the
  step as approved from that, so a pull request needs no separate Approve tap. No row has an Approve
  button. How a step with no pull request (a prototype) is approved is an open point for the owner.
- **Without GitHub access nothing breaks.** The rows work from the threads alone, as today.

## Out of scope

- Writing to GitHub in any way: no comments, no reviews, no merges, no labels.
- Starting a thread from the office.
- Reading pull request titles, descriptions, comments or code. Only the state is read.
- Repositories the owner has not listed.
- Webhooks: this is polling, so nothing needs to be reachable from the internet.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `work-pipeline`: the pull request's state becomes a second source for a feature's phase, and a finished phase with no next thread becomes a warning.

## Impact

- A new read-only GitHub reader in the office server, a short list of repositories in the settings, a read-only token in `.env` (never committed), one new kind of Needs-you item, and one line on the feature row.
- It builds on the chain of threads in `seat-threads-by-role` (PR #243) and needs it to be merged first.
- No tokens: this uses no model.

## Sign-off points

- **A read-only GitHub token** in `.env`, limited to the listed repositories (pull requests and checks, read only).
  Recommended: a fine-grained token with read access only.
- **Polling about once a minute**, slower when idle. Recommended.
- **Approval with no pull request, and with no GitHub.** Open: how a prototype step, or any step while GitHub is
  not readable, is approved now that no row has an Approve button. Needs her decision.
- **Any new screen element** (a "GitHub not connected" note, an "old" mark) needs her approval on the prototype first;
  this change adds none.
