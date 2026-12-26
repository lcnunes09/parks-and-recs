# Proposal: Local sessions name their own branch

## Why

The guide already says a cloud thread keeps the branch name the app gives it, and a local session names its branch
`<type>/<topic>`. In practice the app also hands a branch name to a session that runs on the owner's own computer
(`claude/...`). Such a session reads "the app named my branch" as "I am a cloud thread" and keeps that name, so a local
project ends up with branches that say nothing about the work and break the branch convention every project is meant
to share.

The rule is only in the guide's prose, so a session that never opens the guide does not see it. It belongs in the
shared rules that every project already follows.

## What changes

- **One shared rule, merged into an existing line, not added.** A session running on the owner's own computer is local
  even when the app names a branch for it. It creates its own branch named `<type>/<topic>` (for example `feat/...`,
  `fix/...`, `docs/...`) and does not reuse the app's name. Only a cloud thread keeps the name the app gave it. The
  words go into the existing Technical standards pointer line, which already names Conventional Commits. The list stays
  at 18 lines.
- **The guide says the same in its Starting a thread section**, in place of the two bullets about branch names, so the
  rule reads once and says what makes a session local.
- **Guide version rises by one** with a change-list entry, so a project that follows the guide sees it is behind.
- **It belongs to the fetched rules.** The in-flight change `projects-fetch-rules-themselves` moves delivery of the
  rules to a signed fetch and gives each project one permanent line that never changes. This rule is part of the one
  list that the fetch prints, so it reaches every project that fetches, with no new paste. The permanent line and its
  fixed rules (never merge, no secrets, and the others) are unchanged: a branch name is a convention, not a safety rule,
  so it does not go into the fixed line.

## Does this need a release? Yes, with the next one.

The rules list is part of the office's code and the guide version is read by the office. Nothing changes for a thread
until a release is published and `parks-update` has run. Projects still on the pasted block keep working and see the
new version as "behind".

## Out of scope

- Renaming branches that already exist.
- Any change to cloud threads: they keep the app's branch name.
- Changing the branch convention itself (`<type>/<topic>` is as before).
- Making a session prove it is local. The office cannot tell; the rule relies on the session knowing where it runs.

## Capabilities

### Modified Capabilities
- `guide-technical-standards`: the shared rules' pointer line also says how local sessions name branches; guide version.
- `guide-starting-threads`: the branch-name bullets become one statement of the rule.

## Impact

- No model tokens by the office, no new dependency, no screen.
- The shared rules grow by words, not lines, so every copy stays at 18 lines.

## Open questions for the owner (recommended answers first)

1. **Where does the words go?** Recommended: into the existing Technical standards pointer line (keeps 18 lines).
   Alternative: drop another line, or lift the cap (costs context in every thread).
2. **What makes a session local?** Recommended: it runs on the owner's own computer, in a folder there, rather than in
   a cloud environment. Alternative: any session whose branch does not already match `<type>/<topic>` renames it.
3. **Should the permanent line carry it?** Recommended: no, the permanent line stays unchanged and fixed rules stay
   safety-only. Alternative: add it to the fixed line (then it no longer never-changes).
4. **Should the owner's local computer block get it too?** Recommended: yes, the refresh in place already copies the
   whole list, so the local block shows it after the next update.
5. **Existing local branches with an app name?** Recommended: leave them; the rule applies to branches created from now on.
