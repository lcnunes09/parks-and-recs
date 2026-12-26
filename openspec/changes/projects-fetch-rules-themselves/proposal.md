# Proposal: Projects fetch the office's rules by themselves

## Why

Every project that works with the office needs the same standing rules, today pasted by hand into each cloud
project's instructions. That has three costs:

- **Every rules change means pasting again, everywhere.** The rules block is full (18 lines), the guide version has
  reached 8, and a project that was not re-pasted silently follows old rules.
- **The agent library address is pasted by hand too**, as a separate line, and it must never be copied into pull
  requests or chat. Each paste is a chance to leak it.
- **The office cannot tell** whether a project reads the rules at all, or which version it follows.

The cloud setup already installs the office's small reporter helper in every cloud computer, and that helper already
knows where the relay is and how to talk to it. So the rules can live in one place and be fetched by the thread
itself, with nothing to paste again after the first time.

## What changes

- **A new reporter command, `rules`.** It asks the office relay for the current rules and prints three things: the
  rules, the guide version, and the agent library address. It prints nothing it cannot prove came from the owner's
  office (see signing below).
- **One permanent line to paste, once per project, that never changes.** It says: at the start of every thread run
  that command and follow what it prints; if it is missing or fails, carry on with the fixed rules in this line and
  tell the owner once. The line holds **no address and no key**. It replaces the 18-line block as what a project
  carries, so rules changes reach every project without re-pasting.
- **The safest rules stay in the pasted line itself**, never only in fetched text: never merge, never delete data or
  add a dependency without the owner's sign-off, never include secrets, write in neutral product language, and keep
  every approval gate. A thread that ignores or is tricked out of the fetched text still keeps these.
- **The rules are signed.** The owner's office signs the rules with the same key that already protects the reporter's
  own updates. The command checks the signature with the matching public key it already holds and prints nothing if
  the check fails. A relay that is tampered with, or any other writer, cannot hand a thread new rules.
- **If the fetch fails the thread carries on.** It works with the fixed rules in the pasted line, says once, in one
  sentence, that the office rules could not be read, and never stops the work.
- **The office shows who is current.** Each project on Connections shows "Reading rules v9" (current), "Rules v7, 2
  behind" or "Not read yet". A thread's row says so quietly only when its project is behind. What the office learns
  is only the project name and the rules version the command read.
- **Projects with a repository can carry the line themselves.** Connections offers a ready request that any thread of
  that project can act on: open a pull request adding a short Parks & Recs section with the line to the
  repository's own instructions file. The owner merges it; a thread never merges. Rules still never include the
  address or the key.
- **The guide moves to version 9.** The public guide describes the one line and what the command does; the block that
  is fetched is the same single list of rules as today, so the guide, the computer's copy and the fetched text can
  never disagree.

## What still needs one human click (and cannot be removed)

- **Paste the one line once** into each cloud project that has no repository (never again after that).
- **Paste the one line once** into each existing cloud project to replace the old 18-line block (or merge the
  pull request below for projects with a repository).
- **Merge the pull request** that adds the line to a repository's instructions file (one per repository project).
- **Release, then `parks-update`.** Nothing reaches the relay or the cloud reporter before the owner publishes a
  release and updates (the reporter is republished as part of the update).
- **If a cloud environment blocks the relay's address**, allow it once in that environment's network setting. This is
  checked first (task 1.1); if it cannot be done, that environment keeps the old pasted block.

## Does this need a release? Yes, one.

New relay routes, a new reporter command (republished to the cloud on update), a guide version change and a
Connections change. Until the release, nothing about threads changes.

## Out of scope

- Writing rules into a running thread (the platform does not allow it; the thread chooses to run the command).
- Editing a project's own instructions box from the office. No tool allows it, so nothing here assumes it.
- The release connection ("connect Rosa") steps and the plain-words refusal reasons. Those are a separate, later change.
- A first-run check of the shared agent library from another project's environment beyond what task 1.1 records
  (the library work keeps its own open check).
- A drawing or any screen code. A UX drawing follows once the owner approves this spec.
- Changing any rule's wording. The fetched rules are today's rules, unchanged; only where they live changes.

## Capabilities

### Modified Capabilities
- `guide-starting-threads`: the one permanent line, what stays fixed in it, guide version 9.
- `activity-reporter`: the rules command, the check, the fallback, what it reports.
- `office-server`: signing, keeping and serving the rules.
- `office-view`: version shown on Connections and, when behind, on rows; the repository request.

## Impact

- No model tokens by the office. One small command per thread start; its output costs the thread about the same
  context as the block it replaces (kept at today's 18-line limit).
- No new dependency (signing already uses Node's own cryptography).
- Existing cloud projects keep working on their pasted block until the owner swaps it for the line.

## Sign-off points

1. **Local computers.** Recommended: keep writing the full rules block into the computer's own personal
   instructions (it works offline and costs no fetch); only cloud projects use the line. Alternative: the line
   everywhere.
2. **Who may read the rules.** Recommended: the rules route needs the same access the reporter already uses for the
   relay, because the fetched text carries the library address. Alternative: public rules text without the address,
   with the address fetched separately.
3. **Cap on the fetched rules.** Recommended: keep today's 18-line cap. Alternative: lift it now that the text is
   fetched (costs more context in every thread).
4. **How the repository line gets added.** Recommended: Connections offers a request the owner copies into any
   thread of that project; the thread opens the pull request. Alternative: a thread that sees the line missing offers
   it by itself.
5. **Where "behind" shows.** Recommended: Connections always; a thread's row only when behind. Alternative:
   Connections only.
6. **A failed read.** Recommended: the thread says so once and carries on with the fixed rules, as written above.
   Alternative: the thread stops and asks.
