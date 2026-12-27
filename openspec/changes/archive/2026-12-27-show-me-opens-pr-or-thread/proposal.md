# Proposal

## Why

The "Show me" button on a For you entry only moves the camera to the teammate's
character. It does not take the owner to the thing she actually wants to look at. Next to it, a separate
"Open the thread" link does the one useful jump, but only for cloud threads, and it makes each entry busier.
The owner expects one button that goes straight to the right place: the pull request when the work is a pull
request, otherwise the conversation itself.

## What Changes

- **"Show me" goes where the work is.** On a For you entry:
  - If the work is a pull request the office knows about, "Show me" opens that pull request on GitHub.
  - If there is no pull request (the teammate replied, asked a question, or waits for an approval), "Show me"
    opens the thread itself.
  - If neither is known, "Show me" keeps today's behaviour (it brings up the teammate's card in the office)
    and the entry says plainly that the office has no link for it yet. The office never guesses an address.
- **The separate "Open the thread" link leaves For you.** It is no longer needed there. On an
  entry that has both a pull request and a thread, "Show me" opens the pull request and a small "Thread" link
  next to it still opens the thread, so nothing becomes unreachable. The teammate's card keeps its own
  "Open the thread" link.
- **The office learns the pull request.** When a session opens a pull request, it tells the office which one,
  so the link is ready when the work is waiting for the owner.
- **This change owns the links on a row.** In the Threads panel, which replaces Team and Needs you, the pull request link is a badge with its number at the top
  right of the entry, one "Thread" link sits beside it, and an entry without a pull request shows only the
  "Thread" link. There is no "Open PR" button and no second thread button. Nothing is shown that the office does
  not know.
- Works for cloud and local sessions, and for any project, code or not.

## Out of scope

- Opening threads of local sessions (terminal, desktop app, editor): they have no address, so they stay on
  "keeps today's behaviour".
- Following a pull request after it opens (reviews, checks, merging). The office only links to it.
- Pull requests on hosts other than GitHub.
- The "Approve the proposal" style buttons on features in the work pipeline; they keep their own behaviour.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `for-you`: the "Show me" button goes to the pull request or the thread; "Open the thread" leaves the entry.
- `agent-events`: a session can tell the office which pull request it opened.

## Impact

- Screens: the For you entries (one link fewer, plus a small "Thread" link only when both exist,
  and a quiet "No link yet" line when neither does). The prototype gets the same entries redrawn.
- What leaves a session grows by one small fact: the pull request's repository and number, in a strict shape.
  Never the text of the pull request, the branch, code or any other output.

## Sign-off points

- The owner approves this proposal before any code is written.
- The pull request is learned from the session itself when it opens one. The owner confirms this is acceptable
  as the one new fact the hooks send (it is checked against a strict shape, like the thread id).
- When neither a pull request nor a thread is known, "Show me" falls back to showing the teammate in the office.

## Note on the "Where the answer is" requirement

The earlier panel-tidying change no longer carries this requirement; this change owns its final wording, so the two
changes can be archived in any order.
