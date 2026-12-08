# Proposal: Notice when a phase is finished and nobody has the next one

## Why

A feature is a chain of threads (prototype, spec, build, review, QA, release), each held by its own specialist. The
office can see a thread while it runs, but it cannot see that a phase has finished and nobody has started the next
one. A pull request can sit open with no review for hours and the office shows nothing, so the reviewer, the
tester and the release keeper can go a whole day without work while features wait. The office needs one more
source of truth: the state of the pull request itself.

## What Changes

- **The office reads the state of pull requests, read-only.** For each repository the owner lists, it checks
  slowly (about once a minute) which pull requests are open, in draft, waiting for a review, approved, passing or
  failing their checks, or merged. It never writes, comments or merges.
- **Each feature row shows where the feature stands and who is needed next.** For example: "Build done, review: nobody
  yet". The pull request's branch gives the feature name, the same one the threads already share.
- **"Nobody yet" becomes a warning.** When a phase has finished and no thread holds the next phase, the office shows it on the
  feature row and adds one item to Needs you ("Review needed for this feature"). It does not start the thread:
  starting threads stays with the coordinator, and the office only follows and warns.
- **A merged pull request approves its step.** The owner reviews and merges the pull request; the office counts the
  step as approved from that, so a pull request needs no separate Approve tap. A step with no pull request (a
  prototype) keeps its tap.
- **When a thread for the next phase appears, the warning clears by itself.**
- **Without GitHub access nothing breaks.** The feature rows work from the threads alone, as today, and say that
  GitHub is not connected.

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
- **The Needs-you item** for "nobody yet". Needs the owner's approval on the prototype before it is built.
