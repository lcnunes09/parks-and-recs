# Proposal: Every thread reports its project name

## Why

Threads from the owner's other cloud project show in the office under "Other work" instead of the project's real
name. The office cannot tell which project they belong to, and the project's instructions then look unfollowed
(for example, rules about models and roles seem ignored, when really the office just cannot match the thread to
that project).

What a trace showed (2026-12-23, no change made then):

- The office names a thread's project from the folder or repository the session started in. A cloud thread of a
  project with no repository starts in a plain home folder, which is never a name, so it is shown as "Other work".
- The office cannot read a cloud project's instructions, so it cannot tell whether the shared rules were pasted
  into that project, or which version of them.
- The model is not the cause: the model comes from the app's project settings, not from the instructions.

The owner already approved that a project's name may come from the thread itself in neutral form (the same way a
role comes from a title tag). This change makes that reliable and visible.

## What Changes

- **A `Project:` line in the shared rules.** The standing rules block (guide version 5) gains one rule: a thread
  states its project name as a third labelled line, `Project: <name>`, next to `Role:` and `Feature:` in the
  instructions a starter writes, and, for a thread started straight from the owner's message, at the end of its title.
- **The office reads it like the role.** The `Project:` line is read from the first message, beside the `Role:` and
  `Feature:` lines, with the same rules (anywhere in the first message, any indent, first valid one wins). When it
  is missing, a project tag at the end of the title, in square brackets (`Spec writer: Plan export [Next game]`),
  is read as a second source. Only a plain project name is sent, never the message or the title.
- **The owner's own name still wins.** A name she gave a project from its card is used first, then the reported
  name, then the repository or folder name, then "Other work". Nothing about renaming changes.
- **A quiet "Needs fixing: no project name" warning** on a thread row whose project could not be named, in the same
  quiet style as "Needs fixing: no title / no role". It never counts as Needs you, never adds to the alert, and
  combines with the other warnings in one line ("no title and no project name").
- **Connections says which cloud projects still need the rules.** For each cloud project the office has heard from,
  the card says plainly whether its threads report a project name and the current guide version, and lists by name
  the projects that still need the rules block (their threads show as "Other work", or report an older guide
  version). Each such row keeps the existing one-tap Copy of the rules block. Where the office cannot know (it
  cannot read a project's instructions), the row says so instead of guessing.
- **The guide and the copy-this block** (version 5) describe the new line, and the guide's changes list says what a
  project does about it.

## Out of scope

- Changing a thread's model. The model is a project setting in the app; this change does not touch it.
- Reading any project's instructions or any other text of a thread.
- Changing how the owner renames projects, or the list of roles.
- A new data source for project names from the platform (none exists today).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `activity-reporter`: the `Project:` line and the title tag are read and sent as a plain name.
- `agent-state`: the reported name is used when the session's folder gives none, and a thread keeps the first one.
- `office-view`: the quiet warning and the Connections wording.

## Impact

- The reporter reads one more labelled line from the first message and sends one more plain value (a name that
  passes the existing name check). No new data leaves the computer, no tokens, no new dependency.
- The guide's version rises from 4 to 5. A project must paste the new block once; until then its threads behave
  as today and the Connections card says so.
- After merge the cloud reporter must be republished (`npm run office:publish-reporter`) and the owner's computers
  updated (`parks-update`).

## Sign-off points

- **A third labelled line.** The starter writes `Role:`, `Feature:` and `Project:`. Recommended: yes; a pair rule
  already protects against stray text, and the three lines keep the same one-place habit.
- **Title tag in square brackets as the fallback.** Recommended: yes, because a thread started straight from the
  owner's message has no instructions to carry the line. Alternative: no title fallback, and such threads show
  the quiet warning until the name is set from the card.
- **Warning wording and quietness.** "Needs fixing: no project name", never orange, never counted. Recommended: yes.
