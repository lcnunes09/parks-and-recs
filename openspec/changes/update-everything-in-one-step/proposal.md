# Proposal: Update everything in one step

## Why

Keeping the office current takes four separate steps today: `parks-update`, then deploying the relay, then
publishing the cloud reporter (and pasting a new line into your cloud environment only when it changed), then
restarting the office. It is easy to forget one, and a forgotten step looks like a bug: cloud threads that never
show up, or a relay that is a version behind your office. You want updating to be one step you can run without
thinking.

## What Changes

- **`parks-update` does the whole round.** After it updates the office, it also puts the latest relay online,
  puts the latest cloud reporter on the relay, and restarts the office. You type the same command as today. You
  do not need to change your shell settings or run the setup command again.
- **Only what changed.** The relay is put online only when its files changed since the last time this computer
  did it. The cloud reporter is published only when it changed. When nothing changed, each step says so in one
  short line and does nothing.
- **It tells you when you need to act.** If the cloud reporter changed, the update says so clearly and prints
  the new cloud setup line, so you can paste it into your cloud environment's setup script. If it did not
  change, it says there is nothing to paste.
- **It never blocks the normal update.** If Cloudflare is not signed in on this computer, or the project folder is
  not on its main version, the relay and reporter steps say so in one plain line and are skipped. The office
  update itself has already finished and is never undone by them.
- **Safe for your keys.** No key is ever printed. The cloud setup line holds only the relay's public address and
  a checksum.
- **Works on both computers.** The same command works in Ubuntu on Windows and on the second PC that uses zsh.

## Capabilities

### New Capabilities

- `one-step-update`: one command brings the office, the relay, the cloud reporter and the running office up to
  date.

### Modified Capabilities

None.

## Out of scope

- Pasting the setup line into your cloud environment: Claude's cloud settings can't be changed from here, so
  this stays your one manual step, and only when the line changed.
- Making the relay's secret keys (they stay in the setup command).
- Cutting a release. You still publish releases on GitHub; this change doesn't need one to take effect (see the
  design).

## Sign-off points

- Running `parks-update` will now change things on Cloudflare (your relay) when relay files changed. Please
  approve that this belongs in the update.

## Impact

- `packages/updater`: the update command runs the extra steps after the release update.
- `scripts/publish-reporter.mjs`: can report its result in a machine-readable form.
- `docs/install.md` and `docs/cloud-crew.md`: the four steps become one.
- No new dependency. 0 tokens. Nothing new is sent anywhere except to your own relay.
