# Proposal: Polish the office's pages

## Why

You said there are a lot of UX improvements to make. A designer's pass over the running office (every tab, the
agent card, an empty office, a busy one, a laptop window and a phone) found the problems below. Most are small, but
together they make the office feel noisy, cramped and, on a phone, hard to use. The ranking is by how often you hit
the problem and how much it costs you.

**Ranked problems** (screenshots are in the pull request):

| # | Page | Problem | Cost |
| - | ---- | ------- | ---- |
| 1 | Office, left column | Team shows 2 of 9 people when something waits, because Chat takes half of what is left. | You can't see who is doing what. |
| 2 | Office, left column | Needs you spends three lines on "Answer in Claude Code… Press N…" every time, and a model alert has no face or project, so it looks unlike the other asks. | Noise where the important thing lives. |
| 3 | Phone | The column covers the whole room; the tab bar cuts "Control tower" to "Con tow"; the Needs you button sits on top of the tabs; Board shows only two columns with no hint it scrolls. | The office is barely usable on a phone. |
| 4 | Board and Tokens | "Not reported" and "Off" repeat in every row (9 times a column) when nothing reports. | The page looks broken when it is only quiet. |
| 5 | Tokens | The title says "Tokens today" over weekly numbers; two huge "unknown" plan cards fill a quarter of the screen. | Wrong promise, wasted space. |
| 6 | Everywhere | Orange text (for example "1 waiting for your OK") is 2.5:1 against white, and the white-on-orange "Needs you" button is 3.7:1. Both are below the 4.5:1 that small text needs. | Hard to read, especially in sunlight. |
| 7 | Office room | Name tags and speech bubbles pile up on each other where a team works close together. | The room is unreadable exactly when it is busy. |
| 8 | Agent card | The card says "Model: Not reported" and, below, "Sonnet 5.5 (team default)"; "How long" and "Session going" say the same thing; every need bar says "Full" with nothing yet to report. | Contradictions and clutter. |
| 9 | Projects | A project card says who is there but not when work last happened or what the project is waiting on beyond a count. | Little to act on. |

The Control tower cleanup, "Open the thread" and the plan usage panel are already in other changes and are not
repeated here.

## What Changes

- **Team keeps its room.** Team gets more of the column than Chat, enough for at least four people, and Chat
  shrinks first. (1)
- **One calm line of help.** The "how to answer" help becomes one short line under Needs you, and every item in
  Needs you, a model alert included, has a face, a name and a project. (2)
- **A usable phone.** The Needs you column starts as one summary line you open, so the room shows; all five tabs
  fit on one line; the Needs you button gets its own place; Board becomes one card per agent. (3)
- **Quiet means quiet.** When nothing reports a number, the page says so once, at the top, and rows show a dash. A
  status and its "doing now" never say the same word twice ("Free" and "Free"). (4)
- **Honest Tokens.** The page is called "Tokens", and unknown plan meters shrink to one line each. (5)
- **Readable orange.** Orange words use a darker shade and the "Needs you" button a darker fill, both at 4.5:1 or
  better, in light and dark. (6)
- **A readable room.** Name tags that would overlap fan out so each one stays readable, and the speech bubbles
  show only for the agent you picked and for anyone who needs you. (7)
- **One true card.** The card shows one model line, one "how long", and need bars only once the office knows
  something about them. (8)
- **Projects say more.** Each card shows when work last happened and, when something waits, which agent. (9)

## Impact

- Touches the office view's panels and styles only. No new data leaves any session and nothing new is stored.
- Harness: no change to what is reported; the card shows fewer, truer lines. Unknown stays "unknown".
- Cost: 0 tokens, as for all office life.
- Each item ships as its own small pull request, so you can say no to any one of them.
