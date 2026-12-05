# Design: Office chat

## Context

- The page already receives every agent's display state over the live window (`snapshot`, then `agent`
  changes), including `state`, `tool`, `helperOf`, `project` and the names from the roster.
- Office life (`office-model/life/`) is a pure reducer `step(world, rows, seconds, random)` driven once a
  second with an injected, seeded random generator. It already knows who sits at which spot (`sittingAt`),
  which fills the "company" need, and each agent's mood (`moodOf`).
- The prototype's Chat section (v4 layout) has All / Work / Social filters and a newest-last log.

## Decisions

### 1. Work lines from state changes, in the page

`workLine(before, after, names)` compares an agent's previous and new `AgentView` and returns a line or
nothing, from a table of rules (Open/Closed):

| Change | Line |
| --- | --- |
| `helperOf` appears on Priya, started by Leo | Leo: "Over to you, Priya" |
| `helperOf` disappears | Priya: "Done, back to you, Leo" |
| state becomes `blocked` with tool T | "I need your OK " + `gateWords(T)` without "wants " ("I need your OK to run a command") |
| state becomes `replied` | "I have a reply for you" |
| free (`idle`/`done`) → working, with project P | "Starting on P" |

The store calls it inside `apply` for every `agent` event, so the first snapshot never fills the log with old
news. It uses the same gate words as Needs you, so a command's text can never appear (the page never
receives it).

*Why the page and not the server:* the page already has every fact, the lines are words for this window, and
the server and notes stay as they are (no new data path to secure).

### 2. Social lines from office life, with a seeded random

`talk(world, chats, seconds, random)` is a second pure reducer next to `step`. For each spot with two or more
agents in `kind: "spot"` and no running conversation, after a pause (20–60 s, from `random`), it starts one:
a list of 2–4 lines drawn from `LINES`, a table keyed by spot and mood, with a few by time of day (morning,
lunch, evening via `minuteOfDay`). Speakers alternate; each line lasts 4 s. A conversation ends early when a
speaker's plan is no longer `spot`.

`LINES` is plain data in `office-model/life/lines.ts`: about 10 lines per spot and a few per mood, each at most
60 characters, written in the agents' plain voice ("This coffee is doing its job.").

### 3. One chat store

The office store gets `chat: readonly ChatLine[]` (`{ at, from, to?, text, kind: "work" | "social", project? }`),
capped at 100, and `say(line)`. Work lines come from `apply`; social lines from the life loop. `ChatSection`
renders it with the filters (state in the component), using `nameOf` and `ProjectChip`.

### 4. Bubbles

`OfficeScene` draws the current line of each talking agent as an HTML label above the head (drei `Html`, as the
name tags), styled like the prototype's bubble. With reduced motion it appears without the fade.

## Risks / Trade-offs

- **Repetition.** A small set of lines repeats. Mitigation: no line twice in a row at a spot, and the set is
  data, easy to grow; model-written lines come with the tokens proposal.
- **Noise.** A busy day makes many work lines. Mitigation: only the five kinds above, and the log is folded on
  a phone.
