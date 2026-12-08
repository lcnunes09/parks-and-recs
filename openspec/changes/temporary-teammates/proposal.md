# Proposal: Temporary teammates with a personality, and a visible queue

## Why

When more threads need a role than the team has people for (a second UX designer, a third builder), the office
already adds an **extra** teammate. Today that extra is thin: a spare name from a short list, a look made from the
thread's id, a desk in the new-hires corner, and the label "Builder, extra". They are drawn, but they are not a
person. They say nothing in the chat, do not feel like the main team, and just disappear when the thread ends. The
owner wants extras to be real characters, and temporary ones: they arrive for a thread and leave when it is
done, so the office goes back to the original team.

The owner also wants to **see a queue** when several things are sent to the same teammate at once. Today the office
can show a thread waiting for a teammate, but only when every extra slot is taken, and nothing tells the owner why
a second request did not simply wait behind the first.

## What Changes

### Part 1: Extras with a personality, who join and leave

- **An extra is a person, not a spare.** Each extra has a name, a look, a short **trait** (for example "cheerful",
  "dry", "careful", "curious") and one small habit, shown on their card. The trait colours what they say only when they
  spend fun tokens (see below). They follow exactly
  the same **role rules** as the role's main person: same job, same sign-off rules, same model rule, same desk
  items for the job. The trait changes how they talk, never what they may do.
- **The same person for the same thread.** A thread's extra is chosen from the thread's own identity, so the same
  thread always gets the same name, look and trait, on every computer.
- **The role is always said.** An extra's card, their "joined" line, their row in the roster and the Teammates
  view, and every queue row that names them SHALL show the role they cover next to their name, for example
  Nova with "Spec writer, extra" beside the name, in the arrangement each screen already uses for a teammate. The words "Extra teammate" alone are never enough: today the label can drop the
  role, and that is a fault this change fixes.
- **A visible arrival.** When an extra joins, the card says **"Joined for <thread>"** once, and a quiet chat line
  says so ("Nova (Builder, extra) joined for <thread>"). The extra walks in from the door to a new-hires desk, 2.4
  seconds, the same every time.
- **A quiet leaving moment.** When their thread ends, a quiet chat line says "Nova (Builder, extra) is heading out.
  Thread ended: <thread>", and the extra picks up a small box and walks out of the door in 2.4 seconds. Then the
  desk is free and they are gone from the Teammates view. The line says only that the thread ended, never that it
  went well. **No greeting or goodbye is spoken by default**: an extra speaks (a speech bubble and a chat bubble
  marked "fun tokens", like café talk) only when they choose to spend fun tokens.
- **The next thread in line, same role.** When an extra's thread ends and the next thread waiting for the same role
  is in line, the extra **stays on** and takes it, with no walk out. Their card's single "Joined for" line then
  names the new thread, and a quiet chat line says they took the next thread. If the next in line needs another
  role, the extra leaves and a new extra of that role joins.
- **Their tokens stay.** An extra's work tokens for the day are added to the role's total when they leave, so
  nothing disappears.
- **When they leave.** An extra leaves when their thread **ends**, or after **30 quiet minutes** with no news from
  it (the rule the office already uses). A thread that is **waiting for the owner** (a question, an approval)
  **keeps its person**, however long it takes, because the thread is not finished.
- **If the same thread starts again.** If a thread that left after quiet minutes sends news again, the
  **same extra comes back** (same name, look and trait), with a line "back for <thread>". If their seat has been
  taken in the meantime, the thread is seated like any new thread. A thread that ended properly and starts again
  is a new thread.
- **Scripted facts cost nothing.** The join, stay and leave lines are scripted and use 0 tokens. An extra's own
  speech is the only thing that costs, and it comes from the same fun wallet as any teammate's.

### Part 2: Seeing the queue

- **What the office can know.** The office follows **threads**. For every thread it can show whether it is
  running on a main teammate, running on an extra, or **waiting in line** for a teammate or an extra seat. That
  covers "several things sent to the same role at once", **as long as each thing is its own thread**.
- **What the office cannot know.** Follow-up messages that wait **inside one busy thread** are invisible. The
  office only receives short notes about what a thread is doing; a message typed into a thread that is mid-task
  produces no note until the thread acts on it. We do not guess, estimate or invent a count for them.
- **A rule for the coordinator.** New work for a role whose person is busy **starts a new thread** instead of being
  stacked as a follow-up on the busy one. The office then shows an extra (or a queue row), and the owner sees the
  queue. This rule goes into the written rule for starters, next to the role rule.
- **One queue view per role.** The Teammates view shows, for each role, who works on it and
  who waits, for example "UX designer: Amara and 2 extras working, 1 waiting in line", above the extras table. Each waiting thread keeps its existing queue row: its project, how long it has waited and "first in line".
  The Threads panel keeps its approved layout.
- **A calm alert when the line is long.** When all extra seats are busy and a thread has **waited 3 minutes**, a dark
  badge at the top right of every screen ("4 waiting · extras full") and a note in the Control tower say so. Before
  3 minutes only the grey extras line and the waiting rows show. Both clear by themselves. It is information, not
  something that waits on the owner, so it is never orange and has no sound.
- **Could the platform ever show queued follow-ups?** As far as the notes the office receives today go, no signal
  exists, and we do not assume one. If the platform ever adds a note for "a message is waiting in this thread",
  the office could show it on the thread's row as "N follow-ups waiting", as a small separate change. Until then
  the answer is the coordinator rule.

## How this relates to "any agent I create appears in the office" (PR #259)

| | Temporary teammates (this change) | Permanent hires (PR #259) |
| --- | --- | --- |
| Who | An extra person for a **work role** (Builder, UX designer ...) | A standing agent the owner asked Claude to create |
| Triggered by | A thread whose role's people are all busy | The owner pressing **Hire** on a card in Needs you |
| Lives | Until the thread ends or goes quiet | Until the owner lets them go |
| Name, look | Made by the office, no approval | Introduced by the creator, approved by the owner |
| Tasks | The role's work, by thread | Their own scheduled or local job |
| Counts toward | The extras limit (default 4) | Their own cap (12 hires), never the extras limit |
| Is a work role | Yes, same rules as the role's main person | No, never takes a work thread |

The two never share a pool, a limit, a name list or a card. A permanent hire is never made to leave by a thread ending,
and an extra is never "hired" by a card. Names are checked against each other so the office never shows two people
with one name. If the owner likes an extra, nothing here turns them into a permanent hire; that would be a separate
choice on the hiring card of PR #259.

## Out of scope

- Any drawing, screen or animation. The UX designer makes the prototype and does the design check before anything
  visible is built (see the tasks).
- Letting an extra choose their own name or trait through a language model. Names, traits and lines are scripted
  and cost 0 tokens.
- Starting, stopping, or reordering threads. The office only follows work.
- Counting messages waiting inside a thread, until the platform gives a real signal.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: an extra's personality, the same role rules, arrival and leaving, the leaving rule, restart.
- `office-chat`: arrival, leaving and trait-coloured lines for extras.
- `office-life`: the leaving walk and the free desk.
- `office-view`: "Joined for <thread>" on the card, and the per-role queue summary.

## Impact

- The extras' name, look and trait table, the seating result carrying a trait and "joined for", the chat line
  table, the leaving state and walk, the Teammates view summary, and the written starter rule.
- No new data leaves any computer. Traits are chosen by the office from the thread's id; thread titles shown in
  "joined for" are the plain titles the office already receives.

## Sign-off points

- **Role on every extra.** Recommended: name and role together everywhere an extra appears.
- **Temporary by design.** Recommended: every extra leaves when their thread ends; none stays. Alternative:
  let the owner keep one as a permanent hire (a later choice on PR #259's card).
- **Quiet time before they leave.** Recommended: keep 30 minutes. A thread waiting for the owner never times out.
- **Same person comes back.** Recommended: a thread that returns after going quiet gets the same extra back.
- **The coordinator rule** (new work for a busy role starts a new thread). Recommended.
- **Traits.** A small fixed set of eight, one look and trait per name. Recommended; names can still be changed in the team list for
  the main team only.
- **Queue summary per role.** Recommended, shown in the Teammates view after the design check.
