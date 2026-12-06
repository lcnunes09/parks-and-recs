# Proposal: Find the office link

## Why

You lost the office's address and didn't know how to find it again (2026-12-06). The only way today is to
remember `npm run office:open` and the folder to run it in. Nothing you run often shows it.

## What Changes

- **Every office command ends with the address.** `parks-update` (which runs `npm run office:update`),
  `npm run office:restart` and `npm run office:rollback` end with one line: "Your office: http://localhost:4317.
  New browser? Run parks-open." The address uses this office's own port.
- **The private link stays where it is.** These lines print only the plain address, never the key. The private
  link (with the key) is still printed only by `npm run office:open`, so it doesn't end up in every terminal's
  history.
- **A one-word command.** The install guide adds `parks-open` next to `parks-update`, for bash and for zsh, so
  you never need to remember the folder.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-view`: the office commands print the plain address when they finish.

## Impact

- `packages/updater`: print the address at the end of update, restart and rollback (read from `office.env`'s
  port, default 4317).
- `docs/install.md` and `docs/windows-wsl.md`: `parks-open`, and where the address is printed.
- No new dependency, nothing sent anywhere.
