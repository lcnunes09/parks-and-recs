# Design: matching names and titles

## What was found (2026-12-24)

- `packages/hooks/src/project-name.ts` names a session from the origin remote of the repository holding its folder
  (else the folder). The owner confirms the repository is next-game, so "ng-cli" is not that name: it must be a
  stated name used because the session reported `unknown` (home folder, or several repositories inside it).
- `projectOfSession` (core) uses a stated name only when the reported project is `unknown`. Correct and kept.
- `ProjectNameSettings.rename` rejects a name another project shows (`checkProjectName(..., taken)`), so the two
  groups cannot be given one name. The thread panel groups rows by project key (`byProject` in `thread-panel.ts`).
- The reporter learns a title from the session's `Thread title:` line only (`threadTitleOf`); the app refuses title
  reads (see the title-read check, HTTP 403). Rows with no title show "Needs fixing: no title".
- Not verifiable from the build session: the text of the stated name's source (`Project:` line or title bracket), the
  rules block pasted there, why the session reported `unknown`, and the live relay data. The tasks include a one-command read-only
  check on the owner's computer.

## Approach

1. **Alias book.** One map `project key -> project key it is shown under`, saved beside the project names and sent to
   windows the same way (`project_names_changed`-style message). A pure function `shownUnder(key, aliases)` resolves
   one hop (no chains, no loops; a key that is itself an alias target is never aliased). Threads panel, projects
   view, Connections and filters resolve through it before grouping. Agent reports are untouched.
2. **Choice on the card.** The existing rename control gets a second line "Show under <project>" listing the other
   known projects; a "taken" answer offers it. Undo removes the entry.
3. **Stand-in title.** A pure function builds "<Role tag>: <feature words>" from the role and feature already on the
   row (dashes to spaces). Used only when the title is missing; the warning stays.
4. **Connections.** The note already carries the guide version when the thread reported it; show "version N, current"
   or "version N, behind" for projects that did, else keep "cannot tell".

## Risks

- Aliasing could hide a real project. Mitigation: the card shows "also shown here: <alias>" and Undo.
- A stand-in title could be mistaken for a real one. Mitigation: the quiet warning stays on the row.
