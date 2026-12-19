# Proposal: Every project joins the office on its own

## Why

On 2026-12-19 the owner noticed that work in her other projects (for example a news-card change in a hub project)
did not show in the office at all, and its title carried no role. She does not want to remember a step for each
chat or each project: the Parks & Recs setup should cover everything, once.

Most of the machinery already exists. The connect command writes to her personal Claude settings (every project on
that computer reads them), the cloud setup line covers a whole cloud environment, and the helpers are shared
globally. So the gap is not "one more place to configure". It is four smaller things that make the existing
once-only setup leak:

1. **Nothing checks it.** If one computer, one app or one cloud environment was never connected, the office stays
   silent, and a silent office looks exactly like "no work happening". She only finds out by noticing a missing
   character.
2. **Some places are not reached by the computer-wide setting.** The Claude desktop app on Windows may read its own
   Windows settings, not the Ubuntu ones the office writes to; a cloud environment other than Default has never
   had the setup line; a project can switch hooks off. Each needs its own check (see design).
3. **A thread with no role is parked as "no role yet".** Threads she types herself, or that another project's
   chat starts, never carry a role tag. The panel marks them, but they sit on a holding place that reads as a
   mistake.
4. **Starters must remember the role.** The open change `find-thread-role-reliably` fixes how the office reads the role
   when it is given. It cannot help a thread that was never given one.

## What Changes

- **One setup, owned by Parks & Recs, run once per computer.** The existing setup command stays the single place.
  It is extended to connect every way Claude runs on that computer (the terminal and, on Windows with Ubuntu, the
  Windows desktop app), and `parks-update` quietly re-checks and repairs the connection every time it runs, so a
  computer never silently falls out of the office.
- **One pasted line per cloud environment, shown with the exact environment.** The same signed setup line, pasted
  once into each cloud environment she uses. The office lists her environments and says which are connected.
- **Threads without a role become Generalist work, not a mistake.** A thread with no role is seated as a
  Generalist (an extra Generalist when Sam is busy) and shown as "Role not chosen", with one tap per role on its
  row. Choosing a role keeps the thread, moves it to that teammate, and is remembered. It is never silent and never
  guessed from the project, branch or title words.
- **The office says plainly what is not connected.** A "Connections" card in the Control tower lists this computer,
  each Claude app on it, the project folders its own session records show that never reported, and each cloud
  environment she names, with when each last reported. Every unconnected row has a short fix she can copy with
  one tap. The card never raises the Needs you count: a missing connection is housekeeping, not a request.
- **Optional note for threads Claude starts.** The setup command can offer, asking first, to add a short note to
  her personal Claude instructions telling sessions to start any thread they create with its role. It is the only
  way the role reaches threads started by Claude in a project the office does not know about.

## Out of scope

- Reading the role from the branch, project or title words (the owner's rule, unchanged).
- Making a single Claude **account** setting. None exists; see "What is not possible".
- Reading threads from Claude's servers. The office only follows what its reporters send; it cannot list threads
  that never reported.
- Changing how the role lines or title tags are read (`find-thread-role-reliably`), or the roles and teammates.
- Other people's computers, and projects on a computer where nobody has run the setup.

## What is not possible

- There is **no Claude account-level hook setting**. Hooks live in a computer's user settings, in a project's own
  settings, or in a cloud environment's setup script. So "once" means once per computer and once per cloud
  environment, plus nothing per project or chat.
- The office **cannot discover a cloud environment it has never heard from**. She names her environments once; it
  then warns when a named one is silent.
- A cloud thread's role cannot be known if nobody writes it. The Generalist default plus one tap is the honest
  answer.

## What the owner does once

1. On each computer: run the setup command once (it asks nothing new if the computer is already set up).
2. In each cloud environment she uses: paste the signed setup line once (the same line for all of them).
3. Name her cloud environments once in the office so silence can be noticed.
4. Optional: say yes to the personal-instructions note.

After that, new projects and new chats need nothing.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `activity-reporter`: the computer-wide setup also covers the Windows desktop app and is re-checked on every update.
- `cloud-crew`: every cloud environment is listed, and a named one that goes silent is called out with its fix.
- `agent-state`: a thread with no role is seated as a Generalist and flagged "Role not chosen".
- `office-view`: a Connections card lists what is and is not connected, with a copyable fix.

## Impact

- The setup and update commands, the reporter, the office's Control tower, the Threads panel row wording, and
  `docs/cloud-crew.md`, `docs/install.md` and `docs/thread-seating.md`.
- Builds on `one-teammate-per-thread`, `seat-threads-by-role` and `find-thread-role-reliably`; replaces only the
  "holding place on Sam" wording of the second.
- No new dependency. 0 tokens. After merge: `parks-update` on each computer, and the cloud line pasted once per
  environment that does not have it.

## Sign-off points

- **Reading only the names and times of this computer's own Claude session folders** to spot projects that never
  reported. Nothing from inside them is read for this, and nothing leaves the computer. Recommended: yes.
- **`parks-update` repairing the connection on its own** (with a backup, as the connect command does today).
  Recommended: yes; it is what removes the "remember it" step.
- **The Generalist default** replacing the "held on Sam, no role yet" wording.
- **The optional personal-instructions note.** Off unless she says yes during setup.
- **Silence limit for a named cloud environment:** 3 days. Her call.
