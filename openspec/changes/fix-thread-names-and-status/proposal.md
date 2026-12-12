# Proposal: Threads panel rows that tell the truth about name, state and steps

## Why

After the latest update the Threads panel reads better, but four rows still mislead:

1. A thread with no name reads "Untitled thread", although its branch already says what it is about.
2. A teammate who has handed the turn to you can still read "Working · Thinking", because the office only learns
   that a turn ended from a closing note, and that note can be late or lost.
3. A piece of work between two steps shows every step as not started, even though earlier steps are finished.
4. The project chat itself shows up as a thread with "No role yet", although it is not a work thread and can never
   name a role.

## What Changes

- **A row with no name shows its branch name** (for example "claude/project-thread-0p5qwz") instead of "Untitled
  thread". "Untitled thread" stays only when there is no branch either.
- **A thread that has handed you the turn says so.** When a thread's latest note is a reply or a decision card meant
  for you, the row reads "Has an answer for you" (or "Needs you" for a decision card) instead of "Working", even if the
  closing note never arrived. The next prompt you send puts it back to working.
- **Steps between two steps keep their marks.** A finished step stays done while the work waits for the next role;
  the next step is the one it waits for. Nothing looks unstarted when it is not.
- **The project chat is not a work thread.** It never asks for a role, never takes a holding place, and shows
  as a quiet "Project chat" row (or not at all; see sign-off points).

## Out of scope

- Reading pull request state to learn that work reached the Build phase: that is the already approved change
  `read-pr-state-for-phases`; this change only makes the rows honest with what the office already knows.
- Specifying the failed-pull-request approval, Chat movement lines and approve feedback (another thread's).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: how a row names itself, which state it shows, how steps look between steps, and how the project chat appears.
- `agent-events`: one more allow-listed fact, the branch name, and a way for a session to say it is the project chat.

## Impact

- The reporter sends one more small fact (the branch name, letters, numbers, dashes, dots and slashes, at most 80
  characters). It is metadata only and never a prompt, path or message.
- No tokens, no new dependency.

## Sign-off points

- **Sending the branch name.** It is new data leaving the session, so it needs your OK. Recommended: yes, only when
  it matches the strict shape.
- **Project chat: hidden or shown quiet.** Recommended: shown quiet as "Project chat", because it is also how you can
  tell the office sees it; hiding it is one line to change later.
