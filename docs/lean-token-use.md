# Lean token use

Every Claude session on a computer spends plan tokens. Most of that spend is the same conversation being read again
on each turn, so the habits below keep conversations small and send routine work to lighter models. They come from
Claude Code's own cost guide ([Manage costs effectively](https://code.claude.com/docs/en/costs)).

## The five habits

These are the last five lines of the standing rules (the list in
[Working with Parks & Recs](working-with-parks-and-recs.md)). The words are the same everywhere.

1. Start each separate task in a new thread. When a thread has finished its task, do not carry on into unrelated work in it.
   Why: Every request re-reads the whole conversation, so a long thread costs more with each turn; a fresh thread starts small.
2. Run every thread on the default model named on the `Default model:` line (if it says none, ask the owner once and record the answer there). Use a lighter model for routine edits, lookups and writing, and a stronger one only for design, review and risky work, and only with the owner's approval; never switch model silently.
   Why: Lighter models cost less per answer, and routine work does not need the strongest one. The owner's model rule still decides which models are approved.
3. Give wide searches, long test runs and long logs to a helper, so only a short summary comes back to the main thread.
   Why: A helper does the reading in its own conversation, so the long output never sits in the main thread being re-read on every turn.
4. Search first, then read only the part of a file you need, not the whole file.
   Why: Reading a whole file puts all of it into the conversation; finding the part first keeps only what is needed.
5. Use low effort for mechanical tasks and keep high effort for planning and hard problems.
   Why: Thinking harder costs more tokens, so keep it for planning and hard problems.

## How they reach every project

- The setup offers the standing rules for your personal instructions; an update refreshes a block that is already
  there (see [Install](install.md)) and says "Refreshed the standing rules (5 lines added)."
- Cloud projects never read personal instructions, so the same lines are in the text the Connections card copies for
  pasting into a cloud project's own instructions.
- This project's checked-in `CLAUDE.md` tells every session here to follow the habits.
- The standing rules hold at most 18 lines in total. A test fails if the list grows past that without a decision.

## What this does not promise

No saving is promised. The habits are instructions Claude follows, not locks, and a session can still ignore them.
Trimming noisy command output and a code-map tool were looked at and left for later changes, each needing its own
approval.

## How to check it

Compare work tokens per finished task in the Tokens tab for a week before and a week after the habits are on. Record
the result here without assuming it will repeat.

- Result after one week: not yet measured.
