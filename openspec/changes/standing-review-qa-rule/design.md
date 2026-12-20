# Design

## Where the rules live
`STANDING_RULES` in `packages/core/src/connections/rows.ts` is already the single list. The managed block
(`packages/hooks/src/personal-notes.ts`) and the Connections card copy (`rulesToPaste`) both read it. The only second
copy is the bullet list in `docs/cloud-crew.md`; a test reads that file and fails when its bullets differ from the
list, so a rule cannot be edited in one place and forgotten in the other.

## New rules
Two lines are added to the list (review step, QA step), written for any project with a build step, in neutral
wording. The existing tests that check the block's text get one new expectation each.

## Refresh on update
`planAddNote` already replaces an existing block in place. A new `refreshNoteInFile(path)` in
`personal-notes-files.ts` does nothing when the file is missing or holds no block, rewrites only when the block text
differs, writes a backup first, and reports `"refreshed" | "current" | "absent" | "damaged"`. `connect-cli repair`
(run by `parks-update`) calls it only when this computer's approval file says she connected (the same approval that
guards hook repair, which `disconnect` clears), and prints one line when something changed or was damaged.

## Tests (red first)
- core: the list holds the review and QA lines; docs list equals `rulesToPaste()`.
- hooks: refresh updates an older block in place and leaves outside bytes unchanged; absent -> no file written;
  current -> no write, no backup; damaged -> untouched with a message; not approved -> nothing.
