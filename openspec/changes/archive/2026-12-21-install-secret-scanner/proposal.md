# Proposal

## Why

On the owner's new Ubuntu (WSL) computer, every commit prints "gitleaks not installed: skipping local secret
scan". The check that should stop a key or password from leaving her computer never runs there, and the hint it
gives (`brew install gitleaks`) does not work on Ubuntu. GitHub still scans every push, but by then the secret
has already left the computer. She wants the local check to actually run, and the setup to take care of it
(2026-12-07).

## What Changes

- The one-command setup installs the secret scanner, like every other tool it installs: it checks first, adds
  it only if it is missing, and never needs her password.
- It installs the same main version of the scanner that GitHub's checks use, and only after confirming the
  download is exactly the one the scanner's makers published. If that confirmation fails, nothing is installed.
- A scanner she already has is left alone. One of a different main version is not replaced; the report says so.
- The commit check finds the scanner where the setup put it, even before she opens a new terminal.
- The closing report has a "Secret scanner (gitleaks)" line: done, already there, or what she needs to do, with
  a copy-paste line if she wants to run the scanner by hand.
- If the scanner can't be installed (no internet, an unusual computer), the rest of the setup carries on, and
  GitHub keeps scanning every push.
- The commit check's hint now says to run the setup instead of a Mac-only command.

This is a tooling-only change: nothing the office does changes, so there are no spec scenarios.

### Out of scope

- Updating the scanner automatically when a newer version comes out. The version is pinned on purpose and bumped
  in a pull request, like every other tool.
- Running the scanner on files that are not being committed.
