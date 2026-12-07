# Proposal: Name the ask in Needs you

## Why

When something waits for the owner, the office tells her that an agent needs her, but not which thread to open
or what to do there. With several threads going at once (some in cloud projects, some in terminals, some in the
desktop app), she has to open each one to find the one that is stuck. This is slow and easy to get wrong, and it
is the exact moment the office is meant to save her time.

The office already knows more than it shows. It knows when an agent is stopped for permission, when it asked a
question and ended its turn, when it opened a pull request, when a pipeline stage waits for her tap, and (for
cloud threads) the address of the thread. It does not put these together into one clear line per entry.

This costs **0 tokens**: it only re-uses what the office already receives.

## What Changes

- **Every Needs you and For you entry says four things, in this order:**
  1. **Which thread**: the thread's own title when the office has it, otherwise the project, the teammate and
     where it runs ("Parks & Recs, in your terminal"). Never a made-up title.
  2. **What kind of ask it is**, as one short label and a matching icon and colour, so it reads at a glance:
     **Allow this action**, **Answer this question**, **Needs you** (Claude Code asked for you without
     saying why), **Approve this stage**, **Look at this pull request**, **Read the reply**.
  3. **One plain line on what to do**, for example "Press Approve here, or answer in your terminal" or "Open the
     thread and answer the card".
  4. **One button that goes to the exact place** to act: the pull request, the thread, or (when answering from
     the office is on) the Approve and Deny buttons right in the entry.
- **The one blocking work comes first.** Entries are ordered by how much they hold up work, then by how long they
  have waited: an agent stopped mid-task for permission, then an agent that asked a question, then a stage
  waiting for your approval, then everything that is only a reply or something to look at. The N key and the
  tab count follow the same order.
- **Honest about what is unknown.** When the office cannot know something, the entry says so in plain words
  instead of guessing (see "What the office can and cannot know" below). It never says "Merge this PR": it does
  not know whether a pull request is ready or green.
- Works for any agent and any project, in code or not, local or cloud.

## What the office can and cannot know today

| It knows (from events it already receives)                            | So an entry can say                              |
| --------------------------------------------------------------------- | ------------------------------------------------ |
| The session's name, project and where it runs                         | Which thread (when the thread was named)         |
| A cloud thread's address                                              | A button straight to that thread                 |
| An agent stopped for permission (and, if switched on, what it wants)  | "Allow this action" (Approve/Deny in the entry)  |
| An asking step was used and the turn ended                            | "Answer this question" in that thread            |
| Claude Code asked for you, with no reason attached                    | "Needs you", and where the session runs          |
| A pipeline stage waits for your tap                                   | "Approve this stage"                             |
| A pull request was opened (spec: show-me-opens-pr-or-thread)          | "Look at this pull request" and its link         |
| The turn ended with a reply                                           | "Read the reply"                                 |

| It cannot know                                                       | What the entry does instead                      |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| What the question or reply says (message text never leaves a session) | Names the kind of ask, not its content           |
| Whether a pull request is green, reviewed or ready to merge          | Says "Look at", never "Merge"                    |
| Which card or message inside a thread is the open one                | Opens the thread; the latest message is the ask  |
| The address of a terminal, desktop app or editor session             | Says where it runs ("In your terminal")          |
| Why Claude Code asked for you when it gave no reason                 | Says "Needs you" and where to look               |
| The title of a thread that was never named                           | Shows project, teammate and place, no invented title |

## Out of scope

- Reading message text, or guessing a question from a sentence that ends with a question mark.
- Following a pull request after it opens (checks, reviews, merging). A later proposal can add it; it needs the
  office to read GitHub, which is a separate privacy and security decision.
- Letting an agent write its own "what I need from you" line for the office. This would close the biggest gap
  (what the ask is) but is new content leaving the session; it needs its own proposal and the owner's say.
- Changing how threads are started or named (a coordinator step), though a clearly named thread makes this
  better.
- Which teammate a thread shows as, and answering questions from the office.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: Needs you entries name the thread, the kind of ask, what to do and where, and are ordered by
  how much they block.
- `for-you`: For you entries use the same four-part shape, and the same labels.

## Impact

- Screens: the Needs you and For you entries get a title line, a kind label with icon, one action line and the
  button. The approved prototype is updated first (UX designer) and the build matches it.
- Order of Needs you changes from "longest first" to "most blocking first, then longest". The jump key and tab
  count use the same order.
- No new information leaves any session. It builds on the existing events and on the related, not yet merged
  changes `show-questions-in-needs-you` (merged), `answer-from-office` and `show-me-opens-pr-or-thread`; where
  those are not in place, the entry shows the next-best honest wording.

## Sign-off points

- The six kind labels and their wording, and the blocking order.
- Whether a pull request opened this turn counts as "Look at this pull request" (the office knows it was
  opened, not that it is ready).
- That the office never claims more than it knows, even when that leaves a plain "Needs you" for some asks.
- Whether to follow this with a separate proposal for an agent-written ask line (the only way to say what a
  question is about).
