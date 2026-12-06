# Design

## What happens today

`npm install` and `npm ci` run the `prepare` script, which is `lefthook install`. When `core.hooksPath` is set
anywhere (here, in the owner's global git config), lefthook 2.x refuses with "Custom hooks paths are not
supported by default" and exits 1, so the whole install fails. `scripts/setup.sh` runs `npm ci`, so it fails
too.

## Options checked against lefthook 2.2.4

| Option                                                          | Result                                                                                                                  |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Set `core.hooksPath` locally to `.git/hooks`, then plain `install` | Still refuses: lefthook rejects any custom hooks path, even a local one pointing at the default folder.             |
| `lefthook install --reset-hooks-path`                           | Unsets `core.hooksPath`, which would touch her global config. Rejected.                                                 |
| `lefthook install --force` with only the global setting         | Writes our hooks into her shared folder, so they would run in all her other projects. Rejected.                        |
| Set `core.hooksPath` locally to this clone's hooks folder, then `install --force` | Works: the local value wins for this repository only, and `--force` writes into that folder. Global config untouched. |

## Decision

`prepare` runs `sh scripts/install-git-hooks.sh`, a small POSIX shell script:

1. Not inside a git clone (for example an unpacked release): print a line and exit 0.
2. No `core.hooksPath` set at any level: `lefthook install`, exactly as today.
3. A local `core.hooksPath` that is not ours (does not end in `.git/hooks`): leave it, print that the guard
   rails were skipped and that CI still runs them, exit 0. Respects a deliberate choice.
4. Otherwise (a global or system value, or a local one we set before): set the local `core.hooksPath` to the
   absolute path of this clone's hooks folder (`git rev-parse --git-common-dir` + `/hooks`, so worktrees work
   too), print one plain line, then `lefthook install --force`.

Re-pointing a local value that ends in `.git/hooks` keeps it right if the clone moves.

POSIX `sh`, because npm runs scripts with `sh` on Mac, Linux and WSL alike. No new dependency.

## Trade-off

Inside this repository her personal shared hooks no longer run; the project's own guard rails do. That is the
narrowest change that keeps her other projects untouched, and CI runs the same checks anyway.

## Tests

`apps/server/src/setup/git-hooks-script.test.ts` (next to the starter-script test) runs the script in a
temporary git repository with a temporary `HOME` and a pretend `lefthook` that logs its arguments, covering the
four cases above, and checks that the global config and the shared folder are unchanged. One more case uses the
real lefthook binary from `node_modules` to prove it installs into the clone's hooks folder when a global
hooks folder is set.
