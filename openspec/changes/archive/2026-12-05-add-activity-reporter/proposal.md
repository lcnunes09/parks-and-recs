# Proposal

## Why

The office server (previous proposal) can receive activity notes, but nothing sends them yet. This change
connects your real Claude Code sessions to the office, on every project on your computer, so the
characters move because your agents are actually working. It must never slow an agent down, never break
a session, and never send anything private.

## What Changes

- **One install, every project.** A single command connects Claude Code on your computer to the office;
  you do not set anything up per project. Another command disconnects it.
- **Every meaningful moment is reported:** a session starting, you sending a prompt, a tool starting and
  finishing, an agent needing your attention or asking for approval, a helper agent starting and finishing,
  and a session ending.
- **The right character moves.** Work done by a helper agent (Builder, Reviewer, QA tester and so on) shows
  on that character. Work in a main session shows on a default character you choose, with the project name
  on their badge.
- **Only the basics leave the session:** who, which project, what happened and when, plus the tool name.
  Prompts, replies, code, file contents and commands are never sent.
- **Invisible when things go wrong.** If the office is closed, slow or broken, Claude Code carries on
  exactly as before, with no error and no delay you would notice.

### Out of scope

- Scheduled tasks in the cloud (like the Inbox Manager's shifts): they cannot reach your computer, so they
  need a different route in a later change.
- Approving or denying from the office (the Needs Review panel comes later; Claude Code keeps asking you as
  usual).
- The 3D office itself.

### Sign-off points

- You approve this proposal by merging it.
- Choose the default character for main sessions (recommended: a new "Generalist" on the roster; the
  alternative is the Builder).
- Installing changes your personal Claude Code settings; the install command shows the exact change and
  asks first, and keeps a backup.
- No new building blocks beyond what the office server already uses.

## Capabilities

### New Capabilities

- `activity-reporter`: turns Claude Code activity on this computer into activity notes for the office.

### Modified Capabilities

- None.

## Impact

- A small reporter program and install/uninstall commands.
- One addition to your personal Claude Code settings (backed up first).
- Depends on the office server change for somewhere to send notes.
