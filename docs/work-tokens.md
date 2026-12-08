# Work tokens and the plan meter

The office shows two kinds of tokens, and never adds them together:

| Kind            | What it is                                                                  | Where it comes from                                                   |
| --------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Work tokens** | What your agents used on your Claude plan while they worked for you         | Claude Code's own session logs, on your computers and in the cloud    |
| **Fun budget**  | What the office spends on its own lines, thoughts and the Agent of the Week | The office's own fun key, with its own limits (10k per agent per day) |

## Where you see work tokens

- **Name tag in the room:** a small grey "◈ 1.2M", today's work tokens. It hides on a quiet day.
- **Team list:** "1.2M today" in the small print.
- **Agent card → Tokens:** today and this week, one line per model (with the same model chip as everywhere else, red
  when the model breaks the house rule), what today's number is made of, and the fun wallet on its own line.
- **Board:** a "Work tokens today" column.
- **Tokens tab → Work tokens:** the plan meters, one row per agent (today, this week, fun today) and a "Whole team"
  total. The last seven days table has a Work column.

"Today" is your computer's day. "This week" starts on Monday.

## What the number is made of

Each answer Claude writes uses four kinds of tokens. The card lists them under the total:

| On the card          | What it means                                                                     |
| -------------------- | --------------------------------------------------------------------------------- |
| New                  | What you and the tools sent that Claude had not seen before                       |
| Written to cache     | Context Claude saved so it can re-read it cheaply on the next turn                |
| Re-read from cache   | Context Claude re-read from that save. Usually the biggest part, and the cheapest |
| Written by the model | Claude's own replies and tool calls                                               |

Re-read from cache is why a long session shows millions: it counts the same context once per turn. It is real use
of your plan, but it costs much less than new tokens.

## Where the numbers come from, and what is never sent

Claude Code writes a log of each session on your computer. After each answer, the office's hook reads the new
lines of that log, adds up the token counts and sends only the totals per model to the office. It never sends the
prompts, replies, code or file names in the log, and it reads only logs inside Claude Code's own folder.

Cloud threads count too. Their log is in the cloud, so the hook there reads it the same way and sends the totals
through your Cloud crew relay. Two things this needs:

- The relay must run code from this release or later. An older relay drops the token counts and passes on the rest,
  so the office shows cloud agents working but no work tokens. Deploy it again from `main` (see
  [cloud-crew.md](cloud-crew.md)).
- Counts arrive when an answer ends, so a thread shows its tokens after its first reply, not while it is thinking.

What is **not** counted:

- A few background calls Claude Code does not write to the log (for example, the short call that names a session).
- Codex and other outside tools: their cards say "No work tokens reported yet".
- Anything before the release that added this: history starts the day you update.

Tokens, not dollars: on a Max plan a token has no fixed price, so the office does not show one.

## Threads using the most

Under the Work tokens table, the Tokens tab lists the **threads** (Claude Code sessions) that used the most work
tokens, like the "Threads using the most" list in the Claude app's usage panel. Switch between **This week** and
**Today**. Each row shows the agent's portrait, the thread's title, the agent's name, the tokens ("1.1B") and its
share of the period's total. The six biggest show; **Show all** opens the rest. Click a row to open that agent's
card. A thread with no title reads "Untitled session".

It is rebuilt from the titles and token totals sessions already send, so nothing new leaves your computers. It will
be **close to, not the same as**, the app's list: the office counts only sessions that report to it, only from the
day work tokens started counting, and only what the session log holds.

## What the office can and cannot read from your plan

There is no official way for a program to read the Claude app's usage panel on a Max plan, and the office does not
try. In particular it never uses Claude Code's saved login to call an undocumented usage address, and never reads
the app's screen.

| In the app's panel       | In the office                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 5-hour limit             | Yes, from a terminal session with the office's status line ("From your terminal, as of 3:10 PM")                                 |
| Weekly, all models       | Yes, the same way                                                                                                                |
| Weekly, Fable            | No: "Not reported by Claude Code yet" until Claude Code hands it to status lines                                                 |
| Limits during cloud work | No: a cloud thread runs no status line, so on a cloud-only day the meters say "Open a terminal session to read your plan limits" |
| Threads using the most   | Yes, rebuilt as above                                                                                                            |

## The plan meter (5-hour and weekly limits)

Claude Code tells a **status line** command how much of your plan's 5-hour and weekly limits you have used. The
office has its own status line: it shows `Office · Plan 42% · week 18%` under your prompt and passes those two
percentages and their reset times to the office (nothing else: not the folder, the model, the session or the
cost). The Tokens tab then shows them, with "as of" the time of the reading.

Good to know:

- It fills in only from a **terminal** session on one of your computers, and only after the session's first
  answer. Cloud threads can't report it, so an office that only sees cloud work keeps saying "unknown". Claude Code sends these figures on Pro, Max and Ultra plans.
- Without a reading, or once a limit has reset since the last one, the meter says **unknown**. The office never
  guesses a percentage.
- The Control tower says "Plan meter: on (status line)" when Claude Code's settings run the office's status line.

### Turning it on

`npm run office:setup` asks: "Show your plan limits (5-hour and weekly) in the office? This adds a status line to
Claude Code. [y/N]". Say `y`. To check or change it by hand:

```bash
node packages/hooks/src/plan-line-cli.ts status   # 0 = on, 1 = no status line, 3 = you have your own
node packages/hooks/src/plan-line-cli.ts add      # adds the office's status line if you have none
node packages/hooks/src/plan-line-cli.ts remove   # removes the office's status line only
```

`npm run office:disconnect-claude` also removes it. A status line of your own is never changed.

### You already have a status line

Claude Code runs one status line command, so setup leaves yours alone. To show both, make your status line script
pass its input to the office's line as well, for example:

```bash
#!/bin/bash
input=$(cat)
office=$(printf '%s' "$input" | node ~/.parks-and-recs/current/packages/hooks/src/plan-line.ts parks-and-recs-reporter)
mine=$(printf '%s' "$input" | ~/bin/my-status-line.sh)
echo "$mine · $office"
```

The meters then fill in as usual. The Control tower still says "Plan meter: off", because it only recognises the
office's own line in your settings.

## The model badge follows the latest answer

The same log read that counts work tokens also notes the model name of the latest answer (a plain model id such
as `claude-sonnet-5-5`, nothing else). The office shows that model for the session, so a thread that started on
one model and now answers on another shows the one that is answering. Until the first answer, it shows the model
the session started on. A helper's log never changes its starter's badge.

Cloud threads use a pinned copy of the reporter, so they follow the latest answer only after the reporter is
republished (`npm run office:publish-reporter`) and the environment's setup line is updated.
