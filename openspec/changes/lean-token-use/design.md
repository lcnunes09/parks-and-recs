# Design

## Context

See proposal.md for why. The rail already exists (the change `connect-every-project`): the setup command can add a
marked block of standing rules to the personal instructions file, once, with a backup, removable by disconnect. The
rules live once in the core package and three places copy them: the block, the Connections card's cloud text and the
cloud guide, with a test that keeps them equal. Adding a rule to that one list therefore reaches every project on the
computer. Two gaps: the connect command skips the question when a block is already in the file, so an existing block
never learns new words; and project-level instructions are the only place a cloud thread of this project reliably
reads.

Claude Code's cost guide ([Manage costs effectively](https://code.claude.com/docs/en/costs)) is the source of the
habits: clear between tasks, pick the model to fit the job (a lighter one for helpers), keep verbose work in helpers,
lower effort for simple work, and give specific prompts. It also says long sessions climb because the whole
conversation is re-read on every request, which matches the office's own "Re-read from cache" number.

## Goals / Non-Goals

**Goals:** one list of habits, delivered through the existing rail; an existing owner is asked before her block
changes; one explanation page; no new moving parts.

**Non-Goals:** enforcing the habits with hooks or deny lists; trimming command output; the code-map pilot (Google's
SpannerCG, which needs a Spanner database); new counters in the office; editing other projects' files.

## Decisions

1. **Extend the existing list, no new mechanism.** Append five lines to the standing rules in core. The block, card
   and cloud paste text follow automatically, and the existing equality test is widened to cover the new lines.
   _Alternative:_ a second block just for tokens. Rejected: two markers, two questions, two removals for one idea.
2. **Ask again when the block is out of date.** `planAddNote` already knows how to bring a block up to date in place.
   The connect command (and the update's repair step, which only touches things the owner approved before) compares
   the block with the current text. When they differ it prints the new lines and asks "Update the standing rules?
   [y/N]". _Why:_ the owner approved the old words, not these. _Alternative:_ replace silently. Rejected: it changes
   text that is read by every session, without asking.
3. **Five lines, not more.** The block is read at the start of every session in every project, so each line costs
   tokens everywhere (cheaply, because it is cached). Five short lines are the habits the cost guide backs and a
   session can act on. Compaction notes and plan-first stay out: plan-first is already the spec-first rule.
4. **Habit 2 names "approved" models.** The office already has a model house rule and an approval step. The habit
   must never nudge a session toward a model the owner has not approved, so it says "the owner has approved".
5. **One explanation page, one source of the words.** The page quotes the five lines from the core list (a test
   compares them) and adds the why. The project's instructions get one line pointing at it, rather than repeating the
   habits (they are read in every turn; the page is read when needed).
6. **Measure with what exists.** The owner compares work tokens per finished task from the Tokens tab for a week before
   and after. No new counters.
7. **No deny lists or output filters in this slice.** The cost guide does not claim savings for deny lists, and a
   naive output filter that ends a command with `| tail` hides the command's own failure status unless it keeps the
   failing status (pipefail). That deserves its own change and test.

## Risks / Trade-offs

- Habits are ignored → the owner's check shows no saving, and nothing was lost but a few cached lines.
- The block grows every session's starting context → capped at five lines; a test fails if the list grows past a
  small limit without a decision.
- A session reads habit 3 as "always start a helper" → the wording says wide searches, long runs and long logs only.
- Cloud threads of other projects get nothing until the text is pasted → stated plainly in the page and on the card,
  as today.

## Security

Text only. Nothing new is sent anywhere, no secret is read, the file is changed only after a yes, a backup is kept,
and only the marked block is touched. A damaged block is never rewritten.

## How it is tested

- Unit tests (temporary home folder, no real files): the list holds the five lines exactly; the block, card text and
  cloud guide match it; the update decision for "missing", "out of date", "current" and "damaged"; yes, no and
  already-current outcomes leave one block and other lines intact.
- One end-to-end test per this spec: run the connect command against a temporary home with an out-of-date block,
  answer yes, then run it again and see no question. The unit tests fall under the repository's coverage floor.
