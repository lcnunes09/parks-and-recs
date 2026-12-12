# Proposal: Update from any branch

## Why

`parks-update` only works when your project folder happens to be on `main` with a tracking branch. When the
folder is left on an old branch (one that was never put on GitHub, for example), the update stops at its first
step and you have to work out the git fix yourself. You want one command that always works, whatever the folder
was left on, and that ends with the new version running.

## What Changes

- **`parks-update` first gets your project folder to the latest `main`, by itself.** On `main` already, it
  catches up. On another branch where nothing would be lost, it moves to `main` and catches up, and says which
  branch it left and that the branch is still there.
- **Your work is never touched.** It never discards, resets, deletes or hides anything. If your folder has
  changes you have not saved, or `main` has changes GitHub does not have, the folder is left exactly as it is.
- **The update still finishes in that case.** It brings the latest `main` into a separate, clean copy that the
  office keeps in its own folder, and runs the update from there. You get the new version, and one plain
  message says what was left alone and the one command that would put your folder in order.
- **It ends by restarting the office** so the new version is live. If another office already holds the port, it
  says so, names the one command that frees it, and never claims the new version is running.
- **The relay and cloud steps keep working** exactly as in the one-step update. They run only from a clean copy
  of `main`, so they now also work on the days your own folder could not be moved.
- **One last change to your shell settings.** Today's `parks-update` does its own `git pull` before any of our
  code runs, so it cannot be fixed from inside the project. The setup command replaces that short command once
  (re-run it, or paste the one line in the install guide). After that, new behaviour arrives with the project, with no more
  shell changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `one-step-update`: the update gets the project folder to the latest `main` safely before anything else, and
  restarts the office at the end.

## Out of scope

- Deleting or tidying old branches. That is always your call.
- Changing your global git settings or your own git hooks folder.
- Stopping another office for you. The update names the command; you run it.

## Sign-off points

1. **Separate clean copy when your folder cannot be moved.** Recommended: the update still finishes using a
   separate copy kept in the office's own folder. The alternative is to stop with a message and finish only after
   you tidy the folder. Recommended because you asked for one command that always works.
2. **A branch with work only on this computer.** Recommended: moving off it is allowed (the work stays on that
   branch, nothing is lost), and the update tells you the branch still has changes GitHub does not have.
3. **Port already in use.** Recommended: the update names the command and stops there. It does not stop the other
   office by itself.

## Impact

- `packages/updater`: a new first step in the update round; the restart result is spelled out at the end.
- The short `parks-update` command in the shell settings (written by the setup command) and `docs/install.md`.
- No new dependency. 0 tokens. Nothing is sent anywhere new.
