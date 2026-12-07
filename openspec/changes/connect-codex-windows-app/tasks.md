## 1. Check

- [ ] 1.1 Spike on a Windows + WSL machine: a hook in `%USERPROFILE%\.codex\hooks.json` with a Windows-only command (`wsl.exe -e <node> <codex-report.ts> <moment> <tag>`) reaches the office, with stdin passed through, in under half a second (owner helps: needs her PC)

## 2. Connect

- [ ] 2.1 Hooks: find the Windows Codex folder from Ubuntu (`wslpath` of `%USERPROFILE%`, or `CODEX_HOME` set on Windows); none on Mac/Linux, test first
- [ ] 2.2 Hooks: a `CODEX_WINDOWS_TARGET` that writes Windows-only commands calling into Ubuntu, with backup and exact restore, test first
- [ ] 2.3 Hooks: `office:connect-codex` / `office:disconnect-codex` offer both files, each asked for separately, test first
- [ ] 2.4 Reporter: notes from the Windows app carry `runsIn: "desktop"` and from Ubuntu `runsIn: "terminal"` (both already allowed), test first

## 3. Show it

- [ ] 3.1 Web: Remy's card shows where the session runs (desktop app or terminal), as for Claude sessions (UX designer, prototype first), test first
- [ ] 3.2 docs/install.md: the Windows app step and "Review hooks"

## 4. Check

- [ ] 4.1 (You) Connect, trust the hooks in the Windows app, ask Codex for something there, and watch Remy work
