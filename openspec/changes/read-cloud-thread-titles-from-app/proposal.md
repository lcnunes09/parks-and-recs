# Proposal: Read a cloud thread's title from the app

## Why

Threads of a cloud project (one that is not started from the project chat) still show "Needs fixing: no title" or
"no title and no role" in the Threads panel, although each has a proper title in the Claude app. A role tag at the
start of that title would also seat the thread under the right teammate, so the missing title costs two things.

What a trace of a real cloud thread found (2026-12-23):

- The thread's own session log holds no title entry at all. The previous change (`show-real-thread-titles`) counted on
  one, so its third source never fires for cloud threads.
- The notes the office hears carry no title for these threads, and the `Thread title:` line exists only in threads
  started from the project chat, whose first message is wrapped in background text.
- The app does keep the title: the thread's own agent can read it from the app's record of the thread. The reporter,
  which is a small background program and not the agent, has not been shown a way to ask for it.
- A thread started straight from the owner's message has no instructions to write, so no rule can put a title line
  into it. For these threads only the app's record can supply a title.

## What Changes

- **Ask the app for the title.** When a cloud thread has no title yet, the reporter asks the app for the title of
  that one thread, using only the thread's own identity the cloud environment already gives it. The title is shortened
  to one plain line, like every other title source, and nothing else of the answer is kept or sent. It is tried again
  on later notes only until a title is found, and again when the app's name changes (a rename).
- **Say plainly when it cannot be reached.** If the app does not answer, or does not allow the reporter to ask, the
  office behaves as it does today: the row says "Needs fixing: no title" and nothing is invented. The reporter does not
  keep retrying on every note, never delays or blocks the notes it already sends, and the failure is written once to
  the reporter's own local log (never to the office) so it can be diagnosed.
- **First step is a read-only check.** Whether this works, and with which credentials, is not yet verified from
  inside a reporter (see design.md). The build starts with one check in a real cloud thread and records the answer
  in the design before any reader is written. If the answer is no, the owner chooses among the options below.
- **Interim fallback in the rules.** The shared rules gain one fact in the starting-a-thread line: when a starter
  writes a thread's instructions, it also puts a line `Thread title: "<the title>"` beside `Role:` and `Feature:`.
  The reporter already reads that line, so this works today with no code change. Guide version goes up by one, on
  top of the project-name rule of the open change `report-project-name-for-every-thread`.
- **The gap, stated.** A thread started from the owner's message cannot carry that line, so until the app can be
  read it keeps the warning. The guide says so and says to start such a thread with its role as the first words
  of its title (already the rule), which the app records.

## Out of scope

- Local (non-cloud) sessions: their title route is unchanged.
- Reading pull request titles, thread text, or anything of the app's answer other than the one-line title.
- The `Project:` line and its warning (open change `report-project-name-for-every-thread`); this change adds the
  title line to that same rule and does not repeat it.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `activity-reporter`: a fourth title source, the app's record, and what happens when it is out of reach.
- `guide-starting-threads`: the title line and the owner's-message gap.

## Impact

- One small request per cloud thread, a few at most while a title is missing, from the cloud environment to the app
  the thread already talks to. No tokens, no new dependency, nothing new on the owner's computer.
- After merge and build: `npm run office:publish-reporter` (cloud) and `parks-update`; the owner replaces the rules
  block in each cloud project (guide version).

## Sign-off points

Each has a recommendation; the owner decides.

1. **Source of the app's title.** (a) The reporter asks the app with the thread's own credentials, no new secret;
   works only if the check passes. (b) The relay or office asks, using a key the owner stores once; new secret with
   wider reach. (c) Neither: keep the warning and rely on the title line. **Recommend (a)**, then (c) if the check
   fails; (b) only on the owner's say, because a stored key could read every thread.
2. **Interim title line in the rules.** **Recommend yes.** It is one clause in an existing rule, the cap of 18 lines
   is kept, and it helps every thread whose starter writes instructions.
3. **Thread started from the owner's message.** **Recommend** leaving the warning until (a) works, and telling in the
   guide to start these with the role as the first words of the title. Alternative: a thread renames itself with the
   role tag on its first turn (only helps once the app can be read).
4. **How often to ask.** Recommend: up to 3 tries per thread until a title is found, then once on each later Stop
   (renames), with a 2-second wait each time.
