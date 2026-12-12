# Design: Update from any branch

## Context

The shell function written by setup is `cd <clone> && git pull && npx -y npm@12.2.3 ci && npm run office:update`.
`git pull` runs before any project code, so on a branch with no tracking branch it stops ("no tracking
information"), and no change inside the project can fix that. Earlier lessons: never touch her global git config
or hooks folder; deploy the relay only from clean `main` == `origin/main`; her clone often sits on old branches.

## Decisions

1. **A self-contained launcher, fetched from `origin/main` each time.** The function becomes
   `cd "<clone>" && git fetch -q origin main && git show origin/main:packages/updater/src/launcher.ts | node --input-type=module-typescript - "$PWD"`.
   `git fetch origin main` never changes the working folder or the current branch. The launcher is one TypeScript file that
   imports only Node built-ins, so it runs from stdin on any branch (an old branch may lack the file or its
   imports). It is the same trust as `git pull` followed by running the repository's code. The launcher is never
   cached, so future changes need no shell edit. Trade-off: one extra line in the shell, once.
2. **Decide with a pure function.** `planSync(facts)` takes plain facts (current branch, dirty tracked files,
   commits ahead/behind `origin/main`, whether `main` exists locally, whether the current branch's commits are on
   any remote) and returns one of: `fast_forward` (on main, clean, behind or equal), `switch_then_fast_forward`
   (other branch, clean tree), or `use_copy` with a reason (dirty tree; `main` ahead or diverged; no safe move).
   Tests drive this table first (red, green), then a thin adapter runs git against temporary repositories.
3. **What "nothing lost" means.** Switching branches never deletes commits (the branch name stays), so a clean
   tree is the only condition for `git switch main`; unsaved tracked changes are never carried over (git would
   carry them silently, so a dirty tree always means `use_copy`). Untracked files do not block: git refuses a
   switch that would overwrite one. The message says when the left branch has commits on no remote
   (`git rev-list --count <branch> --not --remotes`), as information, not a blocker.
4. **No destructive git commands, ever.** The adapter only runs `fetch`, `switch main`, `merge --ff-only`, and
   read-only queries. A test asserts the argument lists contain no `reset`, `clean`, `stash`, `branch -d/-D`,
   `checkout -f`, `--force`, `--hard`.
5. **The clean copy is a git worktree** at `<office home>/main-copy`, detached at `origin/main`
   (`git worktree add --detach`). It shares objects with the clone, so no second download. Updating is
   `git -C <copy> checkout --detach origin/main` after the fetch. If the copy has tracked changes or cannot
   update, stop with a message (never `--force`). The worktree entry lives in the clone's git metadata, not its
   files; `git worktree prune` is not run for her. Her own working files are never written.
6. **Then the same round as today, from the chosen folder.** The launcher runs `npx -y npm@12.2.3 ci` and
   `npm run office:update` with `cwd` = the clone (after catch-up) or the copy. `packages/updater`, relay
   deploy and reporter publish already take their root from where they run, so they run from clean `main`.
   The clone's path is still what the office remembers for its update checks (`ClonePath`).
7. **Restart at the end.** Already done by `updateEverything` after an "up to date" update; this change keeps it
   and adds tests that `port_taken` ends the run with the clash message (which office, the free-the-port command,
   "new version not running") and is not reported as restarted. Nothing is killed.
8. **Rosa's checkout / release case.** Cloud steps keep requiring clean `main` == `origin/main`; a checkout used
   for a release is never switched or written because it is just another folder the launcher is run from only
   when she types the command there. Assumption to confirm with her: this reading of "the Rosa checkout case".
9. **Setup writes the new function** through `helpersBlock` (replace-in-place markers already exist), with a test
   for the exact text and the existing quote-safety check on the folder. `docs/install.md` shows the same line.

## Risks

- A bug in the launcher would be fetched by everyone at once. Mitigation: it has tests, and a failed launcher
  stops before changing anything.
- `node -` reads the script from stdin, so the script cannot read stdin itself; it uses arguments only.
