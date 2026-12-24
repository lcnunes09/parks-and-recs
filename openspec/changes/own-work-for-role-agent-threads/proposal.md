# Proposal: A thread that runs as a team role is read like any other thread

## Why

In a project set up with the guide (for example next-game), several cloud threads of one role (Reviewer) showed up
as a pile of identical rows: the same teammate (Priya) on every row, each warning "Needs fixing: no title", even
after the project's rules and `Project:` line were updated.

The cause is how the office reads a thread that runs *as* a team role. It treats such a thread as that teammate's
own small helper job. That has three effects, all unwanted for a thread the owner opened:

1. **No title, role, work name or project name is read.** Those lines are ignored for it, so the rules the owner
   copied into the project cannot help.
2. **It never gets a seat.** Threads that start as ordinary work get their own teammate, and when the regular
   teammate is busy a temporary teammate with a different name is hired. These threads skip that step, so every one
   of them lands on the one regular teammate.
3. **Each thread becomes its own row on the same person.** The owner has already decided that two rows must not show
   the same teammate name at once; this path breaks that decision without anyone noticing.

A real helper (a teammate another thread hands a small job to) is different and keeps working as today.

## What changes

- **A thread that runs as a team role but is not a helper of another thread is its own work thread.** The office
  reads its title, role, work name and project name lines like any other thread, gives it a seat, and hires a
  temporary teammate with a different name when the regular one is busy.
- **When it states no role itself, its own role label stands in as its role**, so it is never "no role" and a
  stand-in title can be built from it.
- **Real helpers are unchanged**: they still show as the teammate they help with, never as a thread of their own,
  and never take the thread's role or title.
- **Nothing else changes**: no new message to GitHub, no new data sent anywhere, no new setting.

## Out of scope

- Reading a cloud thread's title from the app (separate change, blocked by the app).
- Changing how many temporary teammates can be hired or their names.
- Rows already on screen from before the fix; they leave by the usual quiet time.

## Sign-off points

1. **How to tell a helper from a thread.** Recommended: a helper is a job handed off inside another thread, and
   Claude Code marks those notes with their own helper id; a thread that runs as a role has no such id. Alternative:
   keep treating every role-labelled note as a helper and ask owners to start these threads differently, which leaves
   the gap open.
2. **Role from the label.** Recommended: when the first message has no `Role:` line, the role label counts as the
   role. Alternative: leave the role missing and show "Needs fixing: no role", which warns about something the office
   already knows.
3. **Rows already on screen.** Recommended: let them leave by the usual quiet time. Alternative: a one-time
   clean-up, which adds code for a one-off.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `activity-reporter`: what a note from a thread that runs as a team role carries.
- `office-view`: such a thread gets its own teammate name and a title like any other thread.

## Impact

- The repeated Priya rows become separate threads with distinct names and, where the first message has the lines, real
  titles; otherwise the role stand-in.
- No new requests and no new data sent anywhere.
