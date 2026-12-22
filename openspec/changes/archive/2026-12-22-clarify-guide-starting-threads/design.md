# Design

## Context

See proposal.md. The shared rules live once in `packages/core/src/guide/rules.ts`; the computer's block, the
Connections card's cloud text and the guide's copy block follow it and a test keeps them equal. The list is capped at
18 lines and holds 18 today, so this change rewrites line one and adds no line. The role list and rules for reading it
are in `docs/thread-seating.md`; the guide keeps the version a cloud project can reach.

How the office reads a thread's role, in order: the two lines at the start of the first message; a neighbouring
`Role:` and `Feature:` pair anywhere in the first message; the role tag at the start of the title the app passes or the
`Thread title:` line. A thread started from the owner's own message has that message as its first prompt, so only the
title route is left to it.

## Decisions

1. **One line, same place.** Line one of the rules stays the "starting a thread" line. Exact words:
   "Start every thread with its role. Begin its title with the role and a colon (`Spec writer`, `UX designer`,
   `Builder`, `Quick fix`, `Reviewer`, `QA tester`, `Release keeper` or `Generalist`, which is the answer when no other
   fits), for example `Builder: Fix export`, and put the two lines `Role: <role>` and `Feature: <topic or none>` at the
   very top of the instructions you write for it. A thread started straight from the owner's message has no
   instructions to write, so its title must carry the role."
2. **Detail in the guide.** The table of roles and when to use each lives in the guide, where a link already points.
   The rule only names the roles, because a cloud project that reads only the block must know they exist.
3. **Title always, lines when you can.** The title tag is the one route every thread has; the lines are the most
   reliable route when the starter writes the instructions. The guide says both and why, so neither is dropped.
4. **Role descriptions.** One line each, in product words: Spec writer (turns an idea into a spec and waits for the
   owner's approval), UX designer (draws screens before they are built and checks them after), Builder (writes the
   approved change test first), Quick fix (a small well-understood fix, short chain), Reviewer (checks a change
   against its spec before the owner sees it), QA tester (tests the main branch before a release and after merges the
   owner tests by hand), Release keeper (closes finished specs, writes notes, asks for a release; never publishes),
   Generalist (unclear or mixed work; works out the job, hands on, does not do later phases).
5. **Version.** `GUIDE_VERSION` goes from 3 to 4. Entry (add: a model line and a project name section): "The first shared rule lists the roles, says Generalist is the
   answer when unsure and says a thread started from the owner's message relies on its title tag. The guide's Starting
   a thread section gains a role table." Project does: replace the block once the owner agrees.
6. **Project name.** The office takes the project name from the repository's own name. The guide says so, says work
   with no repository appears as "Other work", and says the owner renames it in the office's Projects tab (names use
   letters, numbers, spaces and `. _ : -`, up to 40 characters, and are unique). A `Project:` line is a code change
   and is proposed separately.
7. **Default model.** The owner's default lives in the team list (`defaults.model` in `team/roster.yaml`) for the
   computer's office, and in the copy-this block as one fill-in line, `Default model: <the owner's choice>`, for every
   other project, so a cloud thread that reads only the block still sees it. The line sits beside "Differences kept
   on purpose", outside the 18-line rule list. The model rule becomes: "Run every thread on the default model named on the
   `Default model:` line (if it says none, ask the owner once and record the answer there). Use a lighter model for
   routine edits, lookups and writing, and a stronger one only for design, review and risky work, and only with the
   owner's approval; never switch model silently." It replaces the existing model rule, so the count stays at 18.
8. **Unchanged.** Review after every build, QA before release, Conventional Commits, check subscription and neutral
   wording already read clearly in the block; this change does not touch them.
