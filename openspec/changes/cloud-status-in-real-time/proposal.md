# Proposal: Cloud status in real time

## Why

On 2026-12-07 the office kept showing Sam as working after the cloud thread behind it had finished. No thread
was running, but the office still said "working". A status you can't trust is worse than no status: you check
the threads, find nothing, and stop believing the office.

We looked at why (details in design.md):

1. **The last word of a cloud turn most likely gets lost.** The notes that say "this turn is done" (Replied) and "this
   session ended" are sent in the background. When a cloud thread finishes its turn, Claude's cloud can pause or
   stop the session straight away, before that background send reaches your relay. (We can't read the relay
   from a thread, so this is the best fit for what you saw, not something we watched happen. Task 4.1 checks it.) The office then only has the
   note before it, "using a tool" or "thinking", and keeps showing that.
2. **The office waits a long time before it gives up.** An agent "using a tool" with no news stays working for
   30 minutes, which is right for a long test run on your computer, but too long for a cloud thread whose last
   note simply never arrived.
3. **Notes from the same second can land in the wrong order.** Notes are stamped to the second, and several are
   sent at the end of a turn. If "tool finished" arrives after "Replied" in the same second, the office can flip
   Sam back to thinking for five minutes.
4. **Asking is fine, but it could be instant.** The office asks the relay for cloud news every 5 seconds while
   cloud work is going on, and every 15 seconds after 10 quiet minutes. So news is never more than 15 seconds
   late, but it is never instant either.

## What Changes

- **A cloud turn's last word always gets out.** In the cloud, the "Replied" and "session ended" notes are sent
  before the session moves on, not in the background. That adds at most 2 seconds to the end of a cloud turn,
  and only when your relay is slow. On your computer nothing changes.
- **A cloud thread that goes silent stops looking busy sooner.** A cloud session using a tool with no news for
  10 minutes shows as idle (today: 30 minutes). Thinking still goes idle after 5 minutes. Work on your own
  computers keeps today's times.
- **Notes from the same moment keep their order.** Notes carry their time to the thousandth of a second, and
  when two notes share a moment, "Replied" or "session ended" wins over "tool finished".
- **Cloud news arrives within about a second (part 2).** Instead of asking every few seconds, your office keeps
  one open line to your relay, and the relay passes each cloud note down it the moment it arrives. Your office
  still makes the call, so your computer still accepts no connections from the internet. If the line drops,
  the office reconnects and, in the meantime, asks the way it does today. This also uses fewer of the relay's
  free daily requests than today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `activity-reporter`: in the cloud, the end-of-turn and end-of-session notes are sent before the session moves on.
- `agent-state`: cloud tool use goes quiet after 10 minutes; notes from the same moment keep a sensible order.
- `cloud-crew`: the office hears cloud news within about a second while the relay is reachable.

## Impact

- `packages/hooks`: cloud hook settings run Stop and SessionEnd in the foreground; notes carry milliseconds.
- `packages/core`: cloud quiet period for tool use; tie-break for notes from the same moment.
- `apps/relay` (part 2): an open line the office can listen on (Cloudflare's hibernating WebSockets, so an idle
  line costs nothing). You run `npm run deploy` in apps/relay once after merging.
- `apps/server` (part 2): the office listens on that line and falls back to asking.
- No new dependency. 0 tokens. Stays inside Cloudflare's free plan.
- Cloud environments pick up the new hook settings at their next setup (the setup script already runs
  `cloud-hooks.ts`).
