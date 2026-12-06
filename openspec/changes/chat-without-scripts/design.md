# Design: A chat with no scripted lines

## Context

`life/talk.ts` runs one conversation per spot. It picks a written exchange from `life/exchanges.ts` (with a
shuffled-deck memory in `choose-exchange.ts`), then, if the fun budget is on, asks the office for model lines
through `banter` and swaps them in when they arrive. `dayPart` uses the minute of the local day, but most
exchanges have no `part`, so they fit any hour: that is how lunch came up at 10:34 PM.

## Decisions

1. **The model is the only voice.** A conversation starts as it does now (two or more free agents at a spot,
   seeded by the life random), but it has no lines until the office sends model lines. If none come (budget
   off, no room, call failed or slower than 10 seconds), the conversation ends silently. Removing the written
   path also removes the "keep the written ones" fallback.
2. **Moves are log lines, not speech.** Life already knows when an agent arrives at a spot, starts ping-pong
   or clocks out. Each becomes a chat line of a new kind, `life`, built from the event and the spot's name
   ("Iris went to the café"). These are descriptions of events, like work lines, not things an agent says.
   One line per arrival, and the existing no-echo rule (same agent, same words, 10 minutes) keeps it calm.
   The Social filter shows life lines and talk together.
3. **Invites stay deterministic.** Office life already moves agents by needs and a seeded random. An invite is
   life choosing to send a free agent to a spot where another free agent is heading. When the inviter's wallet
   has room, the office asks for one line ("{name}, ping-pong?") charged to the inviter. The move happens
   whether or not the line comes back, so tests stay seeded and tokens never decide behaviour.
4. **Time of day from this computer.** The prompt gets `night` (22:00–06:00) as well as the four parts,
   computed from the local clock the office already uses for days and wallets.
5. **Bubbles follow the chat.** A speech bubble shows only for a line that came from the model. Life lines
   and work lines appear only in the log.

## Alternative considered

Fixing the time rules on the written exchanges. It would stop lunch at night, but the lines would still be
scripted and repetitive, which is what you asked to remove.

## Risks

- With the budget off (every computer without the fun key), the café is quiet: agents meet and the log says so, but
  nobody talks. That is the honest result of "no hardcoded lines", and the Tokens tab already says how to turn
  the budget on.
- More calls when invites are added: still at most one call a minute across the office, and within wallets.
