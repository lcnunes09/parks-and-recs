## Why

Threads in other projects name their quick fixes in a few spellings ("Quick fix:", "Quick-fix:", "Quickfix:", in any
capitals). Only the first spelling was read as a role tag, so a thread titled with another spelling showed as "Role
not chosen" even though its tag said exactly what it was.

## What Changes

- A role tag at the start of a thread's title, or on its `Role:` line, is read with capitals, extra spaces and hyphens
  ignored, so "Quick-fix", "Quickfix" and "QUICK FIX" all mean the quick fix role.
- The same reading is used by the office and by the reporter, from one shared list of tags. The list itself does not
  change: still the eight roles.
- A quick fix thread is the Builder's thread on the short Build, Review and Ship chain, and its row shows the title
  without the tag.

## Impact

- Small, additive: no new role, no new setting, no new data leaves the computer.
