# Proposal: Set up the office on any computer with one command

## Why

You run the office on several computers: Windows PCs with Ubuntu (WSL), one with zsh, and a MacBook. Setting up
each one today means following two long guides by hand: install the tools, get the project, install the office,
add the background service, add `parks-update` and `parks-open`, and paste the relay keys into the settings file
one line at a time. It is easy to miss a step, add a line twice, or leave a key readable by others. Coming back
to a computer later, you can't tell what is already done (2026-12-06).

## What Changes

- **One command sets up a computer from scratch.** You paste one line on a new computer (Ubuntu on Windows,
  bash or zsh, or a Mac). It gets the project, the right Node and npm, installs the office, adds the
  background service, adds `parks-update` and `parks-open` to your shell, and connects Claude Code.
- **Safe to run again.** Each step first checks whether it is already done, and then leaves it alone. Running it
  on a computer that is half set up does only the missing parts. Running it on a finished computer changes
  nothing.
- **You only paste secrets.** It asks only for keys that are missing, at a hidden prompt: nothing shows on
  screen, nothing lands in your shell history or a log. The settings file ends up readable only by you.
- **Optional keys can be skipped.** The read key, the computer key and the fun-budget key are optional: press
  Enter to skip one. It won't ask again on that computer unless you ask it to, so the fun-budget key stays on
  the one computer you chose.
- **It names the computer.** It suggests the computer's own name for the office (such as "Home-PC"), and you can
  type another.
- **It ends with a short report.** Your office's address, then what it did, what was already set and what it
  skipped, plus anything only you can do (for example, a Windows setting it can't change from Ubuntu).
- **The guides point to it.** "Add another computer" becomes one command; the long manual steps stay as a
  fallback.

## Out of scope

- Setting up the relay itself on Cloudflare, or the cloud environment. Those happen once and stay manual.
- Making or rotating keys. You paste keys you already have.
- Windows without WSL, and Linux computers other than Ubuntu on Windows (they may work, but aren't tested).
- Changing Windows settings from inside Ubuntu (the login task that keeps WSL awake). The report tells you when
  it is missing and links to the guide.

## Capabilities

### New Capabilities

- `computer-setup`: one command that sets up, or finishes setting up, the office on a computer.

### Modified Capabilities

None.

## Impact

- A new setup command in the project, plus a short starter you can run before the project is on the computer.
- `docs/cloud-crew.md` ("Add another computer"), `docs/install.md` and `docs/windows-wsl.md` point to it.
- No new dependency. Nothing new is sent anywhere: keys go only into the settings file on that computer.

## Sign-off

- You approve this proposal by merging its pull request.
- Task 4.1 is your check: run it on a second computer.
