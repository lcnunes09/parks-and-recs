# Proposal: Every thread shows its real title, and a missing title is a visible gap

## Why

Some threads still show in the Threads panel as "Untitled thread in <project> · <code>", as a made-up branch name, or
as a one-word label, although the thread has a proper title in the Claude app. This was seen most in threads of a
project that is not the coordinated one, running in cloud environments.

What was found in the code (no change made yet):

- The reporter takes a thread's title from only two places: the title the platform passes with each note
  (`session_title`), and a `Thread title: "..."` line inside the first message. The second exists only in threads
  started from the project chat, whose first message is wrapped in background text. A thread of any other project has
  no such line, and its notes often carry no `session_title`, so it reports no title at all.
- The reporter already reads the thread's own session log once, but only to find the first message, and it stops
  looking as soon as that message was read. A title that the log gets later (the app names a thread after its first
  turn, and a person can rename it) is never picked up.
- When no title arrives, the office falls back to the branch name (when a person chose it) or to "Untitled thread in
  <project> · <code>". These read like normal labels, so nobody notices that something is missing, and the made-up
  branch of a cloud thread or a one-word label looks like a real title.
- The pull request title is not available to the office on purpose: the approved GitHub rule reads only a pull
  request's repository, number, branch, state and time, never its title.

## What Changes

- **More places to find a title, in a fixed order.** The title the platform passes with the note; then the
  `Thread title:` line of the first message; then a title recorded in the thread's own session log (the app's name for
  the thread, newest wins). The first source that gives a plain one-line title is used, and a later better source
  replaces an earlier weaker one.
- **The log is looked at again for a title.** A thread with no title yet looks at its log on later notes until one is
  found, then stops. This is separate from the once-only look for the role.
- **A missing title or role is a visible "needs fixing" warning.** The coordinator already passes each thread's title,
  so the office must read it; when a thread still has no title or no role, its row says which is missing ("Title
  missing", "Role missing", "Title and role missing") and what to do, in the quiet warning style of "Role not chosen".
  A branch name or a one-word label is never shown as if it were a title. Drawn as section 20.4 of the Team Area
  Threads drawing (https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD); the wording follows that drawing.
- **Every part of the panel uses the same title** (rows, line rows, Chat entries, Archive).

## Out of scope

- Reading pull request titles (needs a change to the approved GitHub read rule; offered below as an option).
- Renaming threads from the office.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `activity-reporter`: where a thread's title is read from.
- `office-view`: how a thread with no title is shown.

## Impact

- The reporter reads the session log a few more times per thread (the log's start and its last part, size-capped) on
  your computer or in the cloud environment. Only a plain one-line title of at most 80 characters is sent; the rest of
  the log never leaves. No tokens, no new dependency.
- After merge: run `npm run office:publish-reporter` (cloud environments) and `parks-update` (each computer). Threads
  already running keep the old reporter until their next session starts.

## Sign-off points

- **Wording of the missing-title row.** Recommended: "Title and role missing" (or just one of them) with a quiet warning mark and one line of what to do.
- **Pull request title as a last source.** Recommended: not now. It would let the office read one more field of a
  pull request, which the approved rule forbids; say if you want it proposed separately.
- **Reading the end of the session log** (where the app records a later title). Recommended: yes, size-capped and
  matched to a single plain line only.
