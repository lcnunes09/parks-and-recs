# Proposal: Suggest a specific teammate when no role fits

## Why

Threads in a project whose work is not software (for example video editing, thumbnails or channel upkeep) are
started as Generalist, or with no role at all, because the shared rules offer only eight roles and say "Generalist
is the answer when no other fits". Nothing tells those threads that they may ask for a new, more specific teammate,
and nothing in the office offers it to the owner. The result seen in the owner's other project: rows marked "Extra
Generalist", "no title and no role" and a role picker that only lists the eight roles.

What already exists, so this change does not repeat it:

| Already specified | Where | What it covers |
| --- | --- | --- |
| Any agent made for the owner is introduced, approved on a Hire card and gets a desk | new-agents-join-office (merged, built) | The route: introduction, card in Needs you, Hire, let go, caps (12 hired, 5 waiting) |
| One specialist per thread, a role tag on every thread, extras when a role is busy, a waiting line | seat-threads-by-role (merged, built) | The eight work roles only; "a hired agent taking work threads by role" was left out of scope |
| A thread with no role, or a word that is not a role, waits on a holding place with a role picker | seat-threads-by-role | The picker offers only the eight roles |
| Generalist for requests that are not specific | seat-threads-by-role | Says nothing about when a new teammate is the better answer |

The gap is the join between them: a thread can recognise that the work needs a specialist that does not exist, but
the rules do not tell it so, the introduction route is described only for standing agents (such as scheduled
tasks), a thread cannot be seated on a hired teammate, and the office has nothing to show for a Generalist row
except the eight-role picker.

## What Changes

- **A rule that gives threads autonomy and a clear recommendation.** The shared rules say: when none of the eight
  roles fits the work, do not settle for Generalist. Propose one specific new teammate (name, job in a few words,
  where it runs, model, project) through the existing introduction step, tell the owner what was proposed, and
  carry on as Generalist until the owner hires it. Generalist stays the answer only for work that is truly unclear.
  The rules block has an 18-line cap, so two existing lines about checks are joined into one to make room, and
  the guide version goes up by one.
- **A suggestion is an ordinary introduction.** The same short introduction (name, job, where it runs, model,
  project) carries one extra word saying it is a suggestion made from a thread of work, with the thread's
  feature topic when there is one. It goes through the same Hire card, the same checks and the same owner approval.
  Nothing is drawn, and no thread moves, before the owner presses Hire.
- **A hired teammate can take threads of its own job.** Once hired, a thread that names that job as its role (for
  example `Thumbnail designer: Weekly cover`) is seated on that teammate, one thread at a time, like any
  specialist. If the teammate is busy the thread waits in the existing "working, no desk yet" way; no extras are
  made of hired teammates.
- **The office suggests a hire for rows that have no fitting teammate.** A row whose role is Generalist from a
  fallback, "no role yet", or a job nobody has been hired for shows, next to the role picker, one more choice:
  **Ask for a specific teammate**. It opens a Hire card already filled with what the office knows (the thread's
  project and plain feature topic) for the owner to complete and approve. The owner may also keep the thread as
  Generalist or pick one of the eight roles, as today.
- **Suggestions are listed in Needs you only as hires.** A suggestion appears in the "New teammates" group, marked
  "Suggested from a thread in <project>". The quiet warnings about a missing title or role stay quiet.

## Out of scope

- Making agents. The office never creates, edits or runs an agent; the owner or a Claude chat does that, as now.
- Reading what a thread is about. The office keeps using only the role, feature, project and title it already
  reads; no message text, no tokens.
- Extras of hired teammates, and a hired teammate working several threads at once.
- Changing the eight roles, the model rule, or the caps on hires.
- Anything in the pull requests that touch the guide's project line and thread rows (they stay independent).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `guide-starting-threads`: the rule and the guide's role section.
- `agent-state`: a hired teammate's job as a role, and the fallback row.
- `office-view`: the "Ask for a specific teammate" choice and the "Suggested" mark on the Hire card.
- `activity-reporter`: a plain job label is read as the role when it is not one of the eight.

## Impact

- The reporter sends one more plain value: a short job label in place of the role word when it is not one of
  the eight. Same checks as the project name. No new data, no tokens, no new dependency.
- The guide version rises by one. Each project pastes the new block once; until then its threads behave as today.
- Cloud reporter republish and `parks-update` after merge, as for the previous guide change.

## Sign-off points

1. **How a thread proposes.** Recommended: through the existing introduction step, as a suggestion the owner
   approves. Alternative: a thread only tells the owner in words and the owner introduces it by hand (nothing new
   to build, but threads keep not doing it).
2. **Hired teammates take threads of their job.** Recommended: yes, one thread at a time, waiting when busy.
   Alternative: a hired specialist stays a standing agent only and threads keep using the eight roles.
3. **What the office does with a "no role" or fallback Generalist row.** Recommended: add "Ask for a specific
   teammate" beside the role picker. Alternative: keep only the picker.
4. **Autonomy level.** Recommended: a thread may propose on its own but never hires; the owner always presses
   Hire. Alternative: the owner pre-approves a kind of hire for a project (not recommended, it weakens the gate).
5. **Rules block room.** Recommended: join the two "checks are green" lines into one. Alternative: drop a rule.
