# Tasks

Spec first: nothing below starts before the owner approves this pull request. This change shows in the left column,
so the **UX designer's design check** (Amara) runs before it is built and screenshots are checked after, against
section 3 of the Team Area Threads prototype. Build after pull requests 243, 246 and 250.

## 1. Lines (core, pure)

- [ ] 1.1 Failing tests: a thread's first working state says "Started <Step> in <title>"; a wake after a pause says nothing
- [ ] 1.2 Failing tests: an ended thread says "Wrapped up <Step> in <title>"; Generalist and no-role threads say "Started" and "Wrapped up" with no step word
- [ ] 1.3 Failing tests: a reply, a helper start, a helper end and a free-to-working change say nothing
- [ ] 1.4 One shared phrase function for a stop ("Allow this action · tool", "Asked you a question", "Needs you", "Waiting for your approval"), used by the panel and Chat; failing tests that both give the same words
- [ ] 1.5 `ChatLine.thread` and its validation; failing tests that a thread's title is length-limited and never holds a command or file name
- [ ] 1.6 Failing tests: `moveWords` says nothing for `went`, and still words ping-pong and clock in and out

## 2. The office's chat (server)

- [ ] 2.1 Failing tests: one open stop per thread; a repeat stop adds no line; an answer clears it; a later stop adds a line
- [ ] 2.2 `chat_answered` message and snapshot field, so a window opened later sees the bar already gone or still there
- [ ] 2.3 Failing tests: the 100-line log is no longer filled by arrival lines (a six-minute free-time sample)

## 3. The page

- [ ] 3.1 Failing tests: thread title link, no link when there is no address, project dot, wrapping, hover text
- [ ] 3.2 Orange bar while waiting, gone when answered, text kept; no buttons in Chat
- [ ] 3.3 Chat follows the panel's project filter; lines with no project always show
- [ ] 3.4 Social lines as bubbles with no thread; work lines as plain text with a thread
- [ ] 3.5 The strip keeps header, filters and two messages; group headings are not messages; "↓ N new" fits
- [ ] 3.6 Folded phone header counts new lines and clears when opened
- [ ] 3.7 Tapping a thread row picks its teammate; the PR badge and Thread link do only their own action
- [ ] 3.8 Row order portrait, name, role, model; trail Agent | Role | Model
- [ ] 3.9 Design check: screenshots of the column (busy and calm) and the phone, against the prototype

## 4. Docs

- [ ] 4.1 Update `docs/thread-seating.md` if it describes Chat lines; list the kept and removed lines in the release notes
- [ ] 4.2 Archive the change into `openspec/specs/office-chat` and `office-view` once merged
