# Proposal

## Why

When a Claude thread stops to ask the owner something (a decision card in a Claude project, or Claude's own
"ask a question" step), the office shows that teammate as **Replied**, not **Needs you**. The owner looked at the
office on 2026-12-07 with several threads waiting on her and saw an empty Needs you panel. Today only a permission
prompt or Claude Code's own "waiting for you" alert puts an agent in Needs you, and cloud threads never send
either: they run without permission prompts, and a question they ask just looks like an ordinary turn ending.

## What Changes

- When an agent asks the owner a question during a turn and then ends that turn, the office shows it
  **waiting for you** (Needs you), with the line "Asked you a question", instead of Replied.
- It stays in Needs you, however long it takes, until the owner answers and the agent starts working again, or
  the session ends. This is the same rule as waiting for a permission today.
- Asking a question and then carrying on working (the agent uses another tool or thinks more after asking)
  does not count until the turn actually ends.
- Works for local and cloud sessions alike, with no new information leaving the session: the office already
  receives the name of each tool an agent uses.

## Out of scope

- A plain message that ends with a question mark. The office never sees message text, so it cannot tell a
  question from an answer. Only the dedicated "ask the owner" steps count.
- Making threads in other repositories report from the cloud at all (a separate proposal: making the
  teammates and hooks global).
- Answering the question from the office. Decision cards are answered where they were asked.
- Which teammate a thread shows as (also a separate proposal).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: an agent that ends its turn right after asking the owner a question shows as waiting for you,
  not replied.

## Impact

- The office's state rules only. No change to the hooks, to what a session sends, or to setup.
- Every place that already shows Needs you (the panel, the lantern, the tab count, the jump key) picks this up
  with no screen changes, apart from the new "Asked you a question" line.

## Sign-off points

- The owner approves this proposal (spec PR) before any code is written.
- The list of "asking" steps starts with two: the decision card used by Claude project threads, and Claude
  Code's question tool. Adding another later is a one-line change, but each addition is the owner's call.
