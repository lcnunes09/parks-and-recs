# Design: every project joins the office on its own

## What was found (2026-12-19)

Read from the repository only. The owner's computers and cloud environments were not inspected, so the first
task checks each cause below on a real machine before any fix is built.

What already exists:

- `connect-cli.ts` writes the reporter hooks into `~/.claude/settings.json`; Claude Code merges user settings into
  every project on that computer. `team-links.ts` links the helper definitions into `~/.claude/agents`.
- `cloud-install.ts` (`node reporter.mjs install`, from the signed line in `docs/cloud-crew.md`) writes the same
  into the cloud computer's `~/.claude`, so one line per environment covers every repository and project there.
- `first-lines.ts` and `roleOfTitle` read the role; `find-thread-role-reliably` (PR 336) widens where they look.
- `seat-threads-by-role` parks a role-less thread on Sam as "no role yet", with a one-tap choice (`thread_roles`).

Where it leaks:

| # | Leak | Evidence | Fix in this change |
|---|------|----------|--------------------|
| 1 | Windows desktop app reads Windows settings, not Ubuntu's | `windows-codex.ts` shows the same split exists for Codex; Claude's own app is unverified | task 1.1 verifies; setup offers to write the Windows-side file with a `wsl.exe` command, like Codex |
| 2 | A cloud environment other than Default never got the line | the doc says "Each other environment needs the same one line" | environment list + silence check |
| 3 | Hooks switched off by a project or managed policy | `disableAllHooks` and managed-only hooks exist in Claude Code settings | detect and report; never override |
| 4 | The connection drifts and nobody notices | no status is shown in the office | repair on update + Connections card |
| 5 | Untagged threads read as errors | holding place wording | Generalist default |

## Approach

### 1. One setup, kept true by update

`office:connect-claude` already plans an edit (`planConnect`) and has a `status` mode used by `office:setup`.
Changes:

- A `ConnectTarget` for the Windows desktop app's settings file, found from Ubuntu under `/mnt/c/Users/*/.claude`
  (the same discovery as the Codex Windows target), writing `wsl.exe -d <distro> -e node .../report.ts <hook>
  <tag> windows-app`. Asked first, backup kept.
- `parks-update` calls `connect-claude status` for each target. If anything is missing it applies the same plan
  non-interactively **only for targets she already approved before** (a stored per-computer approval in
  `office.env`-style state), prints one line, keeps the backup. A target she has never approved is only reported.
  This keeps "asks first" intact: repair is never first-time consent.
- Optional note: `connect-claude` offers to append a fenced, tagged block to `~/.claude/CLAUDE.md`
  ("When you start a thread, begin its title with its role and its first message with the Role and Feature
  lines"). The tag lets disconnect remove exactly that block.

The same block carries the owner's standing rules (see the `activity-reporter` delta), because the one place a
computer's sessions read is that file. Cloud project threads run elsewhere and never read it, so the Connections card
offers the same text per cloud project to paste into the project's own instructions (the text lives once, in
`personal-notes.ts`, and a test keeps `docs/cloud-crew.md` equal to it).

**Finding for task 1.1 (2026-12-20):** on the owner's Windows computer the home folder holds no `.claude` folder, so
there is no Windows-side settings file to write. The Windows target therefore stays "offered only when that folder
exists" and nothing is written there blind. Whether the desktop app reads Ubuntu's files is still to be seen on a
real session (ask her to start a thread in the app after connecting and see if it appears).

### 2. Connections card (read model)

A pure function `connectionRows(inputs) -> rows` in `packages/core`, so it is testable without I/O. Inputs:

- the computer's connection status per target (from step 1),
- the set of project folder names with last-use times from the computer's own Claude session records
  (`real-files.ts` already resolves the folder safely; this takes names and mtimes only),
- the projects that have reported, from state,
- the named cloud environments (`OFFICE_ENVIRONMENT`, already carried on cloud notes) and last-heard times,
- the stored list of expected environments.

Row states: `connected`, `not-connected` (with a reason code: `app-not-connected`, `hooks-off-in-project`,
`never-reported`), `never-heard`, `silent`. Each reason maps to one fix string. Reasons are a closed list so the
UI never shows free text from outside. The server exposes the rows on the existing state channel; the web app
renders a card in the Control tower following the approved prototype. `hooks-off-in-project` reads only the
project's own settings file for the one boolean (never other contents).

Privacy: folder names and times stay on the computer and are not added to any event. Cloud environment names are
already allow-listed labels (`name-cloud-environment`). No change to the allow-list.

### 3. Expected environments

A short list `expected_cloud_environments` in the office's own settings (the same place as `max_extras`), plus a
one-tap "Add this environment" on any environment seen reporting. A named one with `lastHeard` older than
`connection_silence_days` (default 3) is `silent`; one never heard is `never-heard`. The fix for both is the
signed line from `npm run office:publish-reporter`, copied by the Copy button; the office already knows whether
the line is current (`Your cloud setup line is unchanged`).

### 4. Generalist default

In the seating rule, a thread with no role takes the `generalist` role with a flag `roleChosen: false`, using the
existing hire, limit and queue rules for extras. The `thread_roles` choice (already stored and synced) sets
`roleChosen: true` and wins over later-detected roles. The count line reads the flag. Nothing here reads title
words or branches. It touches the same seating code as `seat-threads-by-role`; the build follows that change.

## Alternatives considered

- **An account-level setting.** Does not exist for hooks, so it cannot be built. Said plainly in the proposal.
- **Per-project files written by the office.** Fails the "nothing per project" goal, dirties other repos, and the
  office must never write into other projects.
- **Guessing the role from the branch or the title's first verb.** Rejected earlier by the owner.
- **Listing threads from Claude's servers.** No such interface for the office; out of scope.
- **Overriding projects that switch hooks off.** Would defeat a deliberate choice; report instead.
- **Making a missing connection a Needs you item.** Would add noise to the count that the stale-approvals change
  is working to clean.

## Risks

- The Windows app may read the Ubuntu settings after all, or not support user hooks the way the terminal does.
  Task 1.1 checks first; if it holds nothing, the Windows target is dropped and the spec scenario with it.
- Session-record folder names come from a format Claude Code owns and may change; the check fails quiet (no
  "never reported" rows) rather than wrong, and a test pins the layout.
- Auto-repair writes a user file; limited to previously approved targets, with a backup and a one-line report.
