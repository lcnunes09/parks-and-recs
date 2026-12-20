# Proposal: Show in the top bar how many pull requests are ready to merge

## Why

Today a pull request that is ready to merge shows as a small "Ready to merge" chip on a thread row, inside a
panel that scrolls, holds many rows and shares its column with Chat. It is easy to miss, and the owner has to
open the Threads panel to count them. What the owner needs to know at a glance, from any page, is simply: is anything
waiting for me to merge, and how many? The office already knows this: the "Ready to merge" status of a pull request
is read from GitHub. This change adds a second, always-visible place that shows the same fact.

## What Changes

- **A soft green pill in the top bar, "N ready to merge".** It is part of the top bar, so it is there on every
  page (Office, Projects, Board, Archive, Tokens). On a phone it sits in the header beside the menu and reads
  "N ready".
- **It opens a short list.** Selecting the pill opens a small list of the ready pull requests, four at a time
  and then "+N more" when there are more. Each entry shows the pull request number, the thread's title when the
  office knows it, the repository, how long ago the office last read it, and a link that opens the pull request
  on GitHub. Selecting an entry opens the pull request on GitHub; the thread link opens the thread.
- **The browser tab shows the count too.** The tab title starts with a tick and the number (for example
  "✓ 3 · Parks & Recs"), so it shows from another tab. It sits next to the existing tab count for things that need
  the owner, and the two are never added together.
- **Its own count, never mixed with Needs you.** The pill's number is its own soft green count. It is never part of
  Needs you, the lantern, the N key or any sound. "Ready to merge" is a result waiting for her, not a question
  waiting for an answer, so nothing here is orange.
- **A quiet pulse for a new arrival.** When a pull request newly becomes ready, the pill gives one soft pulse. No
  sound, no pop-up, no message in Chat. The pulse is skipped for people who ask their computer to reduce motion.
- **Hidden at 0.** With no ready pull request the pill is not there at all (the top bar looks as it does today).
- **How one leaves.** The office never merges. When the owner merges a pull request on GitHub, its entry says
  "Merged" for one refresh, then folds out of the list and the number drops. When the last one goes, the pill fades
  out. A pull request that stops being ready (for example, new commits start its checks again, or it gains
  conflicts) leaves the list on the next reading.
- **One rule for "ready".** The pill uses exactly the "Ready to merge" status already shown on rows (checks passed,
  merges cleanly, not a draft). It is a second view of the same fact, never a second calculation, so the pill and the
  rows cannot disagree.
- **An honest limit, said plainly.** The office only knows pull requests it reads from GitHub: repositories on its
  read list, refreshed every couple of minutes, up to 20 at a time. A pull request that just turned green can take
  a few minutes to appear, and one opened somewhere the office does not read never appears. The tab title only
  updates while the office page is open in a tab. The list says this in one short line.
- **It fails closed.** When GitHub cannot be read or the last reading is old, the pill and the tab count go away
  rather than showing "last known" numbers. A missing pill never means nothing is ready; the Control tower already
  says when GitHub cannot be read.

## Out of scope

- The lantern, siren and the owner's avatar: a separate design is being drawn and will be its own change. Nothing
  here changes their rules.
- Merging, commenting, labelling or re-running checks. The office only reads.
- A "Ready" tab, a strip above Threads, or pins on the Release board (the other drawn ideas).
- Any sound or notification outside the page, for any status.
- Counting pull requests that are failing, running or need an update; only "Ready to merge" is counted.
- Changing what the chip on a row says or when it shows.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: the top bar carries a ready-to-merge pill with a short list, and the tab title carries its count.

## Impact

- One small pill component in the top bar and one short list, drawn already (section 24, idea B of the Team Area
  Threads drawing). One rule for the tab title.
- It builds on `show-pull-request-health` (status rule and reader, PRs 384 and 408) and reads nothing new from
  GitHub.
- No tokens: this uses no model.

## Sign-off points

1. **Which pull requests count.** Recommended: every open, non-draft pull request the office reads whose status is
   "Ready to merge", whichever thread (or none) it belongs to.
2. **Entry wording.** The drawing says "checks passed N min ago". The office knows when it last *read* the pull
   request, not when the checks passed, so entries say "read N min ago". Recommended: keep it honest.
3. **Entry title.** The office does not keep pull request titles (a deliberate privacy limit). Entries show the
   owning thread's title, or "Pull request N" when there is none. Recommended: keep the limit.
4. **Pulse on arrival.** Recommended (and drawn): one quiet pulse, no sound. Fall back to nothing at all if the owner
   prefers it.
