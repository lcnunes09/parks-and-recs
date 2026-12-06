# Design: Report from any start folder

## Context

Claude Code loads project hooks from `<project dir>/.claude/settings.json`, where the project dir is the folder
the session starts in (`CLAUDE_PROJECT_DIR`). Claude project threads start in `/home/user`, with the repository
cloned at `/home/user/parks-and-recs`, so the committed hooks never load. Evidence (2026-12-06, session in
project "3D Agent Office"): the session transcript records only the platform's own hooks; the reporter run by
hand with the same environment got `sent` from the relay, and an empty POST got 400 (write key injected).

## Goals / Non-Goals

**Goals:** project threads report; each session reports once; no change to local computers; no dependency.

**Non-Goals:** changing where Claude starts project threads; reporting from repositories other than this one.

## Decisions

### 1. A setup command writes hooks into the parent folder's project settings

`packages/hooks/src/cloud-hooks.ts` (run by the environment's setup script from the repository folder) writes
`<repo>/../.claude/settings.json`. Its hook commands call the reporter by **absolute** path
(`node "/home/user/parks-and-recs/packages/hooks/src/report.ts" <Hook> parks-and-recs-cloud-outside`), because
`$CLAUDE_PROJECT_DIR` there is the parent folder, not the repository.

_Why the parent folder and not `~/.claude/settings.json`:_ the user-level file belongs to Claude's platform and
may be written by it; the parent folder's project settings are ours alone and load only for sessions that
start there. _Alternative rejected:_ asking for threads to start inside the repository; not in our control.

The file is merged, not overwritten: existing keys and other hooks stay; our entries (marked by the new tag)
are replaced, so running it twice gives the same file. A path with quotes or special characters is refused
(reuses `quoted` from `settings.ts`).

### 2. Guard: the outside hooks stay quiet when the session's own project already reports

New tag `parks-and-recs-cloud-outside`. With it, the reporter acts like the cloud tag, plus one check: if
`$CLAUDE_PROJECT_DIR/.claude/settings.json` exists and contains the cloud tag `parks-and-recs-cloud`, it sends
nothing (that session's committed hooks already send). The check is a pure function given a file reader, so it
is unit tested; any read error means "no committed hooks", so the outside hooks report.

### 3. The setup-script line is guarded

`if [ -f packages/hooks/src/cloud-hooks.ts ]; then node packages/hooks/src/cloud-hooks.ts; fi`, so it is
harmless in other repositories and before this change is merged.

## Risks / Trade-offs

- If Claude stops starting project threads in the parent folder, the outside hooks simply never load; sessions
  started inside the repository still report. → Owner check in tasks.
- The setup script may run before `npm ci` finishes: the command uses only Node built-ins, so it doesn't need
  installed packages; the reporter itself runs later, after setup.
