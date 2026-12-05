# Proposal: Answer from the office

## Why

Today, when an agent stops for your OK, the office shows it in **Needs you** and tells you to answer in Claude
Code. If the session is in another window, on another computer or behind a closed laptop lid, you have to go and
find it. You asked to answer approvals from the office itself: the prototype's Needs you tray already has
**Approve**, **Deny** and **Show me**.

This costs **0 tokens**.

## What Changes

- **Approve or Deny in Needs you.** When an agent asks for your OK, its Needs you entry gets two buttons. Your
  answer goes straight back to the waiting session, which carries on (or stops) as if you had answered in
  Claude Code. The entry then says "Approved by you" or "Denied by you" for a moment and leaves.
- **You see what you approve.** The entry shows exactly what the agent wants to do: the command it wants to
  run, or the file it wants to change. This is the one place the office shows that text. It is held only while
  the question is open, is never saved in the history, never logged, and never sent to the relay or to your
  other computers.
- **Claude Code still asks too.** The question also stays in Claude Code. Whichever you answer first wins; the
  other one is closed.
- **It fails closed.** If the office is not running, the page is closed, the question waits more than 10
  minutes, or anything goes wrong, nothing is approved: Claude Code asks you as it does today. The office can
  never say yes on its own, and an agent can never answer its own question from the office.
- **Off until you switch it on.** A setting in `office.env` turns it on, per computer. Off, everything works as
  today.

## Out of scope

- Answering from another computer's office or from your phone. One office only answers its own computer's
  sessions; answering across computers needs its own security review.
- Writing free text to an agent (only Approve and Deny).
- Rules like "always allow this command": those stay in Claude Code's own settings.

## Sign-off points

- This proposal.
- **Showing the command or file in Needs you** is new: today the office never sees it. It is needed to answer
  safely, and is kept only while the question is open. Please confirm in the review.
- No new libraries.

## Capabilities

### New Capabilities

- `answer-from-office`: approving or denying a waiting agent from Needs you, failing closed.

## Impact

- The Claude Code hook for permission questions waits for your answer from the office (up to 10 minutes).
- The office server gets one new kind of message from the page, checked with the office key.
- Needs you gets the buttons and the "what it wants to do" line.
