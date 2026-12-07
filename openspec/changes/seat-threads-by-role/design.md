# Design: seat threads by role, hand them on by phase

## Context

- `seatThreads` (core, pure) seats each session from its start, end and a single sticky `kind`
  (first branch kind wins). Unknown kind → first free teammate of `claudePool`; fitting teammate busy → the same.
  Cloud threads sit on `claude/...` branches, so most have no kind.
- The reporter already sends `session_title` (stored as `sessionName`) and `workKind` on every note. Nothing new
  has to leave a computer.
- `KIND_TO_STAGE` maps branch kinds to pipeline stages; feature rows are built from per-session sightings that
  carry `teammate`.

## Decisions

1. **Thread kind = a small pure function** `kindOfTitle(title)` in `packages/core/src/work/`. A table
   `TITLE_VERB_TO_KIND` (data, not branches; Open/Closed). The title's first word, lowercased, with a trailing
   colon removed. `ThreadKind = WorkKind | "investigate" | "research" | "review" | "design"`. `WORK_KINDS`
   (branch words, allow-listed on the wire) is unchanged: no privacy change, no schema change.
2. **Kind history, not one sticky kind.** The engine records `kinds: {kind, at}[]` per session: a branch kind is
   appended when it differs from the last one; a title kind only fills in while no branch kind has been seen.
   Precedence at any moment: latest branch kind, else title kind, else unknown.
3. **Phases and segments.** `seatThreads` input changes from one row per session to one row per session with
   `phases: {start, kind?}[]`. Each phase is a segment that holds a teammate from its start until the next
   phase starts (or the session's end). Segments are seated in start order with the existing rules, which
   makes a hand-over free the earlier teammate for the next seating at that instant. Same-teammate neighbours
   are merged. The first-kind rule: while no kind has been seen the session has one open phase; the first kind
   found rewrites that phase's kind (no new segment).
4a. **Skill, hire, wait.** A thread's skill is the teammate id its kind maps to (`KIND_TO_TEAMMATE`), or the
   first of the unknown-work list. Seating a phase: the free teammate with that skill, else a hire if fewer
   than `max_extras` (default 4) extras are held at that moment, else the phase is queued. A queued phase is
   re-tried when a holder with that skill, or any extra, releases (first come first served by arrival time,
   then session id and key, so every computer agrees). It carries `waiting: { skill, since }` until it is seated;
   a seat that begins after "now" is treated as still waiting. An extra has `skill` (the role id) so the card can
   say "Builder, extra". The queue is not stored: it is recomputed from the notes like every other seat.
   Why hire first: the office follows work, it cannot start or hold it, so the work is already running. A queued
   thread is shown as running and waiting for a teammate, never as paused. The only input to the choice is the
   number of hires; waiting time and cloud or session limits are not visible to the office. `max_extras` is a
   top-level number in `team/roster.yaml`.
4. **Strict roles.** `KIND_TO_TEAMMATE` gains investigate → builder, research → generalist, review → reviewer,
   design → ux-designer. The seat order is: the fitting teammate if free, else an extra. Unknown →
   `thread_order`, whose default becomes `[generalist]` (the owner may list more). The pool is still per tool
   (Claude: build team; Codex: `[codex]`). PR #239's cursor is not built.
5. **Output.** `Seat` becomes the thread's current segment's seat plus `before: string[]` (the earlier teammates
   in order, once each, excluding the current one). `deriveAgentStates` adds `thread.before` to the card's agent
   state; the earlier teammate's state is unaffected (free).
6. **Pipeline.** Feature sightings take the teammate of the segment the note belongs to (looked up by time), not
   the session's single seat. Feature identity is still the branch topic and `session.feature`, so a hand-over
   cannot split or merge a feature. Approvals stay owner taps; the Needs-you ask depends on stage work and taps
   only, so a hand-over changes nothing there. Investigate and research have no row in `KIND_TO_STAGE`.
7. **Reviewer hand-off.** Unchanged: the helper shows at its own desk; the pipeline marks Review from it. It does
   not start a segment (the reviewer is a helper of the thread, not its holder).
8. **How the office learns, and what it does not use.**
   - Branch kind changes: used (factual; the branch is what the thread produces).
   - Title verb: used at start (and again only while no branch kind is known). Titles are not renamed per phase,
     because a title names the goal.
   - Reviewer hand-off: used for the pipeline's Review stage only.
   - A phase hint a thread sends: not built; one allow-listed word and a per-session file, if titles and
     branches turn out not to be enough.
   - Tool-use pattern (reads vs edits): not used. A spec writer edits files and a builder reads first, so the
     pattern would flip threads on noise. When nothing says the phase changed, the thread stays put.
9. **Same history, same picture.** Everything is recomputed from the notes; no stored seats. Because seating is
   recomputed, a late kind can move a thread that had been seated by a default; the first-kind rule makes the
   thread appear there from its start, and only threads competing for the same teammate can change as a
   result. The tests pin determinism in any arrival order.

10. **Any project.** The seating functions take no project, path or repository input: only the session's
    start, end, title, branch kind and tool. A session with no `cwd` repository sends no `workKind`, so it is seated
    from its title alone. Tests run the same scenarios across several unrelated project names, with no branch,
    and with a generic cloud branch. The roster is the one team list; per-project hires are untouched.

## What the coordinator does when it starts a thread

Give the thread a title that starts with the verb of the goal ("Find…", "Write a spec for…", "Fix…"), which the
thread titles already follow. Do not rename it per phase. Name branches `<type>/<topic>` as soon as the thread
has one. Nothing else is needed.

## Security

No new data leaves a computer. The title is already allow-listed (one line, length-limited, rules drop
secret-looking text); the office only reads its first word.

## Risks

- A thread titled with an unusual verb stays on Sam; the card shows what it is about, and the owner can read it.
- More extras on busy days (strict roles). That is the intended trade; extras cost 0 tokens.
