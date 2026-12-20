# Proposal

## Why

Updating the office on a computer whose own npm is older than the one the project needs fails: the download
works, then the install of the new version stops with an "unsupported engine" message. The owner cannot update
npm on that computer (it lives in a system folder), so she could not install the latest release at all. Other
update steps already borrow the right npm for one run; the release install was the one step that did not.

## What Changes

- Installing a downloaded release now borrows the project's exact npm for that one run, like the project folder
  step does. Nothing is installed or changed on the computer itself.
- If the install still stops because of a version problem, the update says so in plain words and prints the one
  command to run, and never asks for a global npm update.
- The npm version lives in one place in the updater, so the steps cannot drift apart again.

This is a tooling-only change: nothing the office does changes, so there are no spec scenarios.

### Out of scope

- The node version check stays as it is.
