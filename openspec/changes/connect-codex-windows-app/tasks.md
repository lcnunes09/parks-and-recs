## 1. Check

- [x] 1.1 Spike on a Windows + WSL machine: a hook in `%USERPROFILE%\.codex\hooks.json` with a Windows-only command (`wsl.exe -e <node> <codex-report.ts> <moment> <tag>`) reaches the office, with stdin passed through, in under half a second (owner helps: needs her PC)

## 2. Connect

- [x] 2.1 Hooks: find the Windows Codex folder from Ubuntu (`wslpath` of `%USERPROFILE%`, or `CODEX_HOME` set on Windows); none on Mac/Linux, test first
- [x] 2.2 Hooks: a `CODEX_WINDOWS_TARGET` that writes Windows-only commands calling into Ubuntu, with backup and exact restore, test first
- [x] 2.3 Hooks: `office:connect-codex` / `office:disconnect-codex` offer both files, each asked for separately, test first
- [x] 2.4 Reporter: notes from the Windows app carry `runsIn: "desktop"` and from Ubuntu `runsIn: "terminal"` (both already allowed), test first

## 3. One teammate per session

- [x] 3.1 Core: the shared seating function (from `one-teammate-per-thread`) with the pool `[codex]` gives the first Codex session Remy and each further concurrent one an extra teammate, the same on every computer, test first
- [x] 3.2 Core: extra teammates get a spare name, a look seeded by the session id, a free new-hires seat and the Codex chip; no fun wallet, test first
- [x] 3.3 Core: an extra teammate leaves on session end or after 30 quiet minutes (injected clock), test first
- [ ] 3.4 Prototype: extra Codex teammates at new-hires desks (UX designer, design check)

## 4. Show it

- [x] 4.1 Web: each Codex teammate's card shows where the session runs (desktop app or terminal), as for Claude sessions (the existing card already does; extras get the same harness words)
- [x] 4.2 Web: extra teammates appear and leave in the Team list and the room, e2e
- [x] 4.3 docs/install.md: the Windows app step and "Review hooks"

## 5. Check

- [ ] 5.1 (You) Connect, trust the hooks in the Windows app, run two Codex sessions at once, and watch two teammates work
