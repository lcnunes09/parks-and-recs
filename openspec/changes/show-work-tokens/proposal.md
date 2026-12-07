# Proposal: See how many tokens each agent really uses

## Why

You want to see, right on each agent in the office, how many tokens it has used. Today the office only counts
its **own** small fun budget (the agents' chat lines, evening thoughts and the Agent of the Week's thank-you, on
the separate fun key). The real work your agents do on your Claude plan is not counted anywhere in the office:
the Tokens tab even says so. So nothing in the office tells you that Leo used 2 million tokens today while Iris
used 40 thousand, or how close you are to your Max plan's limits.

Claude Code already writes every answer's token counts into the session log it keeps on the computer where the
session runs. Another 3D agent office we compared reads its numbers from there, and shows a meter for the plan's
limits. This proposal borrows those two ideas (not their code), with the office's privacy rule: counts only.

## What is real today, and what is estimated

| What                                          | Today                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| Fun wallet, growth pool, Agent of the Week    | **Real.** Counted from what the model reported for each fun call, on this computer. |
| The fun call's check before it runs           | **Estimated**, on purpose: it guesses high so the budget is never overspent.     |
| Work tokens (your Claude plan)                | **Not counted at all.**                                                          |
| How much of your Max plan's limits is used    | **Not known to the office.**                                                     |

## What Changes

- **Work tokens on every agent, from the session log.** At the end of each turn, and when a helper finishes, the
  office's reporter reads the token counts from that session's own log on the same computer, adds them up per
  model, and sends **only the numbers** with the note it already sends. It never sends a prompt, a reply, code,
  a file name or a path. A cloud session does the same in the cloud and sends the numbers through your relay,
  like its other notes.
- **Very visible in the 3D room.** Each agent's name tag gets a small token pill with today's work tokens
  ("1.2M"). It shows only once the agent has used some today.
- **On the agent card.** A new **Tokens** section: work tokens today and this week, split by model with the
  same model chips as the rest of the office, what the number is made of (new, written to cache, re-read from
  cache, written by the model), and the fun wallet on its own line, so work and fun are never mixed.
- **In the Team list and on the Board.** Each Team row shows today's work tokens in small grey print; the Board fills its "Work tokens today" column, which the prototype already had.
- **On the Tokens tab.** A new **Work tokens** section at the top: one row per agent with its model chip, today,
  this week and fun today, and a "Work" column in the seven-day table. The fun budget section stays as it is,
  under its own heading.
- **A Max plan meter, only with real numbers.** Claude Code knows how much of your 5-hour and weekly limits you
  have used, and hands that to a **status line** (the line at the bottom of Claude Code in a terminal). The office
  can add its own status line, if you say yes, which shows "Plan 42% · week 18%" in your terminal and tells the
  office the same two numbers. The Tokens tab then shows two meters with the time each one resets and "as of
  3:10 PM". Until a reading arrives, each meter says **unknown**. The office never works out a percentage itself.
- **Fits the model rule.** Tokens are split by model, and each model shows with its chip. If tokens were used on
  a model you did not approve (Opus or Fable without your OK), that line shows the same red "Not approved" chip,
  so a broken rule is also visible in the numbers.

## What can and cannot be known (honest limits)

- **Can:** the tokens each answer used, per model, for every Claude Code session whose hooks report to the
  office (your computers, and cloud sessions set up with the relay), including helpers.
- **Cannot:** money. You are on Max, so a token does not cost a fixed amount; the office shows tokens, never
  dollars.
- **Cannot:** Claude Code's few background calls that are not written in the session log (for example, when it
  summarises a long session). The real figure can be a little higher; the card says "from the session log".
- **Cannot:** your use of claude.ai chat, the phone app, or Codex. The plan meter includes everything on your
  account, because it comes from Claude itself; the per-agent numbers cover only reported sessions.
- **Plan meter only when a terminal session is open** with the office's status line. Claude Code gives these
  numbers only to a status line, only to Pro, Max and Ultra plans, and only after the session's first answer.
  Cloud sessions and the desktop app do not run a status line. When the reading is old, the meter says how old.

## Out of scope

- Dollar amounts, or a price per token.
- Codex tokens (Codex has its own log; a later proposal).
- Stopping or slowing an agent when it uses a lot. The office never touches an agent's work.
- Sharing the plan meter between your computers. Each office shows the last reading it heard itself.
- Reading Claude's own account pages or private web addresses for usage: they are not documented, and would
  need your sign-in token.

## Sign-off points

- **This proposal** (you approve the pull request before any code is written).
- **A new fact on the activity notes:** token counts per model. It is a number-only fact, added to the notes'
  allow-list, so it travels to the office (and through the relay for cloud work) like the model already does.
- **The reporter reads the session log.** The log holds your prompts and code; the reporter reads it on the same
  computer, takes only the numbers, and keeps nothing else. It already runs at each of these moments.
- **The office's status line** in your Claude Code settings, only when you say yes during setup. If you already
  have a status line, the office leaves yours alone and the plan meter stays unknown (the guide shows the one
  line to add to yours).
- No new libraries.

## How it touches the harness

- The reporter hook at the end of each turn, helper finish and session end now also reads that session's log
  (on the same computer). Nothing about how the agent runs changes: the hook still runs in the background,
  never blocks, and never answers anything.
- The optional status line is a new, visible piece of your harness. The Control tower names it: "Plan meter:
  on (status line)" or "Plan meter: off".
- The agent card's How it runs is unchanged; the token numbers live in their own section.

## Capabilities

### New Capabilities

- `work-tokens`: counting each agent's work tokens from the session log, showing them on the name tag, the card,
  the Team list, the Board and the Tokens tab, keeping them apart from the fun budget, and the plan meter.

### Modified Capabilities

- `agent-events`: the optional facts on a note gain token counts per model.
- `activity-reporter`: the reporter reads the numbers, and only the numbers, from the session's own log.

## Impact

- The reporter (hooks) gains a session-log reader and an optional status line command.
- The office server keeps a small table of work tokens per agent, model and day, and the plan meter's last
  reading. The page gains the name-tag pill, the card section, the Team row number and the Tokens tab section.
- Prototype v6.7 shows the new pieces (see the pull request's pictures).
