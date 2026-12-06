# Proposal

## Why

On the owner's new main computer, installing the project stops with an error. Her personal git settings send
the "hooks" of every project (small checks git runs before a commit or a push) to one shared folder of her
own, which her other projects rely on. Our local guard rails refuse to install into a shared folder, so the
install, and with it the setup script, fails before the office can start.

## What Changes

- Installing the project works on a computer whose git settings point hooks at a personal shared folder.
- In that case this project keeps its own guard rails in its own folder, and says so in one plain line. The
  owner's personal git settings and her shared hooks folder are never changed, so her other projects keep
  working exactly as before.
- If a copy of the project was already given its own hooks folder on purpose, the install leaves it alone and
  says the guard rails were skipped; CI still runs every check.
- The setup script gets the same fix for free, because it installs the project the same way.
- An older npm on the computer is not a problem: the setup script already borrows the right npm for each
  install, without `sudo`. The install guides now say so, instead of asking her to update npm system-wide.

This is a tooling-only change: nothing the office does changes, so there are no spec scenarios.

### Out of scope

- Running the owner's personal shared hooks inside this project as well. Inside this project, the project's
  own guard rails run instead. If she wants both later, that is a separate change.
