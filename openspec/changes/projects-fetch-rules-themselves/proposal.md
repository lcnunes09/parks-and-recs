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
- **The line is placed automatically wherever it can be.** Every cloud environment already runs the office's setup
  when it starts, and that setup already installs the reporter. It now also writes the permanent line into the
  instructions file of that cloud computer itself, so every thread in that environment, in any project, with or
  without a repository, reads it with nothing pasted. (Whether cloud threads load that file is checked first,
  task 1.1.)
- **Repositories can carry the line too, without being asked.** When the rules command runs in a project whose
  repository's own instructions file lacks the line, it tells that thread to open one small pull request adding a
  short Parks & Recs section, and nothing more. The thread never merges it. This is the backup that keeps the line
  even if the environment is rebuilt, and the way a project that is also used outside the cloud gets it.
- **The guide moves to version 9.** The public guide describes the one line and what the command does; the block that
  is fetched is the same single list of rules as today, so the guide, the computer's copy and the fetched text can
  never disagree.

## The one step that stays human

- **Projects with no repository:** add the office's cloud setup line to the project's cloud environment, once. This
  is the same line that lets the office see that environment at all, so an environment already showing in the office
  has nothing left to do. No project instructions are pasted, ever, and nothing needs repeating when rules change.
- **If cloud threads turn out not to load the cloud computer's own instructions file** (checked first, task 1.1), the
  single step becomes: paste the one permanent line into that project's instructions, once. Nothing else changes.
- **Projects with a repository** need no step at all for the rules to work. Merging the optional pull request is
  the owner's usual merge (a thread never merges); the rules work without it.
- **Always, after this ships:** publish a release and run `parks-update`, which republishes the relay and reporter.
  This is how every office update already works, not a new step.
- **If an environment blocks the relay's address**, it is allowed once in that environment's network setting. The
  first check tells us whether any environment needs this.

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
4. **How the line is placed.** Recommended: automatically by the cloud setup, with an automatic pull request as the
   backup for repositories (the owner merges). Alternative: only by the owner pasting it (more steps, nothing to trust).
5. **Where "behind" shows.** Recommended: Connections always; a thread's row only when behind. Alternative:
   Connections only.
6. **A failed read.** Recommended: the thread says so once and carries on with the fixed rules, as written above.
   Alternative: the thread stops and asks.
