# Proposal: Say when the relay refuses your office

## Why

On 2026-12-06 the relay took notes from a cloud thread, but your office on one computer kept showing "No cloud
sessions right now". The office's read key no longer matched the relay's, so the relay turned every read away.
The office said nothing about it: no line in its log and nothing in the window. You only found out because we
ran a check by hand.

"No cloud sessions right now" should mean exactly that. When the real reason is a wrong key, the office should
say so where you look.

## What Changes

- **The Cloud crew panel tells you the key was refused.** Instead of "No cloud sessions right now", Team shows
  "Read key refused. See docs/cloud-crew.md", so you know to fix the key, not to wait.
- **The office's log says it once.** One line when the relay starts refusing, and one when it lets the office in
  again. No line every 30 seconds.
- **It clears itself.** Once you put the right key in office.env and restart the office, the panel goes back to
  normal at the next successful read.
- **Nothing else changes.** A relay that is down or slow still just gets asked again later, the same as today.
  The window never sees the key or the relay's address, only "refused" or not.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: the office says when the relay refuses its read key.

## Impact

- `apps/server`: the relay collector notices a refusal and tells the log and open windows.
- `apps/web`: the Cloud crew line in Team shows the refusal.
- No new dependency. 0 tokens. No change to the relay.
