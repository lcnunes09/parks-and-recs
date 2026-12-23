# Design: reporting the project name from the thread itself

## What was found (2026-12-23)

From the repository and the earlier trace (the owner's other project's own instructions were not seen):

- `packages/hooks/src/project-name.ts` names a project from the repository holding the session's folder (origin
  remote name, else folder name), or from the one repository inside a home start folder. A home or system folder
  gives the reserved name `unknown`, which `projectLabel` (core) shows as "Other work".
- A cloud project with no repository starts in the home folder, so every one of its threads is `unknown`.
- `first-lines.ts` already finds the `Role:` / `Feature:` pair anywhere in the first 64,000 characters, in either
  order, and reads the `Thread title:` line for a role tag. The same machinery can carry a third value.
- `ConnectionsCard.tsx` already lists cloud projects heard from with a Copy for the rules block, and says it cannot
  know whether the block is there (rows have no state mark). `GUIDE_VERSION` is 4 (`guide/version.ts`).
- Unverified: the exact first-message shape of the owner's other project (task 1.1 checks one real transcript).

## Build note (2026-12-23)

Task 1.1 could not be done from the build session: the owner's other project is not reachable from it, so no real
first message was read. What is known second-hand: that project's threads carry no `Thread title:` line, which is why
the title brackets and the instructions' three lines both exist. The reader accepts the lines at the start, deep inside
wrapper text, in any order, so either shape of first message works. The owner (or a thread in that project) should
confirm with one real thread after the cloud reporter is republished and the version 5 block is pasted.

Built as the design says, with two small decisions: the engine substitutes the stated name into the session's
project (only when the session reported `unknown`), so every screen and the project-name rules apply with no change;
and the notes carry no rules version, so a cloud project counts as "current" only when one of its threads stated a
name, as "behind" only when it is the reserved project, and otherwise the card says it cannot tell.

## Approach

### 1. Rules and guide (core, pure data)

- `STANDING_RULES` rule 1 gains the project: put the two lines `Role:`/`Feature:` and a third `Project: <name>` at
  the top of the instructions; for a thread started straight from the owner's message, end the title with the
  project in square brackets. The name is the project's own name as the owner knows it, up to the existing
  project-name limit and character set.
- `GUIDE_VERSION` 5; `GUIDE_CHANGES` gets an entry (summary and "what a project does": replace the block once
  the owner agrees). The existing version test fails until both change, so it cannot be forgotten.
- `docs/working-with-parks-and-recs.md`, `docs/cloud-project-setup.md` and the copy-this block follow from the
  rules (a test already keeps them equal). The "project name" section of the guide says the line now exists.

### 2. Reader (hooks)

- Extend the pair search in `first-lines.ts` to a *group* of adjacent labelled lines: `Role:` and `Feature:` still
  required as before (so behaviour for existing threads is unchanged), `Project:` optional and accepted in any
  position of the group. A lone `Project:` line does not count (same stray-text protection).
- Validate with the existing `checkProjectName` shape (letters, digits, spaces and `. _ : -`, max length). A bad
  value is dropped; the other two values still count.
- Title fallback: a trailing `[name]` on the `Thread title:` line, validated the same way, used only when no
  `Project:` line was found.
- The value travels as a new optional fact on the existing note (`projectName`), allow-listed in the same place
  as `role` and `feature`. The privacy test is extended: a long message sends only the three values.

### 3. Naming order (core)

`projectBase` today: reported name, else the roster area. New order for a thread whose reported project is
`unknown`: the thread's stated `projectName`, then the roster area, then "Other work". The owner's own name from
`project_names` is still applied last by `projectLabel`. A repository-based name is never replaced by a stated
one, so a repo thread cannot be renamed by pasted text. The engine keeps the first stated name per thread (like
the first role).

Trade-off: trusting a stated name means a mistyped name makes a new project card. Mitigation: the owner can rename
or merge from the card (existing rename), and the name check stops markup.

### 4. Warning (web read model)

`thread-panel.ts` already builds "Needs fixing: no title / no role". Add the project as a third missing part and
build the line from the list of missing parts ("no title and no project name", "no role and no project name", all
three: "no title, no role and no project name"). Shown only when the row's project is `unknown`, no stated name
exists, and the owner has not named it. Never counted, never orange, no link. Removing a part clears it at once.

### 5. Connections wording

`connectionRows` (core) adds, for each cloud project heard from, two plain facts it can really know: whether
any thread of it has stated a project name, and the guide version its threads last reported (the note already
carries the guide line's version when the block is present; if not, "not reported"). The card then says, in
words: "These projects still need the rules block: A, B" with the existing Copy on each row, and, for a project
it cannot judge, "The office cannot read this project's instructions, so it cannot tell." No state mark is added
(unchanged rule). The count on the Connections tab stays as today; this does not add to Needs you.

## Alternatives considered

- Reading the project's instructions from the platform: not possible (the office cannot see them).
- Guessing the project from the thread title words or a repository mention: rejected earlier by the owner.
- One shared name per cloud environment: would merge unrelated projects in one environment.

## SOLID

One reader function owns the labelled lines (single responsibility); the name check is reused, not copied; the
warning is built from a list of missing parts so a fourth part needs no new branch (open/closed).
