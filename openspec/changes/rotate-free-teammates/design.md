# Design: rotate through free teammates

## Context

`one-teammate-per-thread` seats each new main session by this order: kind match, else the first free teammate
in `thread_order` (`team/roster.yaml`), else an extra. The first free teammate is always Sam in the default
order, so unknown work piles onto him. Seating is computed from the notes alone (ordered by `occurredAt`,
ties by `sessionId`), with no stored state, so the rotation must be too.

## Decisions

1. **A cursor derived from the notes, not stored.** While replaying the notes, `seatThreads` keeps one value,
   the position in `thread_order` of the teammate given to the latest unknown-kind thread (none at first).
   Choosing for a new unknown thread scans `thread_order` starting just after the cursor, wrapping once, and
   takes the first free teammate. Then the cursor moves to that teammate. Replaying the same notes gives the
   same cursor, so every office agrees ("same history, same picture").
2. **Only unknown-kind regular seatings move the cursor.** Kind matches and extras leave it alone, so a spec
   thread landing on Iris does not shift who comes next.
3. **A busy skip does not move the cursor past the chosen teammate**, only to the one actually chosen.
4. **Order stays data.** The rotation walks the same `thread_order` the owner can already edit. No new setting.
5. **Seatings still end on `session_finished` or 30 minutes of silence**, which only frees teammates. It does
   not rewind the cursor, so teammates keep taking turns rather than the first free one winning again.
6. **The one-move rule** (a thread moves once when its kind becomes known) is unchanged and does not touch the
   cursor.
7. **Per tool.** The Codex pool has one regular teammate (Remy), so rotation has nothing to choose and
   behaves as today.

Alternatives considered:
- *Least recently used first.* Fairer over long periods, but the choice depends on every earlier seating's
  end time, which makes replay and tests harder to explain. The cursor is simpler and close enough.
- *Random choice from a seeded generator.* Deterministic, but streaks of the same teammate look like a bug.

## Risks

- A single thread no longer always shows as Sam, which changes what the owner is used to seeing. That is the
  point of the proposal, and the sign-off asks for it.
