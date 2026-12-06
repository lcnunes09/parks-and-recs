# Proposal: A chat with no scripted lines

## Why

You saw agents in the chat talking about lunch at 10:34 PM, and asked whether the messages are pre-set. They
are. Today the café chat comes from about 120 written exchanges in the code ("What did you bring today?" →
"Leftover curry. You?"). Many of them have no time-of-day rule, so a lunch exchange can come up at night. Even
with the right times, a script repeats itself and has nothing to do with what is really going on.

You said (2026-12-06) the chat should be one of two things: a log of what is really happening, or something an
agent chooses to say with its own fun tokens, such as a remark or an invite to go somewhere. Nothing hardcoded.

## What Changes

- **No written lines.** The written exchanges and the code that picks them are removed. No agent ever says a
  line that someone typed into the code in advance.
- **A log of what really happens.** Besides work lines (already real), the chat logs moves in office life, in
  plain facts: "Iris went to the café", "Leo and Kenji started ping-pong", "Otto clocked out". These are
  shown as small grey log lines, not as speech, and never as a bubble over anyone's head.
- **Talk only with fun tokens.** When free agents meet at a spot and each has room in their fun wallet, the
  office may ask the model to write their few lines, as today. Nothing else talks. With the fun budget off, an
  empty wallet, or a failed call, they sit together quietly and the log shows only that they met.
- **Invites.** An agent with room in its wallet may invite a free teammate to a spot ("Priya, ping-pong?").
  Office life still decides who goes where (so it stays free and testable); the model only writes the words.
  The invited agent goes if still free. Work always wins.
- **The right time of day.** Every model call says the time of day from this computer's clock (morning,
  lunch, afternoon, evening, night), so nobody talks about lunch at night.
- **Bubbles.** Speech bubbles over heads show only lines an agent paid for. Food bubbles (pictures) stay.

What stays the same: work lines, the "fun tokens" mark, Today's thought, the 10k wallet per agent per day,
at most one model call a minute, and the rule that the model never sees your work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-chat`: free agents no longer say written lines; the chat logs life moves; talk and invites come only
  from fun tokens.

## Impact

- `apps/web`: remove `life/exchanges.ts`, `life/choose-exchange.ts` and the written path in `life/talk.ts`; add
  life-move log lines; bubbles only for fun-token lines; the life store asks for model lines when a
  conversation or an invite starts.
- `apps/server` and `packages/core`: the banter prompt gets the local time of day, and an invite request
  (one line, charged to the inviter's wallet).
- Open changes: `real-conversations` (written exchanges, your check 4.1) is withdrawn, since this replaces it.
  Its "conversations read together" rule is kept here. `tokens-and-budgets` loses its "use written lines"
  fallback: with no tokens, nobody talks.
- Prototype v6: the chat panel shows log lines, a model-written exchange and an invite.
- No new dependency. Tokens stay within the existing fun wallets.
