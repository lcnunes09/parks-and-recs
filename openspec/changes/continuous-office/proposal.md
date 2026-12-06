# Proposal: One continuous office

## Why

You said (2026-12-06) that every time you refresh the page, the office starts from scratch: everyone is back
at their desk, the pets are asleep again and the chat is empty. With the office open on two computers, each
screen shows a different scene. You want the office to feel like one continuous place: refresh, and you are
back where it was; look from your other computer, and you see the same thing.

Today office life (who walks where, needs, pets, you, meetings) runs inside each open page, and the chat only
lives in that page. So each page invents its own day, and a refresh throws it away. One-office already makes
status, Needs you and the Board the same everywhere; it said on purpose that walking and sitting would stay a
little different on each screen. This change takes that last step.

## What Changes

- **The office keeps life, not the page.** The office on your computer runs office life all the time, even
  with no page open. A page only shows it. Refresh, open a second tab, or come back in an hour, and you see
  the office as it is now: the same people at the same spots, the same needs, the pets where they are.
- **The chat is the office's.** The office keeps today's chat (work, life lines and fun-token lines) and sends
  it to every page that opens. A refresh no longer empties the chat; it still shows the newest 100 lines.
- **You are one person.** When you walk somewhere, every open page shows you walking there. Your look stays
  your choice in each browser, as today.
- **The same office on your other computers.** With one-office sharing turned on, every computer's office
  plays the same day from the same facts: the same work from all computers, the same time, the same starting
  point each morning, and your own walks. So two screens show the same people at the same spots, a few
  seconds apart at most. Fun-token lines are written once, by the computer that holds the fun key, and shared
  so both chats show the same words.
- **Talk is asked by the office.** The office, not the page, decides when agents meet and asks the model for
  their words. Pages no longer ask for lines at all, which closes one more way in to the office.
- **Off a short while is fine.** If a computer was asleep or off, its office catches up to the shared day when
  it wakes, rather than starting a new one.

## Out of scope

- Your look staying the same across browsers (it stays a per-browser choice, as you asked before).
- The camera: each page keeps its own view and zoom.
- Keeping life across days: each morning starts fresh, as now. Today's chat is kept until midnight.
- Agents remembering yesterday's meetings, or anything new about how life chooses where to go.

## Sign-off points

- **This proposal.** It replaces the rule that life runs only in the page, and one-office's note that walking
  may differ between screens.
- **Fun-token lines through the relay.** With sharing on, the model-written lines (about office life only,
  never your work) travel through your relay, like activity notes, kept for at most 24 hours. Your OK is
  needed for that; without it, each computer shows its own fun lines and everything else still matches.

## Capabilities

### New Capabilities

- `continuous-office`: one office life that keeps going between page loads and is the same on every computer.

### Modified Capabilities

- `office-life`: life runs in the office instead of the page; you are the same person on every page.
- `office-chat`: the chat log belongs to the office and survives a refresh.

## Impact

- Office life moves from the page into the office on your computer; the page becomes a viewer that smooths
  movement between updates.
- The office's history keeps today's chat.
- With sharing on, your walks and fun-token lines become shared notes through the relay.
- Removes the page's request for model lines.
- The prototype is unchanged: the screen looks the same, it just no longer resets.
