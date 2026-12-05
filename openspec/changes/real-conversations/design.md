# Design: Real conversations

## Context

`talk` (apps/web/src/office-model/life/talk.ts) is a pure reducer with a seeded random. `compose` builds each
line on its own from three flat pools in `lines.ts` (spot, mood, day part). The only memory is the last line
per spot. The chat log adds each `SaidAt` as its own row. The fun budget replaces the lines after the opener
with model lines (`withLines`).

## Goals / Non-Goals

**Goals:** replies that follow on from each other, no repeats within an hour, topics from the agents' day using
facts already on the page, a log you can follow, and a seed that still decides everything.

**Non-Goals:** free-form generated text without a key, new data sent to the model, talk about work content.

## Decisions

### 1. Exchanges as data

```ts
interface Exchange {
  id: string;                       // stable, for the "used" memory
  when: Partial<Topic>;             // spot, mood, part of day, job, handoff, busy…
  lines: readonly string[];         // 2–4 lines; line i is said by speaker i % 2 (A, B, A…)
}
```

Placeholders: `{a}` and `{b}` are the two speakers' names. Lines stay under 60 characters. Adding an exchange is
one more entry in a list (Open/Closed), and tests check every entry: 2 to 4 lines, length, known placeholders.

*Why scripted exchanges and not "reply pools":* a reply pool still pairs any question with any answer ("What
did you bring?" → "Best of three?"). Writing the pair together is the only cheap way to make it make sense.

### 2. Choosing an exchange

1. Facts for the speakers: spot, part of day, each speaker's mood and job, a hand-off between them today (from
   the chat log's work lines), and how busy the day is (work lines today).
2. Fitting exchanges: every `when` condition matches. The more specific matches (hand-off, job) are preferred
   with a weight, so they come up often but not always.
3. A **deck**: fitting exchanges not used in the last hour and not yet used in this round. When a round is
   used up, a new round starts (still skipping the last hour). If nothing is left, the spot stays quiet: silence
   beats a repeat.
4. The seeded random picks from the weighted deck, so tests stay exact.

The "used" memory (`Map<exchangeId, minute>`) lives in `Chats`, next to `running` and `waits`.

### 3. Speakers

Two speakers take the A and B parts: the opener at random, the answerer the next sitter. With three or more at
a spot, a later exchange may pick a different pair. Every line after the first always has a different speaker.

### 4. The log

Each `SaidAt` gets a `conversation` id. The Chat section groups consecutive rows by id under a small heading
("at the café"). Work lines stay single rows. The 100-line cap is unchanged.

### 5. The fun budget

`banterPrompt` gains the opening line and the wording "Each line answers the one before it". The page sends the
opener in the banter request; the server checks it like other text (length, letters only) before it reaches
the prompt. The fact list does not grow beyond names, jobs, moods, spot, time of day and task counts.

## Risks / Trade-offs

- **Writing 120 good exchanges is real content work.** It is done in the Product Manager-friendly voice the
  office already uses, and reviewed as data in the PR.
- **Silence when the deck runs dry.** Rare with 120 exchanges and 20–60 s pauses; it is preferred over repeats.
- **Busy log.** Grouping by conversation keeps it readable; the Social filter still hides it all.

## Migration Plan

Page-only and reversible: a revert brings back the old pools. Nothing is stored.
