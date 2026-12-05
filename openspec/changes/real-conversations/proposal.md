# Proposal: Real conversations

## Why

Your screenshot shows the problem: the café chat reads like a list of random one-liners. Agents don't answer
each other, the same line comes back every few minutes ("Love this team, honestly." three times in twenty
minutes), and nothing they say has anything to do with their day. Conversations at different spots also mix
together in the log, so even a good exchange gets lost.

Today each line is drawn on its own from a small pool of about 90 sentences, picked by spot, mood and time of
day. Nothing links a line to the one before it, and the "no repeat" rule only stops the same line twice in a
row at the same spot.

## What Changes

- **Little conversations, not single lines.** Written chat becomes short scripted exchanges: an opener, an
  answer from someone else, and sometimes a comeback. For example:
  - Iris: "What did you bring today?" → Sam: "Leftover curry. You?" → Iris: "Same sad sandwich."
  - Kenji: "Best of three?" → Leo: "You're on. Loser buys coffee."
  The answer always comes from a different agent than the opener, and some lines use the other agent's name
  ("Nice shot, Priya.").
- **Topics from their day.** Some exchanges come from what the office already shows, never from the content of
  the work:
  - Their job: the reviewer jokes about reading all day, the release keeper about Friday releases.
  - A hand-off earlier today: "Thanks for picking that up, Priya." → "Anytime."
  - A busy or quiet day, how long they worked before the break, their mood and the time of day.
- **No repeats.** An exchange is not used again anywhere in the office until most of the others for that
  situation have had their turn (a shuffled deck, not random picks), and never twice within an hour.
- **Many more of them.** About 120 written exchanges at first, spread over the five spots, moods, times of
  day, jobs and hand-offs. Adding one stays one entry in a list.
- **Readable log.** Lines of one conversation stay together under a small "at the café" heading, so you can
  follow who answered whom even when two spots are talking at once.
- **With the fun budget on**, the model gets the opening line and the same office facts and is asked for
  replies to each other, not separate remarks. Nothing new is sent: still only names, jobs, moods, the spot,
  the time of day and how many tasks were finished.

Like now, written chat costs **0 tokens** and never contains prompts, replies, code, commands or file names.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-chat`: free agents hold short back-and-forth conversations from their day, without repeats, grouped
  by conversation in the log.

## Impact

- Page only: `apps/web` office life (`talk`, the written lines) and the Chat section. The fun budget's prompt
  in `packages/core/src/budget/prompt.ts` gets one more fact (the opening line) and the "reply to each other"
  wording.
- No new dependency, no server change, no new data leaves your computer.
