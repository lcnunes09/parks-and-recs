# Proposal: Tokens and budgets

## Why

Everything the office does today costs **0 tokens**: needs, walking, pets and chat are all worked out in code.
The plan always had a small, separate budget for the agents' own voice: a **fun wallet** of 10k tokens per agent
per day for banter, a shared **growth pool** of 5k a day for end-of-day reflections, and a one-time **Agent of
the Week bonus** of 2k. None of it exists yet, and there is nowhere to see what it would cost.

This proposal turns that budget on, behind a hard limit you can see. The approved prototype already has a
**Tokens** tab with these numbers and a wallet line on each agent's card.

## What Changes

- **A separate key, and nothing without it.** The office's own model calls use the API key in your `.env` file,
  made in the Claude Console under the "Parks & Recs fun" workspace with its monthly spend limit. It is never
  your Claude plan and never an agent's work. With no key, the office behaves exactly as today (written lines
  only) and the Tokens tab says the budget is off.
- **Written by a model, sometimes.** When free agents chat (from the office-chat proposal), some conversations
  are written by a small, cheap model instead of the written set: two to four short lines that fit the agents'
  names, jobs and personalities, the place, their mood and the time of day. A model-written line shows a small
  "fun tokens" mark in the log. The model never sees your work: no prompts, replies, code, commands, file
  names or projects.
- **The fun wallet.** Each agent has 10k tokens a day, and a conversation is paid by the agents in it. When an
  agent's wallet is empty, its conversations go back to the written set until midnight. Wallets reset at
  midnight on this computer's clock.
- **The growth pool.** Once a day, in the evening, each agent that worked today writes one short reflection,
  from what the office already knows (how many turns, which tools, how many projects, how long). It shows in the
  chat and on the agent's card as "Today's thought". All reflections share 5k tokens a day; when the pool is
  empty, the rest wait for tomorrow.
- **Agent of the Week.** Every Monday morning the agent that finished the most turns last week gets a ★ on its
  name tag and a one-time 2k bonus on top of its wallet for that week. It gives a short thank-you speech in the
  chat. An unused bonus ends with the week.
- **The Tokens tab.** Four figures for today (fun wallet for the whole team, growth pool, bonus, and the share of
  the month's fun budget used), each with a bar, and a table of the last seven days. The agent card gets a line
  "Fun wallet 1.2k / 10k".
- **Never over the limit.** Before any call, the office checks there is room for the most the call could cost.
  If not, there is no call. If the call fails or the answer is not suitable, the written set is used instead.
  Every call is counted with what the model reports it actually used.

## Out of scope

- **Work tokens** (what your Claude plan spends on real work). The prototype shows them, but the activity notes
  do not carry token counts, and adding a field is your decision under the notes' allow-list. A later proposal.
- A Board tab with every agent's tokens in one table: the Tokens tab and the agent card cover this first step.
- Changing the limits from the office. They stay 10k, 5k and 2k, set in the office's settings file.
- Sharing the budget between your computers. Each computer counts its own calls; with one office across your
  computers, each computer has its own wallets.
- Hiring, scenery and other later ideas.

## Sign-off points

- This proposal (you approve the pull request before any code is written).
- **One new library:** Anthropic's official TypeScript library for the model calls. It handles retries, error
  types and the reported token usage for us. The alternative is plain web requests with no library; see the
  design for the trade-off.
- **The model:** Claude Haiku 5.5, the cheapest current model (about $0.10 per million tokens in, $0.50 out).
  At the full budget (8 agents × 10k + 5k + 2k ≈ 87k tokens a day) that is roughly 1–2 US cents a day.

## Capabilities

### New Capabilities

- `office-budget`: the separate key, the three budgets, the hard limit, model-written banter and reflections,
  Agent of the Week, and the Tokens tab.

## Impact

- The office server gains its only outbound connection (to the Claude API), used only when a key is set, and a
  small daily spend record in its local database.
- The office page gains the Tokens tab, the wallet line on the agent card, the ★, and the "fun tokens" mark in
  the chat.
- Builds on the office-chat proposal; that one ships first.
