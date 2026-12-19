# Design

- `publishSigned` reads the note online; when it already names this checksum (and no new key was made), it returns
  `unchanged: true` without any PUT, so the number does not move.
- `describePublish` (hooks) is a pure function from the facts to the closing text.
- "Shown before" is the existing `line` in `cloud-sync.json`; the command writes it only after printing the line.
  It is the same meaning `sync-cloud` already gives it ("last shown to be pasted").
- `missingShellCommandHint` (updater) looks for a `parks-update()` function in the usual shell settings files and
  says nothing when none can be read.
- Does not overlap connect-every-project or find-thread-role-reliably.
