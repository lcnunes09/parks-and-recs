# Proposal: See which threads use the most tokens

## Why

The Claude app has a "Plan usage limits" panel: the 5-hour and weekly limits, a weekly Fable limit, and "Threads
using the most" for a project (for example "Make the office one continuous place, 1.1B, 65%"). You asked why the
office and its agents cannot read it. We checked every supported way in (see "What we found"): there is no
official way for a program to read that panel. But the thread list can be rebuilt from numbers the office
already receives, so you can see the same kind of answer in the office without anything new being shared.

## What we found

| What the app panel shows | Can the office get it? | How |
| --- | --- | --- |
| 5-hour limit and its reset time | **Yes, from a terminal session** (already built) | The office's status line in a terminal Claude Code session |
| Weekly limit (all models) | **Yes, from a terminal session** (already built) | Same status line |
| Weekly Fable limit | **No** | Claude Code does not hand it to status lines yet; several public feature requests ask for it |
| Limits from cloud threads only | **No** | Cloud threads do not run a status line, so they never report a percentage |
| Threads using the most | **Yes, rebuilt** (this proposal) | Each session already sends its title and its token totals to the office |
| The whole app panel, as is | **No** | No public API for Max plans. The usage APIs Anthropic documents are for API keys and Team or Enterprise admins |

Ruled out on purpose:

- **An undocumented "usage" address** that some community tools call with Claude Code's saved login. It is not
  public, can change without notice, and would mean the office handling your login. The office never does that.
- **Reading the app's screen.** Fragile and not allowed by the house rules.
- **Claude Code's built-in telemetry.** It reports token counts and cost, but not plan percentages or thread
  titles, so it adds nothing the office does not already have.

## What Changes

- **"Threads using the most" on the Tokens tab.** Under the plan meters, a short list like the app's: each
  thread's title, its work tokens and its share, for today or this week. The six biggest show; "Show all" opens
  the rest. A thread that showed as an agent has that agent's small portrait next to it.
- **Plan meter says where its number came from.** "From your terminal, as of 3:10 PM". On a day when only cloud
  threads ran, it says "Open a terminal session to read your plan limits" instead of a bare "unknown".
- **A "Weekly · Fable" row that is honest.** It shows "Not reported by Claude Code yet" until Claude Code hands it
  over. It never guesses.

## Honest limits

- The office's thread numbers will be **close to, not the same as**, the app's. The office counts only sessions
  that report to it (your computers and cloud threads set up with the relay), only from the day work tokens
  started working (7 December 2026), and only what the session log holds.
- The app's panel counts the whole project since it started; the office counts today and this week.

## Out of scope

- Any new address, login or key. Nothing new leaves your computers.
- Money: tokens only.
- Reading the claude.ai panel itself.

## Sign-off

- You approve this proposal (merge the spec PR) before any code is written.

## Capabilities

### New Capabilities

- `thread-usage`: which threads used the most work tokens, and how the plan meter explains where its numbers
  come from and what it cannot know.

### Modified Capabilities

None.

## Impact

Office server (adds up work tokens per thread as well as per agent), the Tokens tab, and docs on work tokens. No
change to what the hooks send, no new dependency.
