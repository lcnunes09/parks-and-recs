# Proposal: Keep watching the relay's usage

## Why

On 2026-12-08 the relay hit the free plan's daily limit on rows read (5 million) and stopped answering until the
counter reset at 00:00 UTC. The cause was found and fixed, and a second change slows how often the office
asks. But both were found by hand, after the harm: the office said nothing, and the only place the numbers exist
is the Cloudflare dashboard, which nobody was looking at.

The goal of this change is that **the relay never surprises you again**. Three habits, all automatic, plus one door left open. The office only watches and tells you; it does not act on what it sees:

1. A test fails the day someone writes a relay request that gets more expensive as notes pile up.
2. The office tells you in plain words how the relay is doing, long before a limit, and what to do about it.
3. The relay's own health answer is complete and plain enough that **any agent you create later can simply read it** and watch the plan on a schedule. This change does not build that agent or any scheduled check; it makes sure the relay gives such an agent everything it needs.

## What the relay can and cannot know

- **It can count** what passes through it: requests it answered, rows its own storage looked at, rows it stored.
  Those are the same kinds of number the free plan limits.
- **It cannot see** Cloudflare's own meter. Cloudflare's count can be higher than the relay's (for example
  requests turned away before they reach the relay, or time the relay spends awake). So every number the office
  shows is "counted by the relay" and is a floor, never a promise. Cloudflare's own figures stay in your Cloudflare
  dashboard, and the office says so.
- **It cannot know your plan.** The limits we compare against are the free plan's, written down in one place.
  If you move to a paid plan, that one place is changed.

## What Changes

- **A cost guard in the test suite.** Every relay request has a written "reading budget". A test runs each
  request against a small table and a full one (the 5,000-note cap) and fails if the work grows with the table,
  or if any request looks at the whole table of notes. The next accidental full-table read fails in review, not
  in production.
- **One written request budget per client.** How often each kind of client (an office, a cloud session, a
  computer sending its own notes) may ask the relay, and how it backs off, is written down in one place. A test
  adds up the worst case for your computers and cloud sessions and fails if that passes a safe share of the
  daily allowance.
- **The relay counts itself.** It keeps today's counts and the last two weeks of daily totals, and gives them
  to your office when asked with the read key. Anyone else still only gets "ok".
- **The office says how the relay is doing**, in plain words, in the Cloud crew part of Team and in the Control
  tower: **Fine**, **Heads-up**, **Warning** or **Unavailable**, with "requests today" and "rows read today" against the daily
  allowance, and the time (on your computer's clock) the counters start again.
- **An early alert, and nothing more.** The relay says Heads-up at half an allowance, or earlier when today's pace
  would pass 90% by the end of the day, and Warning at 80%. The office puts one item in Needs you when a level
  is reached. This is a health check in the way a reliability engineer would run one: it watches and alerts. The
  office never changes how it behaves because of it.
- **A health answer any reader can use.** One plain answer holds the status, the warning level, today's
  requests and rows, the last two weeks' totals and what the relay cannot see, so a person, the office or an
  agent you create later reads it the same way, with no special knowledge of the relay.
- **A guide for the warning.** It says what each state means and what to do, step by step.

## Cost

0 tokens. The office asks the relay for its counts at most once every 10 minutes per computer, which is a tiny
share of the daily allowance. A future checking agent should ask no
more often than that (the answer says so).

## Out of scope

- Reading Cloudflare's own numbers (no API key for it; the dashboard stays the source of truth).
- Changing how often the office asks today (that is the separate request-volume fix), except to write the
  numbers down in the one place and test them.
- Paying for a plan, or moving the relay somewhere else.
- The periodic check itself: no agent and no scheduled job is specified here. You will create that agent in a
  Claude chat later, and a separate change makes any agent you create appear in the office.
- A weekly or monthly report; the agent you create can do that.
- Drawing the screens. The UX designer designs the wording placement and checks the result (see tasks).

## Dependencies

- **Builds on** the relay's fix for whole-table reads (merged) and the request-volume fix (open at the time of
  writing); the written budget uses whatever rates are in the code when this is built.
- **Builds on** `say-when-relay-refuses` for the line next to it ("Read key refused" stays its own message and
  is not a health state), and `cloud-crew`.
- **Prepares** the future checking agent and the separate "any agent appears in the office" change; neither is
  needed to build this one.

## Capabilities

### New Capabilities

- `relay-usage`: what the relay counts and reports, the cost and request budgets that are tested, the health
  states and warning, a health answer any reader can use, and the guide.

### Modified Capabilities

- `cloud-crew`: the Team and Control tower show the relay's health.

## Impact

- `apps/relay`: counts and history, a richer health answer, budget tests.
- `apps/server`: asks for health rarely, raises the alert, tells the window.
- `apps/web`: a health line and a Control tower row (after the UX designer's design check).
- A new guide in `docs/`. No new dependency, no new key.

## Sign-off points

**Decided by the owner on 2026-12-08: the recommendations below stand** (alert levels, once per level per day, free-plan limits, read-key-only counts, relay-held allowances, alert only).

- **The limits compared against**: the free plan's 5,000,000 rows read, 100,000 rows stored and 100,000
  requests a day, assumed from Cloudflare's current documentation.
- **When the alerts appear**: Heads-up at half of any one allowance (or earlier on pace), Warning at 80%, and
  Unavailable when the relay cannot be reached. Alerts once per level per day.
- **That the office only alerts** and never acts on the health (as directed).
- **That the relay's counts are shown only to readers with the read key** (your office, and the agent you create later), not on the public "ok" answer.
- **That the relay itself holds the allowances** (free plan by default, one setting to change), so every reader gets the same warning level.
