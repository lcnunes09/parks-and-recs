# Proposal: Uniform coordinator role and opted-in topic title fallback

## Why

Top-level coordinator chats (main conversations that delegate work to specialist teammates such as Builder,
Reviewer, and QA tester) often show **Needs fixing: no title and no role** in the Threads panel. Adding a
tool-specific exception for one agent (such as Antigravity) would make the office harder to maintain and
inconsistent across Claude, Codex, and Antigravity.

Instead, this change introduces one uniform, tool-agnostic rule for every agent:

1. **Recognize coordinator and generalist chats without noisy warnings.** A thread that explicitly names
   itself as a generalist or coordinator, or that delegates work to specialist subagents, is treated as a
   valid coordinator role and does not raise a **no role** warning — identically across Claude, Codex, and
   Antigravity.
2. **Use the opted-in sanitized topic as a fallback title.** When a thread has no explicit title, the office
   can show the short, sanitized topic of the current prompt — **only** if the owner has already opted into
   sharing topics. Raw prompt text is never sent by default.

## What Changes

- **One role rule for all tools.** Generalist and coordinator threads — whether labelled as such or
  identified by delegating work to subagents — are valid without asking the owner to pick a role. The exact
  same rule applies to Claude, Codex, and Antigravity.
- **Privacy-safe title fallback.** When a thread reports no explicit title, the Threads panel uses its
  sanitized short topic **only** when topic sharing is turned on. When topic sharing is off (the default) or
  no topic is available, the existing **Needs fixing: no title** behavior stays unchanged.
- **No tool-specific exceptions.** Nothing in this change checks which tool (Claude, Codex, or Antigravity)
  sent the note.

## Out of scope

- Any Antigravity-only, Codex-only, or Claude-only special case.
- Turning topic sharing on by default or sending raw prompt text.
- Guessing a thread title from a branch name, folder name, or session identifier.
- Changing how project chat rows or explicit role tags behave.
- Adding a new desk or new teammate character for coordinators (they stay seated with the Generalist).

## Assumptions

- Topic sharing remains an explicit opt-in privacy choice owned by the user and stays off by default.
- A thread that has never named a role and has never delegated to a subagent still raises **no role**, so
  genuine unlabelled worker threads are still caught.
- Once a thread delegates to a subagent, it stays recognized as a coordinator for the rest of that session.

## Sign-off points

1. **This proposal** (owner approves the scope before any code is written).

## Capabilities

### Modified Capabilities

- `agent-state`: recognizes coordinator/generalist role labels and sessions that delegate to subagents
  uniformly across all tools, without flagging them as missing a role.
- `office-view`: falls back to the opted-in sanitized topic when a thread has no explicit title, and stops
  showing unnecessary **Needs fixing** warnings on coordinator chats.

## Impact

- Core role table and session state: adds the coordinator label pointing to Generalist, tracks whether a
  session has delegated to a subagent, and skips the missing-role flag for those sessions.
- Office Threads panel: reads the sanitized topic as a title fallback only when no explicit title exists.
- Works identically across Claude, Codex, and Antigravity with zero tool-specific branches.
