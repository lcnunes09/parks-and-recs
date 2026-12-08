# Design: one specialist per thread, a feature as a chain of threads

## Context

- `seatThreads` (core, pure) seats each session from its start, end and one sticky `kind`. An unknown kind goes to
  the first free teammate of `claudePool`. Cloud threads sit on generic `claude/...` branches, so most have no kind.
- The reporter already sends `session_title` (stored as `sessionName`). Nothing new has to leave a computer.
- `KIND_TO_STAGE` maps branch kinds to pipeline stages; feature rows are built from per-session sightings that
  carry the teammate. The feature name is the branch topic (`session.feature`).
- The team list (`team/roster.yaml`) already allows a `model:` per agent, and a gate flags models above the default.

## Decisions

1. **The role is a leading tag in the thread title.** `roleOfTitle(title)` reads `<Role>:` at the start of the
   title, case-insensitively, against a closed table `ROLE_TAGS` (data, not branches: Open/Closed). Examples:
   `Builder: Fix export`, `Quick fix: typo on the Team panel`, `QA tester: Check the board`. The table maps each tag
   to a teammate id: Spec writer → `spec-writer`, UX designer → `ux-designer`, Builder and Quick fix → `builder`,
   Reviewer → `reviewer`, QA tester → `qa-tester`, Release keeper → `release-keeper`, Generalist → `generalist`.
   `Quick fix` also sets `quick: true` (the chain and the model). The title is already sent and already
   allow-listed (one line, length-limited, rules drop secret-looking text), so the privacy rules are unchanged. A
   title with no tag, or a tag not in the table, gives no role.
   - *Why the title and not a new field:* a new field needs the platform's start-thread step to carry it, which this
     repo does not control. A title always arrives, from every starter. A dedicated field can replace the tag
     later without changing the rest.
2. **Branch kind and title verbs no longer choose a teammate.** The first draft guessed from them; that is dropped.
   The branch is still read for the feature name and for the pipeline stage of a thread with no role.
3. **One seat per thread.** `SeatingInput` carries `skill` (a teammate id, from the role) instead of a kind and a
   phase list. The segments and `before` list from the first draft are not built. `Seat` is one teammate (or one
   extra, with the skill it was hired for).
4. **No role.** `roleOfTitle` returns nothing; the thread is seated from the unknown-work list (Sam, then extras) as
   a holding place so real work is never hidden, and carries `roleMissing: true` into its display state. The
   "no role yet" row and its role choice are a screen, built after the owner approves
   them on the prototype (task 4.1). The owner's choice is stored by the server as an override for that session id
   and read like a role from the title (the title wins when both exist, so a starter's word is never overridden by
   an old tap). Only the allow-listed role ids can be stored.
5. **Hire, limit, queue (kept from the first draft, now shared across projects).** A thread's skill is its teammate
   id. Seating: the free teammate with that skill, else a hire while fewer than `max_extras` (default 4) extras are
   held *in total*, else the thread is queued and re-tried when a holder with that skill, or any extra, releases,
   first come first served by arrival time, then session id and key, so every computer agrees. Nothing in the
   queue or the limit looks at the project, so two projects compete fairly by arrival. The waiting entry carries its
   project, so the row can print "Waiting N min for a Builder" with its project. The queue is not stored; it is recomputed
   from the notes like every other seat. Why hire first: the office follows work and cannot hold it, so the thread is
   already running; a queued thread is shown as running and waiting.
   - *Default limit with several projects:* the limit is one number shared by every project and role. Four fits one
     or two projects. With three or more running together a higher number (6) is likely right. It is one line in
     the team list, so it is changed when a real bottleneck shows, not guessed now. A per-project share is the
     next step only if one project starves another, which first come first served avoids in the common case.
6. **Pipeline stage from the role.** When a thread has a role, its stage is the role's: UX designer → design; Spec
   writer → spec; Builder and Quick fix → build; Reviewer → review; QA tester → qa; Release keeper → ship;
   Generalist → none. `STAGES` grows from four to six (`design`, `spec`, `build`, `review`, `qa`, `ship`); a
   feature's view lists only the stages its chain has (a quick fix: build, review, ship, drawn as three steps).
   This stops a reviewer's thread, which works on the builder's branch, from counting as build work. A thread with
   no role keeps the old branch-kind stage. Feature identity is still the branch topic and `session.feature`; the
   starter names the branch `<type>/<topic>` for every thread of the feature. Approvals stay owner taps.
7. **Models per role.** `team/roster.yaml` sets `model:` per agent: `release-keeper` gets the cheapest model; a
   top-level `quick_fix_model` names the model for Quick fix threads (the starter reads it when it starts one). The
   helper definitions' own `model` lines match the roster, as the existing check requires. The office shows the
   model each thread reports; the existing gate flags any model above the default.
8. **The chain and the hand-off note are written rules, not code.** `docs/thread-seating.md` holds both chains,
   the hand-off note (role next, feature, where the result is) and the starter's rule. A short line goes into the
   instructions of every agent that can start a thread, and into `CLAUDE.md`. The office never starts a thread;
   the later GitHub spec makes it warn when a phase is done and nobody has the next.
9. **Same history, same picture.** Everything is recomputed from the notes; no stored seats, except the owner's
   role choice for a thread with no role. The tests pin determinism in any arrival order.
10. **Any project.** The seating functions take no project, path or repository input: only the session's start,
    end, role and tool. The tests run the same scenarios across several unrelated project names, with no branch
    and on a generic cloud branch.

## The rows and the panel

- **A row = a feature, or a loose thread.** `featuresFrom` already joins threads by project and feature name. A
  thread with no feature becomes a one-step row keyed on its session (never a feature, never later stages).
- **Holder of the current step.** The row's face, role and model come from the active thread of the current stage.
  When no thread of the next stage is active (the earlier one closed), the row carries `waitingFor: <role>` and the
  panel prints "Waiting N min for a <Role>". Closed threads leave the list; their steps stay on the row.
- **Trail.** `steps[]` carries the stage, the teammate and the model of the thread that did it, newest model wins.
  The model of a finished thread comes from its last note (`model` on the session).
- **Approval.** A step's approval is an owner tap (stored today) or its pull request's `merged` state once
  `read-pr-state-for-phases` exists. An Approve button shows only on a step with no pull request, where the office can record the owner's approval; a step with a pull request never has one, and where the office cannot record it the row links to the thread. The screen itself is owned by `approve-a-step-with-no-pull-request` (PR 253).
- **The panel itself** (wordings, order, filter, folding, phone) is owned by `name-the-ask-in-needs-you`; the row
  links by `show-me-links`. This change only supplies each row's data. The quick-fix track (build, review) shows
  only its own three steps, as the panel change draws it.
- **Free teammates** are roster members with no thread, shown with their portrait. The Teammates view is a second
  table on the Board from the same derived state; hired extras show their role ("Builder, extra").

## The Generalist

`Generalist:` is a role tag like the others, seated on Sam, then extra generalists. `thread_order` (the unknown-work
list) is no longer used to pick a teammate for a thread; it stays in the team list only as the holding place for a
thread with no role (decision 4). The Generalist's hand-off note is the same note every phase writes (role next,
feature, where the result is), plus what it found. The starter that receives it starts the next thread. A
Generalist thread never gets a feature stage of its own (decision 6).

## What a starter does

Start every thread with its role as the first word of the title and name its branch `<type>/<topic>`. When a phase
ends, write the hand-off note. Do not rename a thread.

## Security

No new data leaves a computer: one of eight fixed words, in a title that is already sent. The owner's role choice is
stored only as an allow-listed id. No descriptions or free text reach the office.

## Risks

- A starter forgets the tag: the thread shows "no role yet" and costs the owner one tap. The written rule and the
  instructions of the agents that start threads reduce this; a platform field would remove it.
- A thread started by hand has a platform-made title and always needs a tap. That is the intended trade.
- More extras on busy days (strict roles). Extras cost no tokens.
- The first release shows the prototype under Spec and QA under Review.

## Where a cloud thread's role and feature come from

The title of a cloud thread most likely does not reach the reporter, and its branch is `claude/project-thread-<id>`.
The reporter already sees the first prompt, so every thread's first message starts with `Role:` and `Feature:`
lines; the reporter matches those two lines only (role against the closed list, feature against a topic-name
pattern) and sends the matched values, the same privacy class as the branch kind. The title tag is a second source.
The first role found sticks. A waiting cloud thread stays listed, and a waiting thread frees its hire slot.

## Open points to check before building

- **Cloud thread titles.** It is not yet confirmed that a cloud thread's title reaches the office. Until it is
  confirmed, a cloud thread's role and feature name cannot rely on the title alone; the hand-off note or a fact the
  thread sends about itself must carry them. Task 1 is not ticked for cloud threads until this is checked.
- **Allow / Not now** are shown only where the office holds the question (a local thread, answering on); elsewhere
  the row says it is waiting and links to the thread (`name-the-ask-in-needs-you`).
